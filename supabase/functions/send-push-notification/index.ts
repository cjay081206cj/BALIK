import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ItemReference = { title: string; created_by: string };
type ClaimRecord = {
  id: string;
  claimant_id: string;
  claimant_name: string;
  items: ItemReference | ItemReference[] | null;
};
type PushEvent = "new_claim_request" | "new_chat_message";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function firstItem(items: ClaimRecord["items"]) {
  return Array.isArray(items) ? items[0] || null : items;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Push function is missing Supabase environment variables.");
    return jsonResponse({ error: "Push notification service is not configured." }, 500);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) return jsonResponse({ error: "Authentication is required." }, 401);

  try {
    const { event, recordId } = await request.json();
    if (!["new_claim_request", "new_chat_message"].includes(event) || typeof recordId !== "string") {
      return jsonResponse({ error: "Invalid notification request." }, 400);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Authentication is invalid." }, 401);

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    let claim: ClaimRecord;
    let messageId = "";

    if (event === "new_claim_request") {
      const { data, error } = await userClient
        .from("claims")
        .select("id, claimant_id, claimant_name, items!inner(title, created_by)")
        .eq("id", recordId)
        .single();
      if (error || !data) return jsonResponse({ error: "Claim request was not found." }, 404);
      claim = data as ClaimRecord;
      if (claim.claimant_id !== user.id) return jsonResponse({ error: "Not allowed." }, 403);
    } else {
      const { data: message, error: messageError } = await userClient
        .from("messages")
        .select("id, claim_id, sender_id")
        .eq("id", recordId)
        .single();
      if (messageError || !message) return jsonResponse({ error: "Chat message was not found." }, 404);
      if (message.sender_id !== user.id) return jsonResponse({ error: "Not allowed." }, 403);
      messageId = message.id;

      const { data, error } = await userClient
        .from("claims")
        .select("id, claimant_id, claimant_name, items!inner(title, created_by)")
        .eq("id", message.claim_id)
        .single();
      if (error || !data) return jsonResponse({ error: "Claim conversation was not found." }, 404);
      claim = data as ClaimRecord;
      if (claim.claimant_id !== user.id && firstItem(claim.items)?.created_by !== user.id) {
        return jsonResponse({ error: "Not allowed." }, 403);
      }
    }

    const item = firstItem(claim.items);
    if (!item) return jsonResponse({ error: "Claimed item was not found." }, 404);
    const recipientId = event === "new_claim_request"
      ? item.created_by
      : claim.claimant_id === user.id ? item.created_by : claim.claimant_id;
    if (!recipientId || recipientId === user.id) {
      return jsonResponse({ sent: 0, reason: "No other recipient." });
    }

    const { data: tokenRows, error: tokenError } = await adminClient
      .from("push_tokens")
      .select("expo_push_token")
      .eq("user_id", recipientId);
    if (tokenError) throw tokenError;
    const tokens = (tokenRows || []).map((row) => row.expo_push_token);
    if (tokens.length === 0) return jsonResponse({ sent: 0, reason: "Recipient has no registered device." });

    const { data: dispatch, error: dispatchError } = await adminClient
      .from("push_notification_dispatches")
      .upsert({ event, record_id: recordId }, {
        onConflict: "event,record_id",
        ignoreDuplicates: true,
      })
      .select("event")
      .maybeSingle();
    if (dispatchError) throw dispatchError;
    if (!dispatch) return jsonResponse({ sent: 0, duplicate: true });

    const clearDispatch = async () => {
      const { error } = await adminClient
        .from("push_notification_dispatches")
        .delete()
        .eq("event", event)
        .eq("record_id", recordId);
      if (error) console.error("Could not clear the failed push dispatch:", error);
    };

    const title = event === "new_claim_request" ? "New claim request" : "New chat message";
    const body = event === "new_claim_request"
      ? `${claim.claimant_name || "A user"} requested to claim "${item.title}".`
      : `You have a new message about "${item.title}". Open BALIK to reply.`;
    const payload = tokens.map((token) => ({
      to: token,
      sound: "default",
      channelId: "default",
      title,
      body,
      data: { event, claimId: claim.id, messageId },
    }));
    const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN");
    let expoResponse: Response;
    try {
      expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
          ...(expoAccessToken ? { Authorization: `Bearer ${expoAccessToken}` } : {}),
        },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      await clearDispatch();
      throw error;
    }
    if (!expoResponse.ok) {
      const responseText = await expoResponse.text();
      console.error("Expo Push Service rejected the request:", expoResponse.status, responseText);
      await clearDispatch();
      return jsonResponse({ error: "Expo Push Service could not send the notification." }, 502);
    }

    let result;
    try {
      result = await expoResponse.json();
    } catch (error) {
      await clearDispatch();
      throw error;
    }
    const tickets = Array.isArray(result.data) ? result.data : [result.data];
    const staleTokens = tickets.flatMap((ticket, index) =>
      ticket?.status === "error" && ticket?.details?.error === "DeviceNotRegistered"
        ? [tokens[index]]
        : []
    ).filter(Boolean);

    if (staleTokens.length > 0) {
      const { error: deleteError } = await adminClient
        .from("push_tokens")
        .delete()
        .in("expo_push_token", staleTokens);
      if (deleteError) console.error("Could not remove invalid push tokens:", deleteError);
    }

    const failedCount = tickets.filter((ticket) => ticket?.status === "error").length;
    if (failedCount > 0) console.error("Expo Push Service returned failed tickets:", tickets);
    if (failedCount === tickets.length) await clearDispatch();
    return jsonResponse({ sent: Math.max(0, tokens.length - failedCount), failed: failedCount });
  } catch (error) {
    console.error("Could not send BALIK push notification:", error);
    return jsonResponse({ error: "Could not send push notification." }, 500);
  }
});
