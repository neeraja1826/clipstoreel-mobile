import { useEffect } from "react";
import { ActivityIndicator, Text, View, StyleSheet } from "react-native";
import { router } from "expo-router";
import { supabase } from "../../services/supabase";

export default function AuthCallbackScreen() {
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      router.replace(data.session ? "/(tabs)" : "/(auth)/login");
    });
    return () => {
      active = false;
    };
  }, []);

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
