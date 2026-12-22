import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Slider from "@react-native-community/slider";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Crown,
  Download,
  Eye,
  EyeOff,
  Film,
  Layers,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react-native";
import type {
  BeatCutSpec,
  BeatFilterType,
  BeatMotionType,
  BeatTransitionInType,
  TemplateSpecV1,
} from "../engine/templateSpec";
import { pickMedia } from "../services/mediaPicker";
import { getMusicTracks, type MusicTrack } from "../services/music";
import {
  cancelExport,
  exportTemplate,
  type ExportResult,
} from "../services/export";
import { checkExportAccessGate } from "../services/billing";
import { trackUsageEvent } from "../services/growth";
import { useAuth } from "../context/AuthContext";
import TemplatePreview, {
  type OutroStyle,
} from "../components/editor/TemplatePreview";
import ExportProgressModal from "../components/ExportProgressModal";
import { UserAccountMenu } from "../components/UserAccountMenu";
import { AuthGateModal } from "../components/AuthGateModal";
import { WatermarkNoticeModal } from "../components/WatermarkNoticeModal";
import {
  UpgradeProModal,
  type UpgradeReason,
} from "../components/UpgradeProModal";
import { MOTION_PRESETS } from "../constants/motionPresets";
import { AUDIO_FALLBACK } from "../constants/audioFallback";
import { EXPORT_CONTRACT } from "../constants/exportProfiles";

type StudioShot = {
  id: string;
  uri: string;
  type: "image" | "video";
  durationSec: number;
};

type MotionCombo = {
  id: string;
  name: string;
  desc: string;
  motion: BeatMotionType;
  transitionIn: BeatTransitionInType;
  filter: BeatFilterType;
  shotSec: number;
};

const COMBOS: MotionCombo[] = MOTION_PRESETS.map((preset) => ({
  id: preset.id,
  name: preset.name,
  desc: preset.description,
  motion: preset.motion,
  transitionIn: preset.transitionIn,
  filter: preset.filter,
  shotSec: preset.durationSec,
}));

const MOTION_OPTIONS: Array<{ id: BeatMotionType; label: string }> = [
  { id: "punch-in", label: "Punch In" },
  { id: "slow-zoom-in", label: "Slow Zoom In" },
  { id: "slow-zoom-out", label: "Slow Zoom Out" },
  { id: "pan-left", label: "Pan Left" },
  { id: "pan-right", label: "Pan Right" },
  { id: "pendulum", label: "Pendulum" },
  { id: "shake", label: "Energy Shake" },
  { id: "static", label: "Static" },
];

const TRANSITION_OPTIONS: Array<{ id: BeatTransitionInType; label: string }> = [
  { id: "cut", label: "Hard Cut" },
  { id: "flash", label: "Flash" },
  { id: "fade", label: "Fade" },
  { id: "whip-up", label: "Whip Up" },
  { id: "zoom-burst", label: "Zoom Burst" },
  { id: "glitch", label: "Glitch" },
  { id: "optical-dissolve", label: "Dissolve" },
];

const FILTER_OPTIONS: Array<{ id: BeatFilterType; label: string }> = [
  { id: "none", label: "Natural" },
  { id: "warm-film", label: "Warm Film" },
  { id: "golden-glow", label: "Golden Glow" },
  { id: "bw", label: "B&W" },
  { id: "emerald-aura", label: "Emerald" },
  { id: "crimson-noir", label: "Crimson Noir" },
  { id: "cyber-tint", label: "Cyber Neon" },
];

const FPS = 30;
const FALLBACK_AUDIO = AUDIO_FALLBACK.sampleUrl;

export default function StudioScreen() {
  const { session, refreshProfile } = useAuth();
  const [toolTab, setToolTab] = useState<"shots" | "motion" | "music" | "outro">(
    "shots",
  );
  const [shots, setShots] = useState<StudioShot[]>([]);
  const [picking, setPicking] = useState(false);

  const [motionMode, setMotionMode] = useState<"combo" | "custom">("combo");
  const [selectedComboId, setSelectedComboId] = useState<string>(COMBOS[0].id);
  const [customMotion, setCustomMotion] = useState<BeatMotionType>("punch-in");
  const [customTransition, setCustomTransition] =
    useState<BeatTransitionInType>("flash");
  const [customFilter, setCustomFilter] = useState<BeatFilterType>("none");

  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  const [musicQuery, setMusicQuery] = useState("");
  const [loadingMusic, setLoadingMusic] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<MusicTrack | null>(null);
  const [muteAudio, setMuteAudio] = useState(false);
  const [muteVideoAudio, setMuteVideoAudio] = useState(false);
  const [musicVolume, setMusicVolume] = useState<number>(
    EXPORT_CONTRACT.audio.defaultMusicVolume,
  );
  const [videoAudioVolume, setVideoAudioVolume] = useState<number>(
    EXPORT_CONTRACT.audio.defaultVideoVolume,
  );

  const [outroStyle, setOutroStyle] = useState<OutroStyle>("none");
  const [outroHandle, setOutroHandle] = useState("@yourbrand");
  const [outroContact, setOutroContact] = useState("Created with Clips to Reel");

  const [playing, setPlaying] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [seekFrame, setSeekFrame] = useState(0);
  const [seekRequestId, setSeekRequestId] = useState(0);
  const [showSafeZones, setShowSafeZones] = useState(true);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportJobId, setExportJobId] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] =
    useState<UpgradeReason>("NO_CREDITS");
  const [watermarkModalOpen, setWatermarkModalOpen] = useState(false);
  const [willShowWatermark, setWillShowWatermark] = useState(false);
  const [wmCreditsRemaining, setWmCreditsRemaining] = useState(0);
  const [exportedFile, setExportedFile] = useState<ExportResult | null>(null);

  const fetchMusic = useCallback(async (q = "") => {
    setLoadingMusic(true);
    try {
      const res = await getMusicTracks(q, 0, 20);
      setMusicTracks(res.tracks || []);
    } catch {
      setMusicTracks([]);
    } finally {
      setLoadingMusic(false);
    }
  }, []);

  useEffect(() => {
    void fetchMusic("");
  }, [fetchMusic]);

  const activeCombo = useMemo(
    () => COMBOS.find((c) => c.id === selectedComboId) ?? COMBOS[0],
    [selectedComboId],
  );

  const spec: TemplateSpecV1 = useMemo(() => {
    const activeMotion =
      motionMode === "combo" ? activeCombo.motion : customMotion;
    const activeTransition =
      motionMode === "combo" ? activeCombo.transitionIn : customTransition;
    const activeFilter =
      motionMode === "combo" ? activeCombo.filter : customFilter;

    let cursor = 0;
    const cuts: BeatCutSpec[] =
      shots.length > 0
        ? shots.map((shot, idx) => {
            const frames = Math.max(24, Math.round(shot.durationSec * FPS));
            const cut: BeatCutSpec = {
              startFrame: cursor,
              endFrame: cursor + frames,
              slotIndex: idx,
              motion: activeMotion,
              transitionIn: idx === 0 ? "fade" : activeTransition,
              filter: activeFilter,
              layout: "full",
            };
            cursor += frames;
            return cut;
          })
        : [
            {
              startFrame: 0,
              endFrame: 90,
              slotIndex: 0,
              motion: activeMotion,
              transitionIn: "fade",
              filter: activeFilter,
              layout: "full",
            },
          ];

    return {
      schemaVersion: 1,
      minEngineVersion: 1,
      fps: FPS,
      width: 1080,
      height: 1920,
      id: "custom-studio",
      compositionId: "custom-studio",
      audioSrc: selectedTrack?.url || FALLBACK_AUDIO,
      baseDurationFrames: Math.max(90, cursor),
      backgroundColor: "#09090b",
      cuts,
    };
  }, [
    shots,
    motionMode,
    activeCombo,
    customMotion,
    customTransition,
    customFilter,
    selectedTrack,
  ]);

  const mediaUris = useMemo(
    () => (shots.length > 0 ? shots.map((s) => s.uri) : [null]),
    [shots],
  );
  const mediaTypes = useMemo(
    () =>
      shots.length > 0
        ? shots.map((s) => s.type)
        : (["image"] as ("image" | "video")[]),
    [shots],
  );

  const handleAddShots = async () => {
    try {
      setPicking(true);
      const picked = await pickMedia(15, "mixed");
      if (!picked.length) return;
      setShots((prev) => [
        ...prev,
        ...picked.map((m) => ({
          id: m.id,
          uri: m.uri,
          type: m.type,
          durationSec: activeCombo.shotSec,
        })),
      ]);
    } catch (err) {
      Alert.alert(
        "Picker error",
        err instanceof Error ? err.message : "Could not load selected media.",
      );
    } finally {
      setPicking(false);
    }
  };

  const applyComboToShots = (combo: MotionCombo) => {
    setSelectedComboId(combo.id);
    setShots((prev) =>
      prev.map((s) => ({ ...s, durationSec: combo.shotSec })),
    );
  };

  const runStudioExport = async () => {
    if (shots.length === 0) {
      Alert.alert("Add Clips First", "Select at least 1 photo or video clip.");
      return;
    }

    setIsExporting(true);
    setExportProgress(0);
    try {
      const exportResult = await exportTemplate({
        templateId: "custom-studio",
        title: "Studio Reel",
        spec,
        mediaUris: shots.map((s) => s.uri),
        mediaTypes: shots.map((s) => s.type),
        muteMusic: muteAudio || !selectedTrack,
        muteVideoAudio,
        musicVolume,
        videoAudioVolume,
        onProgress: setExportProgress,
        onJobCreated: setExportJobId,
      });
      void trackUsageEvent({
        templateId: "custom-studio",
        eventType: "export",
        resolution: "1080p",
        hadWatermark: willShowWatermark,
      });
      void refreshProfile();
      setExportedFile(exportResult);
    } catch (err) {
      if (
        err instanceof Error &&
        "code" in err &&
        err.code === "VIDEO_EXPORT_CANCELLED"
      ) {
        return;
      }
      Alert.alert(
        "Export failed",
        err instanceof Error ? err.message : "Could not export Studio reel.",
      );
    } finally {
      setIsExporting(false);
      setExportProgress(0);
      setExportJobId(null);
    }
  };

  const handleExportPress = async () => {
    if (!session) {
      setAuthModalOpen(true);
      return;
    }
    if (shots.length === 0) {
      Alert.alert("Add Clips First", "Tap '+ Add Clips' to add at least one photo or video.");
      return;
    }

    try {
      const gate = await checkExportAccessGate("custom-studio");
      if (!gate.allowed) {
        setUpgradeReason(
          gate.code === "PRO_TEMPLATE_REQUIRED"
            ? "PRO_TEMPLATE_REQUIRED"
            : "NO_CREDITS",
        );
        setUpgradeModalOpen(true);
        return;
      }
      if (gate.showWatermark) {
        setWillShowWatermark(true);
        setWmCreditsRemaining(gate.watermarkedCredits ?? 0);
        setWatermarkModalOpen(true);
        return;
      }
      setWillShowWatermark(false);
      await runStudioExport();
    } catch {
      await runStudioExport();
    }
  };

  const outroData = useMemo(
    () => ({
      transitionType: "fade" as const,
      logoAnim: "spring" as const,
      textAnim: "slideUp" as const,
      animSpeed: 25,
      contactText: outroContact,
      socialHandle: outroHandle,
      contactTextSize: 28,
      socialTextSize: 34,
      logoUri: null,
      bgUri: null,
      customBgColor: "#4f46e5",
      gradientIndex: 1,
      logoScaleMultiplier: 1,
      logoOffsetY: 0,
      bgDimOpacity: 0.7,
    }),
    [outroContact, outroHandle],
  );

  return (
    <SafeAreaView style={styles.safeRoot} edges={["top", "bottom"]}>
      {/* Dark Studio Top Bar */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)")
            }
            style={styles.backBtn}
          >
            <ArrowLeft size={16} color="#e4e4e7" />
          </Pressable>
          <View>
            <View style={styles.brandRow}>
              <Text style={styles.brandTitle}>Custom Studio</Text>
              <LinearGradient
                colors={["#8b5cf6", "#ec4899"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.proBadge}
              >
                <Crown size={9} color="#ffffff" />
                <Text style={styles.proBadgeText}>BETA</Text>
              </LinearGradient>
            </View>
            <Text style={styles.brandSub}>
              {shots.length} shots • {(spec.baseDurationFrames / FPS).toFixed(1)}s
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <UserAccountMenu compact />
          <Pressable
            accessibilityLabel={
              isExporting ? "Cancel 1080P export" : "Export Studio reel at 1080P"
            }
            onPress={
              isExporting
                ? () => exportJobId && void cancelExport(exportJobId)
                : handleExportPress
            }
            style={styles.exportHeaderBtnWrap}
          >
            <LinearGradient
              colors={isExporting ? ["#dc2626", "#991b1b"] : ["#f59e0b", "#ea580c"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.exportHeaderBtn}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Download size={13} color="#ffffff" />
              )}
              <Text style={styles.exportHeaderBtnText}>
                {isExporting ? `1080P • ${exportProgress}%` : "Export"}
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      </View>

      {/* Top Stage: 9:16 Live Preview */}
      <View style={styles.stageWrap}>
        <View style={styles.previewBox}>
          <TemplatePreview
            spec={spec}
            mediaUris={mediaUris}
            mediaTypes={mediaTypes}
            playing={playing}
            seekFrame={seekFrame}
            seekRequestId={seekRequestId}
            showSafeZones={showSafeZones}
            showOutroPreview={false}
            showWatermark={willShowWatermark}
            textValues={{}}
            outroStyle={outroStyle}
            outroData={outroData}
            audioVolume={musicVolume}
            muteMusic={muteAudio || !selectedTrack}
            onFrameChange={setCurrentFrame}
          />
          {shots.length === 0 && (
            <Pressable
              onPress={handleAddShots}
              style={styles.emptyStageOverlay}
            >
              <View style={styles.emptyStageIcon}>
                <Plus size={22} color="#ffffff" />
              </View>
              <Text style={styles.emptyStageText}>Tap to Add Clips</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.playerControls}>
          <Pressable
            onPress={() => setPlaying((p) => !p)}
            style={styles.playBtn}
          >
            {playing ? (
              <Pause size={14} color="#ffffff" fill="#ffffff" />
            ) : (
              <Play size={14} color="#ffffff" fill="#ffffff" />
            )}
          </Pressable>
          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={Math.max(1, spec.baseDurationFrames - 1)}
            value={currentFrame}
            onSlidingComplete={(val) => {
              setSeekFrame(Math.round(val));
              setSeekRequestId((id) => id + 1);
            }}
            minimumTrackTintColor="#a78bfa"
            maximumTrackTintColor="#3f3f46"
            thumbTintColor="#ffffff"
          />
          <Pressable
            onPress={() => setShowSafeZones((s) => !s)}
            style={styles.safeToggleBtn}
          >
            {showSafeZones ? (
              <Eye size={14} color="#a78bfa" />
            ) : (
              <EyeOff size={14} color="#71717a" />
            )}
          </Pressable>
        </View>
      </View>

      {/* Bottom Sheet Tool Selector */}
      <View style={styles.sheet}>
        <View style={styles.toolTabsRow}>
          {[
            { id: "shots" as const, label: "Clips", icon: Layers },
            { id: "motion" as const, label: "Combos", icon: Wand2 },
            { id: "music" as const, label: "Music", icon: Music },
            { id: "outro" as const, label: "Outro", icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = toolTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setToolTab(tab.id)}
                style={[styles.toolTab, active && styles.toolTabActive]}
              >
                <Icon size={13} color={active ? "#ffffff" : "#a1a1aa"} />
                <Text
                  style={[
                    styles.toolTabText,
                    active && styles.toolTabTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          style={styles.toolScroll}
          contentContainerStyle={styles.toolContent}
          showsVerticalScrollIndicator={false}
        >
          {toolTab === "shots" && (
            <View style={styles.shotsSection}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Timeline Clips</Text>
                <Pressable
                  onPress={handleAddShots}
                  disabled={picking}
                  style={styles.addShotsBtn}
                >
                  {picking ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Plus size={14} color="#ffffff" />
                  )}
                  <Text style={styles.addShotsText}>Add Clips</Text>
                </Pressable>
              </View>

              {shots.length === 0 ? (
                <Text style={styles.hintText}>
                  Add photos or video clips from your gallery to assemble your
                  custom 9:16 sequence.
                </Text>
              ) : (
                <View style={styles.shotsList}>
                  {shots.map((shot, idx) => (
                    <View key={`${shot.id}-${idx}`} style={styles.shotCard}>
                      {shot.type === "image" ? (
                        <Image
                          source={{ uri: shot.uri }}
                          style={styles.shotThumb}
                        />
                      ) : (
                        <View style={styles.shotVideoThumb}>
                          <Film size={16} color="#a78bfa" />
                        </View>
                      )}
                      <View style={styles.shotInfo}>
                        <Text style={styles.shotTitle}>Clip {idx + 1}</Text>
                        <Text style={styles.shotSub}>
                          {shot.type.toUpperCase()} • {shot.durationSec.toFixed(1)}s
                        </Text>
                      </View>
                      <View style={styles.durationBtns}>
                        <Pressable
                          onPress={() =>
                            setShots((prev) =>
                              prev.map((s, i) =>
                                i === idx
                                  ? {
                                      ...s,
                                      durationSec: Math.max(0.8, s.durationSec - 0.3),
                                    }
                                  : s,
                              ),
                            )
                          }
                          style={styles.durBtn}
                        >
                          <Text style={styles.durBtnText}>-</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            setShots((prev) =>
                              prev.map((s, i) =>
                                i === idx
                                  ? {
                                      ...s,
                                      durationSec: Math.min(6, s.durationSec + 0.3),
                                    }
                                  : s,
                              ),
                            )
                          }
                          style={styles.durBtn}
                        >
                          <Text style={styles.durBtnText}>+</Text>
                        </Pressable>
                      </View>
                      <Pressable
                        onPress={() =>
                          setShots((prev) => prev.filter((_, i) => i !== idx))
                        }
                        style={styles.removeShotBtn}
                      >
                        <Trash2 size={14} color="#ef4444" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {toolTab === "motion" && (
            <View style={styles.motionSection}>
              <View style={styles.modeSwitch}>
                <Pressable
                  onPress={() => setMotionMode("combo")}
                  style={[
                    styles.modeBtn,
                    motionMode === "combo" && styles.modeBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeBtnText,
                      motionMode === "combo" && styles.modeBtnTextActive,
                    ]}
                  >
                    1-Click Combos
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setMotionMode("custom")}
                  style={[
                    styles.modeBtn,
                    motionMode === "custom" && styles.modeBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeBtnText,
                      motionMode === "custom" && styles.modeBtnTextActive,
                    ]}
                  >
                    Custom FX
                  </Text>
                </Pressable>
              </View>

              {motionMode === "combo" ? (
                <View style={styles.combosGrid}>
                  {COMBOS.map((combo) => {
                    const active = selectedComboId === combo.id;
                    return (
                      <Pressable
                        key={combo.id}
                        onPress={() => applyComboToShots(combo)}
                        style={[
                          styles.comboCard,
                          active && styles.comboCardActive,
                        ]}
                      >
                        <Text style={styles.comboName}>{combo.name}</Text>
                        <Text style={styles.comboDesc}>{combo.desc}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.customFxWrap}>
                  <Text style={styles.fxLabel}>Camera Motion</Text>
                  <View style={styles.fxPills}>
                    {MOTION_OPTIONS.map((m) => (
                      <Pressable
                        key={m.id}
                        onPress={() => setCustomMotion(m.id)}
                        style={[
                          styles.fxPill,
                          customMotion === m.id && styles.fxPillActive,
                        ]}
                      >
                        <Text style={styles.fxPillText}>{m.label}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.fxLabel}>Cut Transition</Text>
                  <View style={styles.fxPills}>
                    {TRANSITION_OPTIONS.map((t) => (
                      <Pressable
                        key={t.id}
                        onPress={() => setCustomTransition(t.id)}
                        style={[
                          styles.fxPill,
                          customTransition === t.id && styles.fxPillActive,
                        ]}
                      >
                        <Text style={styles.fxPillText}>{t.label}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.fxLabel}>Color Filter</Text>
                  <View style={styles.fxPills}>
                    {FILTER_OPTIONS.map((f) => (
                      <Pressable
                        key={f.id}
                        onPress={() => setCustomFilter(f.id)}
                        style={[
                          styles.fxPill,
                          customFilter === f.id && styles.fxPillActive,
                        ]}
                      >
                        <Text style={styles.fxPillText}>{f.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}

          {toolTab === "music" && (
            <View style={styles.musicSection}>
              <View style={styles.musicSearchRow}>
                <Search size={14} color="#a1a1aa" />
                <TextInput
                  value={musicQuery}
                  onChangeText={(q) => {
                    setMusicQuery(q);
                    void fetchMusic(q);
                  }}
                  placeholder="Search soundtrack mood or artist..."
                  placeholderTextColor="#71717a"
                  style={styles.musicInput}
                />
                <Pressable
                  onPress={() => setMuteAudio((m) => !m)}
                  style={[
                    styles.mutePill,
                    muteAudio && styles.mutePillActive,
                  ]}
                >
                  <VolumeX size={12} color="#ffffff" />
                  <Text style={styles.mutePillText}>
                    {muteAudio ? "Muted" : "Audio On"}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.audioMixPanel}>
                <View style={styles.audioMixControl}>
                  <View style={styles.audioMixHeading}>
                    <Text style={styles.audioMixLabel}>Video clip audio</Text>
                    <Pressable
                      onPress={() => setMuteVideoAudio((muted) => !muted)}
                      style={[
                        styles.mutePill,
                        muteVideoAudio && styles.mutePillActive,
                      ]}
                    >
                      {muteVideoAudio ? (
                        <VolumeX size={12} color="#ffffff" />
                      ) : (
                        <Volume2 size={12} color="#ffffff" />
                      )}
                      <Text style={styles.mutePillText}>
                        {muteVideoAudio ? "Muted" : "Audio On"}
                      </Text>
                    </Pressable>
                  </View>
                  <Slider
                    minimumValue={0}
                    maximumValue={1}
                    value={videoAudioVolume}
                    onValueChange={setVideoAudioVolume}
                    disabled={muteVideoAudio}
                    minimumTrackTintColor="#a78bfa"
                    maximumTrackTintColor="#3f3f46"
                    thumbTintColor="#ffffff"
                  />
                </View>
                <View style={styles.audioMixControl}>
                  <View style={styles.audioMixHeading}>
                    <Text style={styles.audioMixLabel}>Template music</Text>
                    <Text style={styles.audioMixValue}>
                      {Math.round(musicVolume * 100)}%
                    </Text>
                  </View>
                  <Slider
                    minimumValue={0}
                    maximumValue={1}
                    value={musicVolume}
                    onValueChange={setMusicVolume}
                    disabled={muteAudio || !selectedTrack}
                    minimumTrackTintColor="#a78bfa"
                    maximumTrackTintColor="#3f3f46"
                    thumbTintColor="#ffffff"
                  />
                </View>
              </View>

              {loadingMusic ? (
                <ActivityIndicator
                  size="small"
                  color="#a78bfa"
                  style={{ marginTop: 16 }}
                />
              ) : (
                <View style={styles.tracksList}>
                  {musicTracks.map((track) => {
                    const active = selectedTrack?.id === track.id && !muteAudio;
                    return (
                      <Pressable
                        key={track.id}
                        onPress={() => {
                          setMuteAudio(false);
                          setSelectedTrack(track);
                        }}
                        style={[
                          styles.trackCard,
                          active && styles.trackCardActive,
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.trackTitle} numberOfLines={1}>
                            {track.title}
                          </Text>
                          <Text style={styles.trackMeta} numberOfLines={1}>
                            {track.artist} • {track.tag} • {track.duration}
                          </Text>
                        </View>
                        {active && <Check size={16} color="#a78bfa" />}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {toolTab === "outro" && (
            <View style={styles.outroSection}>
              <Text style={styles.fxLabel}>Outro Card Style</Text>
              <View style={styles.fxPills}>
                {(
                  [
                    { id: "none", label: "None" },
                    { id: "classic", label: "Classic Dark" },
                    { id: "vibrant-gradient", label: "Vibrant Gradient" },
                    { id: "glass", label: "Glass" },
                    { id: "minimalist-light", label: "Minimal Light" },
                  ] as const
                ).map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => setOutroStyle(item.id)}
                    style={[
                      styles.fxPill,
                      outroStyle === item.id && styles.fxPillActive,
                    ]}
                  >
                    <Text style={styles.fxPillText}>{item.label}</Text>
                  </Pressable>
                ))}
              </View>

              {outroStyle !== "none" && (
                <View style={{ gap: 10, marginTop: 6 }}>
                  <TextInput
                    value={outroHandle}
                    onChangeText={setOutroHandle}
                    placeholder="@yourbrand"
                    placeholderTextColor="#71717a"
                    style={styles.studioInput}
                  />
                  <TextInput
                    value={outroContact}
                    onChangeText={setOutroContact}
                    placeholder="Tagline or website"
                    placeholderTextColor="#71717a"
                    style={styles.studioInput}
                  />
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </View>

      {/* Export Success Modal */}
      <ExportProgressModal
        visible={isExporting}
        progress={exportProgress}
        resolution="1080P"
        dimensions="1080 × 1920"
        onCancel={() => {
          if (exportJobId) void cancelExport(exportJobId);
        }}
        cancelDisabled={!exportJobId}
      />

      <Modal
        visible={exportedFile !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setExportedFile(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.successCard}>
            <CheckCircle2 size={32} color="#10b981" />
            <Text style={styles.successTitle}>Video Downloaded!</Text>
            <Text style={styles.successSub}>
              Saved {exportedFile?.width}×{exportedFile?.height} MP4 (
              {exportedFile?.fileName}) using{" "}
              {exportedFile?.codec === "hevc"
                ? "H.265 / HEVC"
                : "H.264 / AVC"} at {exportedFile?.fps} FPS and{" "}
              {Math.round((exportedFile?.bitrate ?? 0) / 1000)} kbps to your
              gallery.
            </Text>
            <Pressable
              onPress={() => setExportedFile(null)}
              style={styles.successBtn}
            >
              <Text style={styles.successBtnText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <AuthGateModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        templateTitle="Custom Studio Reel"
      />

      <WatermarkNoticeModal
        isOpen={watermarkModalOpen}
        onContinueWithWatermark={() => {
          setWatermarkModalOpen(false);
          void runStudioExport();
        }}
        onUpgrade={() => {
          setWatermarkModalOpen(false);
          setUpgradeReason("TOPUP");
          setUpgradeModalOpen(true);
        }}
        planTier="basic"
        watermarkedCredits={wmCreditsRemaining}
      />

      <UpgradeProModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        reason={upgradeReason}
        onSuccess={() => void refreshProfile()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: "#09090b",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#27272a",
    backgroundColor: "#09090b",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: "#18181b",
    borderWidth: 1,
    borderColor: "#27272a",
    alignItems: "center",
    justifyContent: "center",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: "#ffffff",
  },
  proBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  proBadgeText: {
    fontSize: 9,
    fontWeight: "900",
    color: "#ffffff",
  },
  brandSub: {
    fontSize: 11,
    color: "#a1a1aa",
    marginTop: 1,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  exportHeaderBtnWrap: {
    borderRadius: 999,
    overflow: "hidden",
  },
  exportHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  exportHeaderBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#ffffff",
  },
  stageWrap: {
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#09090b",
  },
  previewBox: {
    width: 170,
    aspectRatio: 9 / 16,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#18181b",
    borderWidth: 1,
    borderColor: "#27272a",
    position: "relative",
  },
  emptyStageOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(9, 9, 11, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  emptyStageIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#7c3aed",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyStageText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ffffff",
  },
  playerControls: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  playBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#27272a",
    alignItems: "center",
    justifyContent: "center",
  },
  slider: {
    flex: 1,
    height: 28,
  },
  safeToggleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#18181b",
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    flex: 1,
    backgroundColor: "#18181b",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: "#27272a",
    overflow: "hidden",
  },
  toolTabsRow: {
    flexDirection: "row",
    padding: 8,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#27272a",
  },
  toolTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#09090b",
  },
  toolTabActive: {
    backgroundColor: "#6d28d9",
  },
  toolTabText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#a1a1aa",
  },
  toolTabTextActive: {
    color: "#ffffff",
  },
  toolScroll: {
    flex: 1,
  },
  toolContent: {
    padding: 16,
    paddingBottom: 28,
  },
  shotsSection: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#ffffff",
  },
  addShotsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#7c3aed",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  addShotsText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ffffff",
  },
  hintText: {
    fontSize: 12.5,
    color: "#a1a1aa",
    lineHeight: 18,
  },
  shotsList: {
    gap: 8,
  },
  shotCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#09090b",
    borderWidth: 1,
    borderColor: "#27272a",
    borderRadius: 14,
    padding: 8,
  },
  shotThumb: {
    width: 44,
    height: 58,
    borderRadius: 8,
  },
  shotVideoThumb: {
    width: 44,
    height: 58,
    borderRadius: 8,
    backgroundColor: "#27272a",
    alignItems: "center",
    justifyContent: "center",
  },
  shotInfo: {
    flex: 1,
  },
  shotTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#ffffff",
  },
  shotSub: {
    fontSize: 11,
    color: "#a1a1aa",
    marginTop: 2,
  },
  durationBtns: {
    flexDirection: "row",
    gap: 4,
  },
  durBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "#27272a",
    alignItems: "center",
    justifyContent: "center",
  },
  durBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#ffffff",
  },
  removeShotBtn: {
    padding: 6,
  },
  motionSection: {
    gap: 14,
  },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: "#09090b",
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: "#27272a",
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: "center",
  },
  modeBtnActive: {
    backgroundColor: "#27272a",
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#a1a1aa",
  },
  modeBtnTextActive: {
    color: "#ffffff",
  },
  combosGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  comboCard: {
    width: "48.5%",
    backgroundColor: "#09090b",
    borderWidth: 1,
    borderColor: "#27272a",
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  comboCardActive: {
    borderColor: "#8b5cf6",
    backgroundColor: "#2e1065",
  },
  comboName: {
    fontSize: 13,
    fontWeight: "800",
    color: "#ffffff",
  },
  comboDesc: {
    fontSize: 11,
    color: "#a1a1aa",
  },
  customFxWrap: {
    gap: 10,
  },
  fxLabel: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#cbd5e1",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  fxPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  fxPill: {
    backgroundColor: "#09090b",
    borderWidth: 1,
    borderColor: "#27272a",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  fxPillActive: {
    backgroundColor: "#6d28d9",
    borderColor: "#8b5cf6",
  },
  fxPillText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#ffffff",
  },
  musicSection: {
    gap: 12,
  },
  audioMixPanel: {
    gap: 10,
    padding: 11,
    borderRadius: 12,
    backgroundColor: "#18181b",
    borderWidth: 1,
    borderColor: "#27272a",
  },
  audioMixControl: {
    gap: 2,
  },
  audioMixHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  audioMixLabel: {
    color: "#e4e4e7",
    fontSize: 11,
    fontWeight: "700",
  },
  audioMixValue: {
    color: "#a1a1aa",
    fontSize: 10,
    fontWeight: "700",
  },
  musicSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#09090b",
    borderWidth: 1,
    borderColor: "#27272a",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  musicInput: {
    flex: 1,
    fontSize: 13,
    color: "#ffffff",
    paddingVertical: 0,
  },
  mutePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#27272a",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  mutePillActive: {
    backgroundColor: "#dc2626",
  },
  mutePillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#ffffff",
  },
  tracksList: {
    gap: 8,
  },
  trackCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: "#09090b",
    borderWidth: 1,
    borderColor: "#27272a",
    borderRadius: 12,
    padding: 11,
  },
  trackCardActive: {
    borderColor: "#8b5cf6",
    backgroundColor: "#1e1b4b",
  },
  trackTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#ffffff",
  },
  trackMeta: {
    fontSize: 11,
    color: "#a1a1aa",
    marginTop: 2,
  },
  outroSection: {
    gap: 12,
  },
  studioInput: {
    backgroundColor: "#09090b",
    borderWidth: 1,
    borderColor: "#27272a",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#ffffff",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  successCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 22,
    alignItems: "center",
    gap: 10,
  },
  successTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: "#09090b",
  },
  successSub: {
    fontSize: 12.5,
    color: "#52525b",
    textAlign: "center",
  },
  successBtn: {
    width: "100%",
    backgroundColor: "#059669",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 4,
  },
  successBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#ffffff",
  },
});
