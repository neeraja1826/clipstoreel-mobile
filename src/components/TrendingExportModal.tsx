import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Slider from "@react-native-community/slider";
import {
  CheckCircle2,
  Download,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react-native";
import type { ExportAudioSettings } from "../services/export";
import { EXPORT_CONTRACT } from "../constants/exportProfiles";

interface TrendingExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectExport: (settings: ExportAudioSettings) => void;
  isTrending?: boolean;
  audioName?: string;
}

export const TrendingExportModal: React.FC<TrendingExportModalProps> = ({
  isOpen,
  onClose,
  onSelectExport,
  isTrending = false,
  audioName = "Trending Audio",
}) => {
  const [muteMusic, setMuteMusic] = useState(false);
  const [muteVideoAudio, setMuteVideoAudio] = useState(false);
  const [musicVolume, setMusicVolume] = useState<number>(
    EXPORT_CONTRACT.audio.defaultMusicVolume,
  );
  const [videoAudioVolume, setVideoAudioVolume] = useState<number>(
    EXPORT_CONTRACT.audio.defaultVideoVolume,
  );

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityLabel="Close export options"
          >
            <X size={16} color="#94a3b8" />
          </Pressable>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <View style={styles.badge}>
                <Sparkles size={11} color="#e11d48" />
                <Text style={styles.badgeText}>Beat-Synced Export</Text>
              </View>
              <Text style={styles.title}>Choose Your Audio Mix</Text>
              <Text style={styles.subtitle}>
                {isTrending ? (
                  <>
                    Your cuts are synced to{" "}
                    <Text style={styles.audioName}>{audioName}</Text>. Set
                    separate levels for clip audio and template music.
                  </>
                ) : (
                  "Set separate levels for uploaded video audio and template music."
                )}
              </Text>
            </View>

            <View style={styles.options}>
              {/* OPTION 1: EXPORT WITHOUT AUDIO (RECOMMENDED) */}
              <View style={styles.optionEmerald}>
                <View style={styles.optionHead}>
                  <View style={styles.emeraldIconBox}>
                    <VolumeX size={15} color="#FFFFFF" />
                  </View>
                  <View style={styles.optionTitleCol}>
                    <View style={styles.optionTitleRow}>
                      <Text style={styles.optionTitle}>
                        Export Without Audio
                      </Text>
                      <View style={styles.recommendedPill}>
                        <CheckCircle2 size={10} color="#FFFFFF" />
                        <Text style={styles.recommendedText}>Recommended</Text>
                      </View>
                    </View>
                    <Text style={styles.emeraldSub}>
                      Best for Instagram Reels, TikTok &amp; YouTube Shorts
                    </Text>
                  </View>
                </View>

                <Text style={styles.optionBody}>
                  {isTrending
                    ? "Exports a silent beat-synced MP4. Add the official trending audio inside Instagram or YouTube to avoid audio rights issues."
                    : "Exports a silent MP4 with no uploaded clip audio or template music."}
                </Text>

                <Pressable
                  onPress={() =>
                    onSelectExport({
                      muteMusic: true,
                      muteVideoAudio: true,
                      musicVolume,
                      videoAudioVolume,
                    })
                  }
                  style={({ pressed }) => [
                    styles.emeraldBtnWrap,
                    pressed && styles.pressed,
                  ]}
                >
                  <LinearGradient
                    colors={["#059669", "#0d9488"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.ctaBtn}
                  >
                    <Download size={14} color="#FFFFFF" />
                    <Text style={styles.ctaText}>
                      Export Silent Video (Recommended)
                    </Text>
                  </LinearGradient>
                </Pressable>
              </View>

              {/* OPTION 2: EXPORT WITH AUDIO + DISCLAIMER */}
              <View style={styles.optionSlate}>
                <View style={styles.optionHead}>
                  <View style={styles.slateIconBox}>
                    <Volume2 size={15} color="#FFFFFF" />
                  </View>
                  <View style={styles.optionTitleCol}>
                    <Text style={styles.optionTitle}>Export With Audio</Text>
                    <Text style={styles.slateSub}>
                      Adjust each audio source independently before exporting
                    </Text>
                  </View>
                </View>

                <View style={styles.mixControls}>
                  <View style={styles.mixControl}>
                    <View style={styles.mixControlHeader}>
                      <Text style={styles.mixControlLabel}>Clip audio</Text>
                      <Pressable
                        onPress={() => setMuteVideoAudio((value) => !value)}
                        style={[
                          styles.mixMuteButton,
                          muteVideoAudio && styles.mixMuteButtonActive,
                        ]}
                      >
                        {muteVideoAudio ? (
                          <VolumeX size={12} color="#ffffff" />
                        ) : (
                          <Volume2 size={12} color="#ffffff" />
                        )}
                        <Text style={styles.mixMuteText}>
                          {muteVideoAudio ? "Muted" : "On"}
                        </Text>
                      </Pressable>
                    </View>
                    <Slider
                      minimumValue={0}
                      maximumValue={1}
                      value={videoAudioVolume}
                      onValueChange={setVideoAudioVolume}
                      minimumTrackTintColor="#7c3aed"
                      maximumTrackTintColor="#d4d4d8"
                      thumbTintColor="#7c3aed"
                      disabled={muteVideoAudio}
                    />
                  </View>
                  <View style={styles.mixControl}>
                    <View style={styles.mixControlHeader}>
                      <Text style={styles.mixControlLabel}>Template music</Text>
                      <Pressable
                        onPress={() => setMuteMusic((value) => !value)}
                        style={[
                          styles.mixMuteButton,
                          muteMusic && styles.mixMuteButtonActive,
                        ]}
                      >
                        {muteMusic ? (
                          <VolumeX size={12} color="#ffffff" />
                        ) : (
                          <Volume2 size={12} color="#ffffff" />
                        )}
                        <Text style={styles.mixMuteText}>
                          {muteMusic ? "Muted" : "On"}
                        </Text>
                      </Pressable>
                    </View>
                    <Slider
                      minimumValue={0}
                      maximumValue={1}
                      value={musicVolume}
                      onValueChange={setMusicVolume}
                      minimumTrackTintColor="#7c3aed"
                      maximumTrackTintColor="#d4d4d8"
                      thumbTintColor="#7c3aed"
                      disabled={muteMusic}
                    />
                  </View>
                </View>

                {isTrending && (
                  <View style={styles.disclaimerBox}>
                    <ShieldAlert size={14} color="#d97706" />
                    <Text style={styles.disclaimerText}>
                      <Text style={styles.disclaimerBold}>
                        Audio Rights Notice:{" "}
                      </Text>
                      Trending music belongs to its respective copyright
                      owners. Use the official audio in the social app when
                      needed.
                    </Text>
                  </View>
                )}

                <Pressable
                  onPress={() =>
                    onSelectExport({
                      muteMusic,
                      muteVideoAudio,
                      musicVolume,
                      videoAudioVolume,
                    })
                  }
                  style={({ pressed }) => [
                    styles.slateBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Download size={14} color="#FFFFFF" />
                  <Text style={styles.ctaText}>Export With Audio Anyway</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(2,6,23,0.75)",
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "90%",
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderWidth: 1,
    borderColor: "#f1f5f9",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.28,
    shadowRadius: 32,
    elevation: 18,
  },
  closeBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    zIndex: 10,
    padding: 6,
    borderRadius: 999,
  },
  header: {
    paddingRight: 28,
    marginBottom: 14,
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fecdd3",
    marginBottom: 8,
  },
  badgeText: {
    color: "#e11d48",
    fontSize: 9.5,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  title: {
    color: "#0f172a",
    fontSize: 18,
    fontWeight: "900",
  },
  subtitle: {
    marginTop: 4,
    color: "#64748b",
    fontSize: 11.5,
    lineHeight: 16.5,
  },
  audioName: { color: "#334155", fontWeight: "700" },
  options: { gap: 12 },
  optionEmerald: {
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "rgba(16,185,129,0.8)",
    backgroundColor: "rgba(236,253,245,0.45)",
    padding: 13,
    gap: 10,
  },
  optionSlate: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "rgba(248,250,252,0.75)",
    padding: 13,
    gap: 10,
  },
  optionHead: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  emeraldIconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
  },
  slateIconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#1e293b",
    alignItems: "center",
    justifyContent: "center",
  },
  optionTitleCol: { flex: 1, gap: 2 },
  optionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  optionTitle: {
    color: "#0f172a",
    fontSize: 12.5,
    fontWeight: "900",
  },
  recommendedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "#059669",
  },
  recommendedText: {
    color: "#FFFFFF",
    fontSize: 8.5,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  emeraldSub: {
    color: "#047857",
    fontSize: 10,
    fontWeight: "700",
  },
  slateSub: {
    color: "#64748b",
    fontSize: 10,
  },
  mixControls: {
    gap: 8,
    paddingVertical: 2,
  },
  mixControl: {
    gap: 2,
  },
  mixControlHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  mixControlLabel: {
    color: "#334155",
    fontSize: 10.5,
    fontWeight: "800",
  },
  mixMuteButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    backgroundColor: "#334155",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  mixMuteButtonActive: {
    backgroundColor: "#dc2626",
  },
  mixMuteText: {
    color: "#ffffff",
    fontSize: 9.5,
    fontWeight: "700",
  },
  optionBody: {
    color: "#475569",
    fontSize: 11,
    lineHeight: 16,
  },
  emeraldBtnWrap: {
    borderRadius: 12,
    overflow: "hidden",
  },
  ctaBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  slateBtn: {
    borderRadius: 12,
    backgroundColor: "#0f172a",
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  ctaText: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "800",
  },
  disclaimerBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    borderRadius: 10,
    backgroundColor: "rgba(255,251,235,0.95)",
    borderWidth: 1,
    borderColor: "rgba(253,230,138,0.8)",
    padding: 9,
  },
  disclaimerText: {
    flex: 1,
    color: "#78350f",
    fontSize: 10,
    lineHeight: 14.5,
  },
  disclaimerBold: { fontWeight: "800" },
  pressed: { opacity: 0.85 },
});
