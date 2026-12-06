import React, { useEffect, useRef, useState } from "react";
import { ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../services/supabase";
import { sendPushNotification } from "../services/pushNotifications";
import { colors } from "../styles/theme";

function mergeMessages(current, incoming) {
  const messagesById = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => messagesById.set(message.id, message));
  return [...messagesById.values()].sort((first, second) =>
    first.created_at.localeCompare(second.created_at)
  );
}

export default function ClaimChat({ claim, onBack, hideNavbar = false }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);
  const isClaimant = claim.claimant_id === user?.id;
  const otherParticipantName = isClaimant ? "Item reporter" : claim.claimant_name || "Claimant";

  useEffect(() => {
    let active = true;
    setReady(false);
    setError("");

    const channel = supabase
      .channel(`claim-chat-${claim.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `claim_id=eq.${claim.id}`,
        },
        ({ new: message }) => {
          if (active) setMessages((current) => mergeMessages(current, [message]));
        }
      )
      .subscribe((status) => {
        if (active && (status === "CHANNEL_ERROR" || status === "TIMED_OUT")) {
          setError("Live chat could not connect. Check your internet connection and reload the conversation.");
        }
      });

    supabase.from("messages")
      .select("id, claim_id, sender_id, body, created_at")
      .eq("claim_id", claim.id)
      .order("created_at", { ascending: true })
      .then(({ data, error: loadError }) => {
        if (loadError) throw loadError;
        if (active) setMessages((current) => mergeMessages(current, data));
      })
      .catch((loadError) => {
        console.error("Could not load claim chat:", loadError);
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [claim.id]);

  const sendMessage = async () => {
    const body = draft.trim();
    if (!body || busy) return;

    setBusy(true);
    setError("");
    try {
      const { data, error: sendError } = await supabase
        .from("messages")
        .insert({ claim_id: claim.id, sender_id: user.id, body })
        .select("id, claim_id, sender_id, body, created_at")
        .single();
      if (sendError) throw sendError;
      setMessages((current) => mergeMessages(current, [data]));
      setDraft("");
      sendPushNotification("new_chat_message", data.id).catch((pushError) => {
        console.error("Chat message was saved, but its push notification could not be sent:", pushError);
      });
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.page}>
      <TouchableOpacity onPress={onBack}><Text style={styles.back}>← Back</Text></TouchableOpacity>
      {!hideNavbar && (
        <Navbar
          title="Item conversation"
          subtitle={`With ${otherParticipantName} · ${claim.items?.title || "Item claim"} · ${claim.status}`}
        />
      )}
      <View style={styles.thread}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messages}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {!ready && <Text style={styles.notice}>Loading messages...</Text>}
          {ready && messages.length === 0 && <Text style={styles.notice}>Start the conversation about this claim.</Text>}
          {messages.map((message) => {
            const mine = message.sender_id === user.id;
            return (
              <View key={message.id} style={[styles.message, mine ? styles.ownMessage : styles.otherMessage]}>
                <Text style={[styles.sender, mine && styles.ownSender]}>
                  {mine ? "You" : otherParticipantName}
                </Text>
                <Text style={[styles.body, mine && styles.ownBody]}>{message.body}</Text>
                <Text style={[styles.time, mine && styles.ownTime]}>
                  {new Date(message.created_at).toLocaleString()}
                </Text>
              </View>
            );
          })}
        </ScrollView>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder="Write a message..."
            placeholderTextColor={colors.muted}
            multiline
            maxLength={2000}
          />
          <TouchableOpacity disabled={busy || !draft.trim()} style={styles.sendButton} onPress={sendMessage}>
            <Text style={styles.sendText}>{busy ? "..." : "Send"}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 18, paddingBottom: 8 },
  back: { color: colors.blue, fontSize: 13, fontWeight: "800", marginBottom: 12 },
  thread: { flex: 1, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 14, overflow: "hidden" },
  messages: { padding: 12, flexGrow: 1, justifyContent: "flex-end" },
  notice: { color: colors.muted, fontSize: 11, textAlign: "center", paddingVertical: 18 },
  message: { maxWidth: "86%", borderRadius: 13, padding: 10, marginBottom: 9 },
  ownMessage: { alignSelf: "flex-end", backgroundColor: colors.blue },
  otherMessage: { alignSelf: "flex-start", backgroundColor: colors.background },
  sender: { color: colors.navy, fontSize: 9, fontWeight: "900", marginBottom: 4 },
  ownSender: { color: colors.white },
  body: { color: colors.text, fontSize: 12, lineHeight: 17 },
  ownBody: { color: colors.white },
  time: { color: colors.muted, fontSize: 8, marginTop: 5 },
  ownTime: { color: "#D6E2EC" },
  error: { color: colors.red, fontSize: 10, paddingHorizontal: 10, paddingBottom: 6 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: colors.border },
  input: { flex: 1, minHeight: 42, maxHeight: 100, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: colors.text, fontSize: 12 },
  sendButton: { backgroundColor: colors.blue, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10 },
  sendText: { color: colors.white, fontWeight: "900", fontSize: 11 },
});
