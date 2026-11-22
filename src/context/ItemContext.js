import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "../services/supabase";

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
    if (user) {
      const { data, error: claimError } = await supabase
        .from("claims")
        .select("id, item_id, claimant_id, claimant_name, message, status, created_at, items(title, type, location)")
        .order("created_at", { ascending: false });
      if (claimError) throw claimError;
      claimRows = data;
    }

    setItems(itemRows.map(mapItem));
    setClaims(claimRows);
    setError("");
  }, [user?.id]);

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
      })
      .select()
      .single();
    if (insertError) throw insertError;

    setItems((current) => [mapItem(data), ...current]);
    return data;
  };

  const requestClaim = async (itemId, message) => {
    if (!user) throw new Error("Sign in before submitting a claim.");

    const { error: claimError } = await supabase.from("claims").insert({
      item_id: itemId,
      claimant_id: user.id,
      claimant_name: profile?.full_name || user.email,
      message,
    });
    if (claimError) throw claimError;
    await refresh();
  };

  const resolveClaim = async (claimId, status) => {
    const { error: updateError } = await supabase
      .from("claims")
      .update({ status })
      .eq("id", claimId);
    if (updateError) throw updateError;
    await refresh();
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
      value={{ items, claims, ready, error, addItem, requestClaim, resolveClaim, updateItemStatus, refresh }}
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
