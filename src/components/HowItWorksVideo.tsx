import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView } from "expo-video";
import {
  Download,
  Maximize2,
  Pause,
  Play,
  Sparkles,
  UploadCloud,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react-native";
import { ScrollReveal } from "./ScrollReveal";

const STEPS = [
  {
    num: "01",
    title: "Pick a Beat-Synced Template",
    desc: "Choose from viral trends, product promos, or cinematic reels.",
    icon: Sparkles,
    iconColor: "#7c3aed",
    bg: "#faf5ff",
    border: "rgba(233,213,255,0.8)",
  },
  {
    num: "02",
    title: "Drop Your Photos or Clips",
    desc: "Our engine maps every cut, zoom, and transition right on the beat.",
    icon: UploadCloud,
    iconColor: "#4f46e5",
    bg: "#eef2ff",
    border: "rgba(199,210,254,0.8)",
  },
  {
    num: "03",
    title: "Export 1080p on Your GPU",
    desc: "Instant on-device rendering with zero cloud queue wait time.",
    icon: Download,
    iconColor: "#059669",
    bg: "#ecfdf5",
    border: "rgba(167,243,208,0.8)",
  },
] as const;

export const HowItWorksVideo: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const player = useVideoPlayer(
    require("../../assets/how-it-works.mp4"),
    (instance) => {
      instance.loop = true;
      instance.muted = true;
    },
  );

  useEffect(() => {
    if (isPlaying) {
      player.play();
    } else {
      player.pause();
    }
  }, [isPlaying, player]);

  const togglePlay = () => setIsPlaying((p) => !p);
  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    player.muted = next;
  };

  return (
    <View style={styles.section}>
      {/* Header */}
      <ScrollReveal>
        <View style={styles.header}>
          <View style={styles.badge}>
            <Zap size={13} color="#4f46e5" />
            <Text style={styles.badgeText}>Instant GPU Pipeline</Text>
          </View>
          <Text style={styles.title}>How Clips to Reel Works</Text>
          <Text style={styles.subtitle}>
            From raw gallery photos to beat-matched 9:16 viral reels in under 30
            seconds—all inside your device.
          </Text>
        </View>
      </ScrollReveal>

      {/* Gradient Outer Frame + 16:9 Stage */}
      <ScrollReveal delay={60}>
        <LinearGradient
        colors={[
          "rgba(168,85,247,0.25)",
          "rgba(99,102,241,0.15)",
          "rgba(236,72,153,0.25)",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.outerFrame}
      >
        <View style={styles.stage}>
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={false}
          />
          <Pressable
            onPress={togglePlay}
            style={StyleSheet.absoluteFill}
            accessibilityLabel={isPlaying ? "Pause video" : "Play video"}
          />

          <LinearGradient
            pointerEvents="box-none"
            colors={["transparent", "rgba(0,0,0,0.3)", "rgba(0,0,0,0.8)"]}
            style={styles.controlsBar}
          >
            <Pressable
              onPress={togglePlay}
              style={({ pressed }) => [
                styles.controlPill,
                pressed && styles.pressed,
              ]}
            >
              {isPlaying ? (
                <>
                  <Pause size={13} color="#FFFFFF" />
                  <Text style={styles.controlPillText}>Pause</Text>
                </>
              ) : (
                <>
                  <Play size={13} color="#FFFFFF" fill="#FFFFFF" />
                  <Text style={styles.controlPillText}>Play</Text>
                </>
              )}
            </Pressable>

            <View style={styles.rightControls}>
              <Pressable
                onPress={toggleMute}
                style={({ pressed }) => [
                  styles.controlDarkPill,
                  pressed && styles.pressed,
                ]}
              >
                {isMuted ? (
                  <VolumeX size={14} color="rgba(255,255,255,0.85)" />
                ) : (
                  <Volume2 size={14} color="#34d399" />
                )}
              </Pressable>

              <Pressable
                onPress={() => setIsFullscreen(true)}
                style={({ pressed }) => [
                  styles.fullscreenBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Maximize2 size={14} color="#FFFFFF" />
              </Pressable>
            </View>
          </LinearGradient>
        </View>
        </LinearGradient>
      </ScrollReveal>

      {/* 3-Step Summary Strip */}
      <View style={styles.stepsCol}>
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <ScrollReveal key={step.num} delay={idx * 65}>
              <View style={styles.stepCard}>
                <View
                  style={[
                    styles.stepIconBox,
                    { backgroundColor: step.bg, borderColor: step.border },
                  ]}
                >
                  <Icon size={19} color={step.iconColor} />
                </View>
                <View style={styles.stepCopy}>
                  <Text style={styles.stepNum}>STEP {step.num}</Text>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepDesc}>{step.desc}</Text>
                </View>
              </View>
            </ScrollReveal>
          );
        })}
      </View>

      {/* Fullscreen Video Modal */}
      <Modal
        visible={isFullscreen}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setIsFullscreen(false)}
      >
        <View style={styles.fsContainer}>
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            nativeControls
          />
          <Pressable
            onPress={() => setIsFullscreen(false)}
            style={styles.fsCloseBtn}
          >
            <X size={18} color="#FFFFFF" />
            <Text style={styles.fsCloseText}>Close</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
  },
  header: {
    alignItems: "center",
    marginBottom: 14,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    marginBottom: 10,
  },
  badgeText: {
    color: "#4338ca",
    fontSize: 11,
    fontWeight: "800",
  },
  title: {
    color: "#020617",
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: -0.6,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 6,
    color: "#64748b",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    paddingHorizontal: 8,
  },
  outerFrame: {
    padding: 6,
    borderRadius: 28,
    shadowColor: "#7c3aed",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 8,
  },
  stage: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#020617",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  controlsBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  controlPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  controlPillText: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "800",
  },
  rightControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  controlDarkPill: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.58)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  fullscreenBtn: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.58)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  stepsCol: {
    marginTop: 12,
    gap: 8,
  },
  stepCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 13,
    padding: 15,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.8)",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  stepIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCopy: { flex: 1 },
  stepNum: {
    color: "#94a3b8",
    fontSize: 10,
    fontFamily: "monospace",
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  stepTitle: {
    marginTop: 2,
    color: "#0f172a",
    fontSize: 13.5,
    fontWeight: "900",
  },
  stepDesc: {
    marginTop: 3,
    color: "#64748b",
    fontSize: 11.5,
    lineHeight: 16.5,
  },
  fsContainer: {
    flex: 1,
    backgroundColor: "#020617",
  },
  fsCloseBtn: {
    position: "absolute",
    top: 48,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "rgba(15,23,42,0.8)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  fsCloseText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  pressed: { opacity: 0.82 },
});
