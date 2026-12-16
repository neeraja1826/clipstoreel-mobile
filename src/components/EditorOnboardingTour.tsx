import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowRight,
  Download,
  ImagePlus,
  LayoutGrid,
  Sparkles,
  X,
} from "lucide-react-native";

export const EDITOR_TOUR_SEEN_KEY = "ctr_editor_tour_seen_v1";

interface EditorOnboardingTourProps {
  visible: boolean;
  onDismiss: () => void;
}

const STEPS = [
  {
    stepLabel: "WELCOME",
    title: "Create Viral Reels in 3 Steps",
    description:
      "Every slot in this template already has cinema-grade timing, transitions, and beat-synced music.",
    colors: ["#6366f1", "#7c3aed"] as const,
    icon: Sparkles,
  },
  {
    stepLabel: "1/3 • UPLOAD YOUR CLIPS",
    title: "Tap Any Slot to Add Photos or Videos",
    description:
      "Drag slots to reorder, tap crop to adjust framing, and mix portrait photos or short clips seamlessly.",
    colors: ["#4f46e5", "#0ea5e9"] as const,
    icon: ImagePlus,
  },
  {
    stepLabel: "2/3 • ADD A BRAND OUTRO",
    title: "Make It Unmistakably Yours",
    description:
      "Tap 'Add Outro Card' at the end of your grid to customize your brand title, tagline, and social handle across 12 designer styles.",
    colors: ["#8b5cf6", "#ec4899"] as const,
    icon: LayoutGrid,
  },
  {
    stepLabel: "3/3 • EXPORT YOUR REEL",
    title: "Preview Live & Export 1080p MP4",
    description:
      "Switch to the Preview tab anytime to watch your reel in real-time, then export a watermark-ready MP4 straight to your phone.",
    colors: ["#f59e0b", "#ea580c"] as const,
    icon: Download,
  },
];

export const EditorOnboardingTour: React.FC<EditorOnboardingTourProps> = ({
  visible,
  onDismiss,
}) => {
  const [step, setStep] = useState(0);
  const bounceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    setStep(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: -6,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 0,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, bounceAnim]);

  const markSeenAndClose = async () => {
    try {
      await AsyncStorage.setItem(EDITOR_TOUR_SEEN_KEY, "1");
    } catch {
      // ignore storage errors
    }
    onDismiss();
  };

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      void markSeenAndClose();
    }
  };

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={markSeenAndClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.stepPill}>
              <Text style={styles.stepPillText}>{current.stepLabel}</Text>
            </View>
            <Pressable
              onPress={markSeenAndClose}
              style={styles.closeBtn}
              accessibilityLabel="Close onboarding tour"
            >
              <X size={16} color="#71717a" />
            </Pressable>
          </View>

          <Animated.View
            style={[
              styles.iconWrap,
              { transform: [{ translateY: bounceAnim }] },
            ]}
          >
            <LinearGradient
              colors={current.colors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconCircle}
            >
              <Icon size={28} color="#ffffff" />
            </LinearGradient>
          </Animated.View>

          <Text style={styles.title}>{current.title}</Text>
          <Text style={styles.description}>{current.description}</Text>

          <View style={styles.dotsRow}>
            {STEPS.map((s, idx) => (
              <Pressable
                key={s.stepLabel}
                onPress={() => setStep(idx)}
                style={[styles.dot, idx === step && styles.dotActive]}
              />
            ))}
          </View>

          <View style={styles.footerRow}>
            <Pressable onPress={markSeenAndClose} style={styles.skipBtn}>
              <Text style={styles.skipText}>Skip tour</Text>
            </Pressable>

            <Pressable
              onPress={handleNext}
              style={({ pressed }) => [
                styles.nextWrap,
                pressed && styles.pressed,
              ]}
            >
              <LinearGradient
                colors={["#4f46e5", "#7c3aed"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.nextBtn}
              >
                <Text style={styles.nextText}>
                  {isLast ? "Start Editing" : "Next"}
                </Text>
                <ArrowRight size={15} color="#ffffff" />
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(9, 9, 11, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: "#e4e4e7",
    alignItems: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.22,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
  topRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  stepPill: {
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stepPillText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#4338ca",
    letterSpacing: 0.7,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#f4f4f5",
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: {
    marginBottom: 14,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#6366f1",
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: "#09090b",
    textAlign: "center",
    marginBottom: 8,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    color: "#52525b",
    textAlign: "center",
    marginBottom: 18,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 18,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#e4e4e7",
  },
  dotActive: {
    width: 22,
    backgroundColor: "#4f46e5",
  },
  footerRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  skipBtn: {
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  skipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#71717a",
  },
  nextWrap: {
    borderRadius: 12,
    overflow: "hidden",
  },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  nextText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#ffffff",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
});
