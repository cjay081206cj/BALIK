import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let persistAuthSession = true;
const temporaryAuthStorage = new Map();
const projectRef = supabaseUrl?.match(/^https?:\/\/([^.\/]+)/i)?.[1];
const authStorageKey = projectRef ? `sb-${projectRef}-auth-token` : null;

const authStorage = {
  getItem: async (key) => (
    persistAuthSession
      ? AsyncStorage.getItem(key)
      : temporaryAuthStorage.get(key) || null
  ),
  setItem: async (key, value) => {
    if (persistAuthSession) {
      await AsyncStorage.setItem(key, value);
    } else {
      temporaryAuthStorage.set(key, value);
    }
  },
  removeItem: async (key) => {
    temporaryAuthStorage.delete(key);
    await AsyncStorage.removeItem(key);
  },
};

export async function setRememberSession(remember) {
  persistAuthSession = remember;
  if (!remember) {
    temporaryAuthStorage.clear();
    if (authStorageKey) await AsyncStorage.removeItem(authStorageKey);
  }
}

export const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: authStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
