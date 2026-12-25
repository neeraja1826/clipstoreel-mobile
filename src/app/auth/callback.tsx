import { useEffect } from "react";
import { ActivityIndicator, Text, View, StyleSheet } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "../../services/supabase";

export default function AuthCallbackScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();

  useEffect(() => {
    let active = true;
    const finishAuth = async () => {
      if (code && typeof code === "string") {
        await supabase.auth.exchangeCodeForSession(code).catch(() => {});
      }
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      router.replace(data.session ? "/(tabs)" : "/(auth)/login");
    };
    void finishAuth();
    return () => {
      active = false;
    };
  }, [code]);

  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color="#7c3aed" />
      <Text style={styles.text}>Completing sign-in...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FDFDFF",
  },
  text: { marginTop: 12, color: "#64748b", fontSize: 11 },
});
