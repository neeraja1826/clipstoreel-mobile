import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Home } from "lucide-react-native";
import { BrandLogo } from "../components/BrandLogo";

export default function NotFoundScreen() {
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <BrandLogo size="md" />
      <Text style={styles.code}>404</Text>
      <Text style={styles.title}>Page not found</Text>
      <Text style={styles.description}>
        This route does not exist. Continue browsing Clips to Reel.
      </Text>

      <Pressable
        onPress={() => router.replace("/(tabs)")}
        style={({ pressed }) => [
          styles.homeButton,
          pressed && { opacity: 0.9 },
        ]}
      >
        <Home size={15} color="#FFFFFF" />
        <Text style={styles.homeButtonText}>Back to Home</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#ffffff",
    gap: 10,
  },
  code: {
    marginTop: 12,
    fontSize: 52,
    fontWeight: "900",
    color: "#e11d48",
    letterSpacing: -1,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#09090b",
  },
  description: {
    fontSize: 13.5,
    lineHeight: 20,
    color: "#52525b",
    textAlign: "center",
    maxWidth: 280,
  },
  homeButton: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#09090b",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  homeButtonText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#ffffff",
  },
});
