import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "../services/supabase";
import { sendPushNotification } from "../services/pushNotifications";

const ItemContext = createContext(null);

function mapItem(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    location: row.location,
    date: row.item_date,
    type: row.type,
    status: row.status,
    reviewStatus: row.review_status,
    rejectionReason: row.rejection_reason,
    reviewedAt: row.reviewed_at,
    reporter: row.reporter,
    imageUrl: row.image_url,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export function ItemProvider({ children }) {
  const { user, profile } = useAuth();
  const [items, setItems] = useState([]);
  const [claims, setClaims] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { data: itemRows, error: itemError } = await supabase
      .from("items")
      .select("*")
      .order("created_at", { ascending: false });
    if (itemError) throw itemError;

    let claimRows = [];
    let notificationRows = [];
    let activityRows = [];
    if (user) {
      const { data, error: claimError } = await supabase
        .from("claims")
        .select("id, item_id, claimant_id, claimant_name, message, status, remarks, reviewed_at, created_at, items(title, type, location, created_by)")
        .order("created_at", { ascending: false });
      if (claimError) throw claimError;
      claimRows = data;

      const { data: notificationsData, error: notificationsError } = await supabase
        .from("notifications")
        .select("id, title, message, entity_type, entity_id, read_at, created_at")
        .order("created_at", { ascending: false })
        .limit(30);
      if (notificationsError) throw notificationsError;
      notificationRows = notificationsData;

      if (profile?.role === "admin") {
        const { data: activityData, error: activityError } = await supabase
          .from("activity_logs")
          .select("id, actor_id, action, entity_type, entity_id, details, created_at")
          .order("created_at", { ascending: false })
          .limit(30);
        if (activityError) throw activityError;
        activityRows = activityData;
      }
    }

    setItems(itemRows.map(mapItem));
    setClaims(claimRows);
    setNotifications(notificationRows);
    setActivityLogs(activityRows);
    setError("");
  }, [user?.id, profile?.role]);

  useEffect(() => {
    if (!supabase) {
      setReady(true);
      return undefined;
    }
    let active = true;
    setReady(false);
    refresh()
      .catch((loadError) => {
        console.error("Could not load BALIK reports:", loadError);
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, [refresh, user?.id, profile?.role]);

  useEffect(() => {
    if (!supabase || !user) {
      setNotifications([]);
      return undefined;
    }

    let active = true;
    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${user.id}`,
        },
        ({ new: notification }) => {
          if (!active) return;
          setNotifications((current) => current.some((entry) => entry.id === notification.id)
            ? current
            : [notification, ...current].slice(0, 30));
          if (notification.entity_type === "claim") {
            refresh().catch((loadError) => {
              console.error("Could not refresh claim conversations:", loadError);
              setError(loadError.message);
            });
          }
        }
      )
      .subscribe((status) => {
        if (active && (status === "CHANNEL_ERROR" || status === "TIMED_OUT")) {
          console.warn("Live notifications could not connect.");
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [refresh, user?.id]);

  const addItem = async (details) => {
    if (!user) throw new Error("Sign in before submitting a report.");

    const { data, error: insertError } = await supabase
      .from("items")
      .insert({
        created_by: user.id,
        title: details.title,
        type: details.type,
        category: details.category,
        description: details.description,
        location: details.location,
        item_date: details.date,
        reporter: details.reporter,
        image_url: details.imageUrl,
        review_status: "pending",
      })
      .select()
      .single();
    if (insertError) throw insertError;

    setItems((current) => [mapItem(data), ...current]);
    return data;
  };

  const requestClaim = async (itemId, message) => {
    if (!user) throw new Error("Sign in before submitting a claim.");

    const { data: claim, error: claimError } = await supabase
      .from("claims")
      .insert({
        item_id: itemId,
        claimant_id: user.id,
        claimant_name: profile?.full_name || user.email,
        message,
      })
      .select("id")
      .single();
    if (claimError) throw claimError;
    sendPushNotification("new_claim_request", claim.id).catch((pushError) => {
      console.error("Claim request was saved, but its push notification could not be sent:", pushError);
    });
    await refresh();
  };

  const resolveClaim = async (claimId, status, remarks = "") => {
    const { error: updateError } = await supabase.rpc("admin_resolve_claim", {
      p_claim_id: claimId,
      p_status: status,
      p_remarks: remarks,
    });
    if (updateError) throw updateError;
    await refresh();
  };

  const reviewItem = async (itemId, reviewStatus, rejectionReason = "") => {
    const { error: reviewError } = await supabase
      .from("items")
      .update({
        review_status: reviewStatus,
        rejection_reason: reviewStatus === "rejected" ? rejectionReason.trim() : null,
      })
      .eq("id", itemId);
    if (reviewError) throw reviewError;
    await refresh();
  };

  const markNotificationRead = async (notificationId) => {
    const { error: updateError } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId);
    if (updateError) throw updateError;
    setNotifications((current) => current.map((notification) =>
      notification.id === notificationId
        ? { ...notification, read_at: new Date().toISOString() }
        : notification
    ));
  };

  const updateItemStatus = async (itemId, status) => {
    const { error: updateError } = await supabase
      .from("items")
      .update({ status })
      .eq("id", itemId);
    if (updateError) throw updateError;
    await refresh();
  };

  return (
    <ItemContext.Provider
      value={{
        items,
        claims,
        notifications,
        activityLogs,
        ready,
        error,
        addItem,
        requestClaim,
        resolveClaim,
        reviewItem,
        updateItemStatus,
        markNotificationRead,
        refresh,
      }}
    >
      {children}
    </ItemContext.Provider>
  );
}

export function useItems() {
  const context = useContext(ItemContext);
  if (!context) throw new Error("useItems must be used inside ItemProvider");
  return context;
}
