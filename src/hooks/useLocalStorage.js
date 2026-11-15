import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(initialValue);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const saved = await AsyncStorage.getItem(key);
        if (active && saved !== null) setValue(JSON.parse(saved));
      } catch (error) {
        console.warn("Could not load saved data:", error);
      } finally {
        if (active) setReady(true);
      }
    }
    load();
    return () => { active = false; };
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(key, JSON.stringify(value)).catch((error) =>
      console.warn("Could not save data:", error)
    );
  }, [key, value, ready]);

  return [value, setValue, ready];
}