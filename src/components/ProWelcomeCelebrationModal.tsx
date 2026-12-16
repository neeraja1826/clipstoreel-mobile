import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Check, Crown, Sparkles } from "lucide-react-native";

interface ProWelcomeCelebrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  creditsAdded?: number;
  draftSlots?: number;
}

export const ProWelcomeCelebrationModal: React.FC<
  ProWelcomeCelebrationModalProps
> = ({ isOpen, onClose, creditsAdded = 10, draftSlots = 2 }) => {
  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <LinearGradient
          colors={["#0f172a", "#18181b", "#09090b"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          <View style={styles.topBadge}>
            <Sparkles size={12} color="#fbbf24" />
            <Text style={styles.topBadgeText}>PRO UNLOCKED</Text>
          </View>

          <LinearGradient
            colors={["#f59e0b", "#ea580c"]}
            style={styles.crownCircle}
          >
            <Crown size={32} color="#ffffff" />
          </LinearGradient>

          <Text style={styles.title}>Welcome to Clips to Reel Pro!</Text>
          <Text style={styles.subtitle}>
            Your credits are active now and never expire.
          </Text>

          <View style={styles.perksBox}>
            <View style={styles.perkRow}>
              <Check size={14} color="#34d399" />
              <Text style={styles.perkText}>
                +{creditsAdded} Clean 1080p MP4 Exports added
              </Text>
            </View>
            <View style={styles.perkRow}>
              <Check size={14} color="#34d399" />
              <Text style={styles.perkText}>
                All Pro templates & trending beats unlocked
              </Text>
            </View>
            <View style={styles.perkRow}>
              <Check size={14} color="#34d399" />
              <Text style={styles.perkText}>
                Up to {draftSlots} cloud drafts & Saved Brand Profile
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.ctaWrap, pressed && styles.pressed]}
          >
            <LinearGradient
              colors={["#f59e0b", "#ea580c"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.ctaGradient}
            >
              <Text style={styles.ctaText}>Start Creating Pro Reels</Text>
            </LinearGradient>
          </Pressable>
        </LinearGradient>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(9, 9, 11, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 26,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.35)",
    alignItems: "center",
    gap: 12,
  },
  topBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(245, 158, 11, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.3)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  topBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#fde68a",
    letterSpacing: 0.8,
  },
  crownCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  title: {
    fontSize: 21,
    fontWeight: "900",
    color: "#ffffff",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    color: "#cbd5e1",
    textAlign: "center",
  },
  perksBox: {
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    padding: 14,
    gap: 9,
    marginVertical: 4,
  },
  perkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  perkText: {
    flex: 1,
    fontSize: 12.5,
    color: "#f4f4f5",
    fontWeight: "600",
  },
  ctaWrap: {
    width: "100%",
    borderRadius: 14,
    overflow: "hidden",
    marginTop: 4,
  },
  ctaGradient: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
  },
  ctaText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#ffffff",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
});
