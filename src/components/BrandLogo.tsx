import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Crown } from "lucide-react-native";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showProBadge?: boolean;
  onPress?: () => void;
}

const DIMENSIONS = {
  sm: { width: 112, height: 36 },
  md: { width: 128, height: 42 },
  lg: { width: 152, height: 48 },
} as const;

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = "md",
  showProBadge = false,
  onPress,
}) => {
  const dim = DIMENSIONS[size];
  const content = (
    <View style={styles.row}>
      <Image
        source={require("../../assets/clipstoreel-logo.png")}
        style={{ width: dim.width, height: dim.height }}
        resizeMode="contain"
      />
      {showProBadge && (
        <LinearGradient
          colors={["#fbbf24", "#facc15", "#f59e0b"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.proPill}
        >
          <Crown size={10} color="#020617" fill="#020617" />
          <Text style={styles.proPillText}>PRO</Text>
        </LinearGradient>
      )}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [pressed && { opacity: 0.8 }]}
      >
        {content}
      </Pressable>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  proPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#fde68a",
  },
  proPillText: {
    color: "#020617",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
});

