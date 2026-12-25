import { useCallback, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { ArrowLeft, Bell, Trash2 } from "lucide-react-native";
import {
  clearStoredNotifications,
  getStoredNotifications,
  type AppNotificationItem,
} from "../services/notifications";

export default function NotificationsScreen() {
  const [items, setItems] = useState<AppNotificationItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      void getStoredNotifications().then(setItems);
    }, []),
  );

  const handleClear = async () => {
    await clearStoredNotifications();
    setItems([]);
  };

  const handlePress = (item: AppNotificationItem) => {
    if (item.type === "new_template" && item.templateId) {
      router.push(`/editor/${item.templateId}`);
    } else if (item.type === "subscription_promo") {
      router.push("/pricing");
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <ArrowLeft size={20} color="#0f172a" />
        </Pressable>
        <Text style={styles.headerTitle}>Notifications</Text>
        {items.length > 0 ? (
          <Pressable onPress={() => void handleClear()} style={styles.iconBtn}>
            <Trash2 size={18} color="#ef4444" />
          </Pressable>
        ) : (
          <View style={styles.iconBtn} />
        )}
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={
          items.length === 0 ? styles.emptyContainer : styles.listContent
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Bell size={36} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptySubtitle}>
              New templates and subscription offers will appear here.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => handlePress(item)}>
            <View style={styles.cardIcon}>
              <Bell size={18} color="#7c3aed" />
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              {Boolean(item.body) && (
                <Text style={styles.cardText}>{item.body}</Text>
              )}
              <Text style={styles.cardTime}>
                {new Date(item.receivedAt).toLocaleString()}
              </Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FDFDFF" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  listContent: { padding: 16, gap: 10 },
  emptyContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyWrap: { alignItems: "center", paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: "#334155" },
  emptySubtitle: {
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
  },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#f5f3ff",
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: { flex: 1, gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  cardText: { fontSize: 13, color: "#475569", lineHeight: 18 },
  cardTime: { fontSize: 11, color: "#94a3b8", marginTop: 2 },
});
