import { useEffect } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { savePushToken } from "../services/pushNotifications";
import { supabase } from "../services/supabase";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function usePushNotifications(userId) {
  useEffect(() => {
    if (!userId || Platform.OS !== "android" || !Device.isDevice || !supabase) return undefined;
    if (Constants.appOwnership === "expo") {
      console.info("Remote push notifications require a BALIK development build, not Expo Go.");
      return undefined;
    }

    let cancelled = false;
    const registerDevice = async () => {
      await Notifications.setNotificationChannelAsync("default", {
        name: "BALIK notifications",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#2D82AD",
      });

      const currentPermission = await Notifications.getPermissionsAsync();
      let permissionStatus = currentPermission.status;
      if (permissionStatus !== "granted") {
        permissionStatus = (await Notifications.requestPermissionsAsync()).status;
      }
      if (permissionStatus !== "granted") {
        console.info("BALIK push notifications are disabled because permission was not granted.");
        return;
      }

      const projectId = Constants.easConfig?.projectId
        || Constants.expoConfig?.extra?.eas?.projectId;
      if (!projectId) {
        console.warn("BALIK push notifications need an EAS project ID. Run `npx eas-cli@latest init`.");
        return;
      }

      const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      if (cancelled) return;

      const { error } = await supabase.from("push_tokens").upsert({
        user_id: userId,
        expo_push_token: token,
        platform: "android",
      }, { onConflict: "user_id,expo_push_token" });
      if (error) throw error;
      await savePushToken(userId, token);
    };

    registerDevice().catch((error) => {
      console.error("Could not register this device for BALIK push notifications:", error);
    });

    return () => {
      cancelled = true;
    };
  }, [userId]);
}
