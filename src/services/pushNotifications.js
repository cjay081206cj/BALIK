import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

const pushTokenStorageKey = (userId) => `balik-push-token-${userId}`;

export async function sendPushNotification(event, recordId) {
  if (!supabase) throw new Error("Supabase is not configured.");

  const { error } = await supabase.functions.invoke("send-push-notification", {
    body: { event, recordId },
  });
  if (error) throw error;
}

export async function savePushToken(userId, token) {
  await AsyncStorage.setItem(pushTokenStorageKey(userId), token);
}

export async function unregisterPushToken(userId) {
  if (!supabase) return;

  const token = await AsyncStorage.getItem(pushTokenStorageKey(userId));
  if (!token) return;

  const { error } = await supabase
    .from("push_tokens")
    .delete()
    .eq("user_id", userId)
    .eq("expo_push_token", token);
  if (error) throw error;

  await AsyncStorage.removeItem(pushTokenStorageKey(userId));
}
