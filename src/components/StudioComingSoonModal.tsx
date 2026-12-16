import React from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowRight,
  CheckCircle2,
  Layers,
  Sparkles,
  Wand2,
  X,
} from "lucide-react-native";

interface StudioComingSoonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onContinueToStudio: () => void;
  isNavigating?: boolean;
}

const FEATURES = [
  {
    icon: Wand2,
    text: "New cinematic effects, color grades & speed-ramp presets",
  },
  {
    icon: Layers,
    text: "More spatial transitions, kinetic text & multi-track controls",
  },
  {
    icon: CheckCircle2,
    text: "Unlimited free, watermark-free exports while we build",
  },
] as const;

export const StudioComingSoonModal: React.FC<StudioComingSoonModalProps> = ({
  isOpen,
  onClose,
  onContinueToStudio,
  isNavigating = false,
}) => {
  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isNavigating) onClose();
      }}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (!isNavigating) onClose();
        }}
      >
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          <LinearGradient
            colors={["#020617", "#1e1b4b", "#3b0764"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.glow} />

            <Pressable
              disabled={isNavigating}
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={16} color="rgba(255,255,255,0.85)" />
            </Pressable>

            <View style={styles.pill}>
              <Sparkles size={11} color="#e9d5ff" />
              <Text style={styles.pillText}>Custom Studio • Beta Preview</Text>
            </View>

            <Text style={styles.title}>
              More Effects &amp; Transitions Coming Soon
            </Text>
            <Text style={styles.subtitle}>
              Custom Studio is live and{" "}
              <Text style={styles.boldWhite}>100% watermark-free</Text> today.
              We&apos;re actively building big upgrades for it in upcoming
              releases.
            </Text>
          </LinearGradient>

          <View style={styles.body}>
            <View style={styles.list}>
              {FEATURES.map(({ icon: Icon, text }) => (
                <View key={text} style={styles.listItem}>
                  <View style={styles.listIconBox}>
                    <Icon size={12} color="#7c3aed" />
                  </View>
                  <Text style={styles.listText}>{text}</Text>
                </View>
              ))}
            </View>

            <View style={styles.actions}>
              <Pressable
                disabled={isNavigating}
                onPress={onClose}
                style={({ pressed }) => [
                  styles.cancelBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                disabled={isNavigating}
                onPress={onContinueToStudio}
                style={({ pressed }) => [
                  styles.primaryBtnWrap,
                  pressed && styles.pressed,
                ]}
              >
                <LinearGradient
                  colors={["#7c3aed", "#4f46e5", "#6d28d9"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryBtn}
                >
                  {isNavigating ? (
                    <>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.primaryText}>Opening Studio...</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.primaryText}>Open Custom Studio</Text>
                      <ArrowRight size={14} color="#FFFFFF" />
                    </>
                  )}
                </LinearGradient>
              </Pressable>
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
    overflow: "hidden",
  },
  glow: {
    position: "absolute",
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(168,85,247,0.28)",
  },
  closeBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    padding: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(192,132,252,0.2)",
    borderWidth: 1,
    borderColor: "rgba(216,180,254,0.3)",
    marginBottom: 12,
  },
  pillText: {
    color: "#e9d5ff",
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
    color: "#cbd5e1",
    fontSize: 12,
    lineHeight: 18,
  },
  boldWhite: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  body: {
    padding: 22,
    gap: 18,
  },
  list: {
    gap: 10,
  },
  listItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  listIconBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: "#faf5ff",
    borderWidth: 1,
    borderColor: "rgba(233,213,255,0.8)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  listText: {
    flex: 1,
    color: "#334155",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "800",
  },
  primaryBtnWrap: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  primaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  primaryText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  pressed: { opacity: 0.85 },
});
