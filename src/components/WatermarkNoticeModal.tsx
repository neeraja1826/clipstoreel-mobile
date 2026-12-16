import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight, Crown, Info, Sparkles, X } from "lucide-react-native";

interface WatermarkNoticeModalProps {
  isOpen: boolean;
  onContinueWithWatermark: () => void;
  onUpgrade: () => void;
  planTier: string;
  watermarkedCredits: number;
}

export const WatermarkNoticeModal: React.FC<WatermarkNoticeModalProps> = ({
  isOpen,
  onContinueWithWatermark,
  onUpgrade,
  planTier,
  watermarkedCredits,
}) => {
  const isPaidTier = planTier !== "basic";
  const remainingLabel = `${watermarkedCredits} watermarked ${
    watermarkedCredits === 1 ? "export" : "exports"
  } left`;

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onContinueWithWatermark}
    >
      <Pressable style={styles.backdrop} onPress={onContinueWithWatermark}>
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          <LinearGradient
            colors={["#f59e0b", "#f97316", "#f43f5e"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <Pressable
              onPress={onContinueWithWatermark}
              style={styles.closeBtn}
            >
              <X size={16} color="#FFFFFF" />
            </Pressable>

            <View style={styles.pill}>
              <Info size={11} color="#FFFFFF" />
              <Text style={styles.pillText}>
                Credit Notice • {remainingLabel}
              </Text>
            </View>

            <Text style={styles.title}>
              {isPaidTier
                ? "Your 10 Clean Pro Exports Are Used"
                : "Your 2 Free Clean Exports Are Used"}
            </Text>
            <Text style={styles.subtitle}>
              {isPaidTier
                ? "You've completed your 10 watermark-free Pro exports. This reel will export with a subtle Clips to Reel watermark."
                : "You've completed your 2 free watermark-free exports. This reel will export with a subtle Clips to Reel watermark."}
            </Text>
          </LinearGradient>

          <View style={styles.body}>
            <View style={styles.balanceBox}>
              <View style={styles.balanceTopRow}>
                <Text style={styles.balanceLabel}>Remaining Balance</Text>
                <View style={styles.balanceBadge}>
                  <Text style={styles.balanceBadgeText}>
                    0 Clean • {watermarkedCredits} Watermarked
                  </Text>
                </View>
              </View>
              <Text style={styles.balanceHint}>
                Upgrade anytime to add{" "}
                <Text style={styles.bold}>+10 watermark-free exports</Text>{" "}
                without losing the media you just uploaded.
              </Text>
            </View>

            <View style={styles.actions}>
              <Pressable
                onPress={onUpgrade}
                style={({ pressed }) => [
                  styles.upgradeWrap,
                  pressed && styles.pressed,
                ]}
              >
                <LinearGradient
                  colors={["#f59e0b", "#f97316", "#f43f5e"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.upgradeBtn}
                >
                  <Crown size={15} color="#FFFFFF" />
                  <Text style={styles.upgradeText}>
                    {isPaidTier
                      ? "Top Up +10 Clean Exports"
                      : "Remove Watermark — Go Pro"}
                  </Text>
                  <ArrowRight size={14} color="#FFFFFF" />
                </LinearGradient>
              </Pressable>

              <Pressable
                onPress={onContinueWithWatermark}
                style={({ pressed }) => [
                  styles.continueBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.continueText}>
                  Continue with Watermark ({remainingLabel})
                </Text>
              </Pressable>
            </View>

            <View style={styles.noteRow}>
              <Sparkles size={12} color="#a855f7" />
              <Text style={styles.noteText}>
                Your uploaded photos stay saved in the editor if you upgrade
                now.
              </Text>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(2,6,23,0.7)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.28,
    shadowRadius: 32,
    elevation: 18,
  },
  header: {
    padding: 22,
    position: "relative",
  },
  closeBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    padding: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.2)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    marginBottom: 12,
  },
  pillText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 24,
    paddingRight: 28,
  },
  subtitle: {
    marginTop: 6,
    color: "rgba(255,255,255,0.92)",
    fontSize: 12,
    lineHeight: 17.5,
  },
  body: {
    padding: 22,
    gap: 16,
  },
  balanceBox: {
    borderRadius: 16,
    backgroundColor: "rgba(255,251,235,0.85)",
    borderWidth: 1,
    borderColor: "rgba(253,230,138,0.8)",
    padding: 14,
    gap: 6,
  },
  balanceTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  balanceLabel: {
    color: "#451a03",
    fontSize: 12,
    fontWeight: "800",
  },
  balanceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#fde68a",
  },
  balanceBadgeText: {
    color: "#92400e",
    fontSize: 10.5,
    fontWeight: "900",
  },
  balanceHint: {
    color: "rgba(120,53,15,0.85)",
    fontSize: 11,
    lineHeight: 16,
  },
  bold: { fontWeight: "900" },
  actions: { gap: 10 },
  upgradeWrap: { borderRadius: 12, overflow: "hidden" },
  upgradeBtn: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  upgradeText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  continueBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    alignItems: "center",
  },
  continueText: { color: "#334155", fontSize: 12, fontWeight: "800" },
  noteRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  noteText: { color: "#94a3b8", fontSize: 10, textAlign: "center" },
  pressed: { opacity: 0.85 },
});
