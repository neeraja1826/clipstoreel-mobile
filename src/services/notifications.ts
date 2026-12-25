import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { router } from "expo-router";
import { apiRequest } from "./api";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!Device.isDevice) return null;

  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync("new-template", {
        name: "New Templates",
        importance: Notifications.AndroidImportance.HIGH,
        sound: "default",
      });
      await Notifications.setNotificationChannelAsync("promo", {
        name: "Offers & Subscriptions",
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: "default",
      });
    } catch {
      // Ignore on Expo Go / devices where notification channel manager is unavailable
    }
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") return null;

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  const tokenData = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined,
  );
  const token = tokenData.data;

  await apiRequest<{ ok: boolean }>("/api/notifications/register-token", {
    method: "POST",
    body: JSON.stringify({ token, platform: Platform.OS }),
  }).catch(() => { });

  return token;
}

const STORAGE_KEY = "clipstoreel_notifications_v1";

export type AppNotificationItem = {
  id: string;
  title: string;
  body: string;
  type?: string;
  templateId?: string;
  receivedAt: string;
};

export async function getStoredNotifications(): Promise<AppNotificationItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AppNotificationItem[]) : [];
  } catch {
    return [];
  }
}

export async function clearStoredNotifications(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
}

async function saveNotification(item: AppNotificationItem): Promise<void> {
  const existing = await getStoredNotifications();
  const next = [item, ...existing.filter((n) => n.id !== item.id)].slice(0, 50);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

export function subscribeNotificationNavigation() {
  const receivedSub = Notifications.addNotificationReceivedListener(
    (notification) => {
      const content = notification.request.content;
      const data = content.data as
        | { type?: string; templateId?: string }
        | undefined;
      void saveNotification({
        id: notification.request.identifier,
        title: content.title ?? "ClipstoReel",
        body: content.body ?? "",
        type: data?.type,
        templateId: data?.templateId,
        receivedAt: new Date().toISOString(),
      });
    },
  );

  const responseSub = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const content = response.notification.request.content;
      const data = content.data as
        | { type?: string; templateId?: string }
        | undefined;
      void saveNotification({
        id: response.notification.request.identifier,
        title: content.title ?? "ClipstoReel",
        body: content.body ?? "",
        type: data?.type,
        templateId: data?.templateId,
        receivedAt: new Date().toISOString(),
      });
      if (data?.type === "new_template" && data.templateId) {
        router.push(`/editor/${data.templateId}`);
      } else if (data?.type === "subscription_promo") {
        router.push("/pricing");
      }
    },
  );

  return {
    remove: () => {
      receivedSub.remove();
      responseSub.remove();
    },
  };
}
