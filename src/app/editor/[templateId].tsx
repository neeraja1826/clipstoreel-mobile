import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Slider from "@react-native-community/slider";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Crop,
  Crown,
  Download,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  HelpCircle,
  Image as ImageIcon,
  Maximize2,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react-native";

import TemplatePreview, {
  OUTRO_DURATION_FRAMES,
  type OutroStyle,
} from "../../components/editor/TemplatePreview";
import ExportProgressModal from "../../components/ExportProgressModal";
import TemplateAudioPanel from "../../components/editor/TemplateAudioPanel";
import FeatureVideoSection from "../../components/editor/FeatureVideoSection";
import { UserAccountMenu } from "../../components/UserAccountMenu";
import { AuthGateModal } from "../../components/AuthGateModal";
import { WatermarkNoticeModal } from "../../components/WatermarkNoticeModal";
import { TrendingExportModal } from "../../components/TrendingExportModal";
import { UpgradeProModal, type UpgradeReason } from "../../components/UpgradeProModal";
import { SaveDraftModal } from "../../components/SaveDraftModal";
import {
  EDITOR_TOUR_SEEN_KEY,
  EditorOnboardingTour,
} from "../../components/EditorOnboardingTour";
import {
  checkExportAccessGate,
  type ExportCheckResult,
} from "../../services/billing";
import {
  clearSavedBrandOutro,
  loadSavedBrandOutro,
  saveBrandOutroPreset,
  type SavedBrandOutroPreset,
} from "../../services/brandOutroStorage";
import {
  fetchWatermarkStatus,
  trackUsageEvent,
} from "../../services/growth";
import { getTemplateById } from "../../services/templates";
import {
  resolveMediaUri,
  isVideoMedia,
} from "../../services/media";
import type { SelectedMedia, VideoTrimRange } from "../../types/media";
import {
  buildEditorSlots,
  moveSlotMedia,
  resolveEditorMediaTypes,
  resolveEditorMediaTrimRanges,
  resolveEditorMediaUris,
  type EditorSlot,
} from "../../features/editor/slotMapper";
import {
  assignMedia,
  removeSlotMedia,
} from "../../features/editor/mediaAssignment";
import { pickMedia } from "../../services/mediaPicker";
import { useFocusedAutoRefresh } from "../../hooks/useFocusedAutoRefresh";
import {
  cancelExport,
  exportTemplate,
  type ExportAudioSettings,
  type ExportResult,
} from "../../services/export";
import MediaCropModal from "../../components/editor/MediaCropModal";
import VideoMediaLayer from "../../components/editor/VideoMediaLayer";
import { useAuth } from "../../context/AuthContext";
import { APP_THEME } from "../../constants/appTheme";
import {
  EXPORT_CONTRACT,
  EXPORT_QUALITY_LEVELS,
} from "../../constants/exportProfiles";
import {
  deleteDraft,
  extractDraftErrorCode,
  getDraft,
  saveDraft,
  type DraftLimitItem,
} from "../../services/drafts";
import type {
  AnyTemplateSpec,
  TemplateItem,
} from "../../types/template";
import { getTemplateMediaSlotIndices } from "../../engine/templateSpecV2";

type OutroTransitionType =
  | "cut"
  | "fade"
  | "slice"
  | "circle"
  | "slide";

type OutroLogoAnim = "spring" | "drop" | "spin" | "fade";

type OutroTextAnim = "slideUp" | "scale" | "fade";

function formatTrimTime(milliseconds: number): string {
  const totalSeconds = Math.max(0, milliseconds) / 1_000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = (totalSeconds % 60).toFixed(1).padStart(4, "0");
  return `${minutes}:${seconds}`;
}

type OutroData = {
  transitionType: OutroTransitionType;
  logoAnim: OutroLogoAnim;
  textAnim: OutroTextAnim;
  animSpeed: number;
  contactText: string;
  socialHandle: string;
  contactTextSize: number;
  socialTextSize: number;
  logoUri: string | null;
  bgUri: string | null;
  customBgColor: string;
  gradientIndex: number;
  logoScaleMultiplier: number;
  logoOffsetY: number;
  bgDimOpacity: number;
};

const PRESET_GRADIENTS = [
  ["#FF9A9E", "#FECFEF"],
  ["#a18cd1", "#fbc2eb"],
  ["#84fab0", "#8fd3f4"],
  ["#ff0844", "#ffb199"],
  ["#13547a", "#80d0c7"],
];

const OUTRO_STYLES: ReadonlyArray<{ id: OutroStyle; label: string }> = [
  { id: "none", label: "\u{1F6AB} None" },
  { id: "classic", label: "Classic Dark" },
  { id: "elegant-dark", label: "Elegant Gold" },
  { id: "aesthetic-pastel", label: "Warm Pastel" },
  { id: "modern-corporate", label: "Corporate Grid" },
  { id: "vibrant-gradient", label: "Neon Glow" },
  { id: "glass", label: "Frosted Glass" },
  { id: "minimalist-light", label: "Editorial Light" },
  { id: "split", label: "Split Screen" },
  { id: "bold", label: "Bold Solid" },
  { id: "minimal", label: "Basic Clean" },
  { id: "custom-color", label: "\u{1F3A8} Custom Color" },
  { id: "gradient-preset", label: "\u{1F308} Gradients" },
];

type ResolutionOption = {
  id: (typeof EXPORT_QUALITY_LEVELS)[number]["profile"];
  label: string;
  desc: string;
  width: number;
  height: number;
};

const RESOLUTION_OPTIONS: ResolutionOption[] = EXPORT_QUALITY_LEVELS.map(
  (level) => ({
    id: level.profile,
    label: level.label,
    desc: level.description,
    ...EXPORT_CONTRACT.resolutions[level.profile],
  }),
);
const DEFAULT_RESOLUTION_ID: ResolutionOption["id"] =
  EXPORT_QUALITY_LEVELS.find((level) => level.quality === "medium")?.profile ??
  RESOLUTION_OPTIONS[0].id;

function formatFrameTime(frame: number, fps: number) {
  const totalSeconds = Math.floor(frame / Math.max(1, fps));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function TemplateEditorScreen() {
  const { session, user, profile, loading: authLoading, refreshProfile } = useAuth();
  const { templateId, draft, draftId, audio } = useLocalSearchParams<{
    templateId: string;
    draft?: string;
    draftId?: string;
    audio?: string;
  }>();
  const resolvedDraftId = draftId ?? draft;

  const [template, setTemplate] = useState<TemplateItem | null>(null);
  const [spec, setSpec] = useState<AnyTemplateSpec | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [activeTab, setActiveTab] = useState<"media" | "audio" | "branding">(
    "media",
  );
  const [featureVideoUri, setFeatureVideoUri] = useState<string | null>(null);
  const [customAudioUri, setCustomAudioUri] = useState<string | null>(
    audio ?? null,
  );
  const [customAudioTitle, setCustomAudioTitle] = useState<string | null>(
    audio ? audio.split("/").pop() || "Custom Audio" : null,
  );
  const [audioVolume, setAudioVolume] = useState(1);
  const [muteMusic, setMuteMusic] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [seekFrame, setSeekFrame] = useState(0);
  const [seekRequestId, setSeekRequestId] = useState(0);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [showOutroPreview, setShowOutroPreview] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportJobId, setExportJobId] = useState<string | null>(null);
  const [outroStyle, setOutroStyle] = useState<OutroStyle>("none");
  const [outroData, setOutroData] = useState<OutroData>({
    transitionType: "circle",
    logoAnim: "spring",
    textAnim: "slideUp",
    animSpeed: 25,
    contactText: "123 Business Road, Suite 100\nHyderabad, TG 500034",
    socialHandle: "@yourbrand",
    contactTextSize: 30,
    socialTextSize: 35,
    logoUri: null as string | null,
    bgUri: null as string | null,
    customBgColor: "#4f46e5",
    gradientIndex: 0,
    logoScaleMultiplier: 1,
    logoOffsetY: 0,
    bgDimOpacity: 0.7,
  });
  const [editorSlots, setEditorSlots] = useState<EditorSlot[]>([]);
  const [pickingSlot, setPickingSlot] = useState<number | null>(null);
  const [repeatUserMedia, setRepeatUserMedia] = useState(false);
  const [hasUnappliedChanges, setHasUnappliedChanges] = useState(false);
  const [showEmptySlotPrompt, setShowEmptySlotPrompt] = useState(false);
  const [cropSlotIndex, setCropSlotIndex] = useState<number | null>(null);
  const [cropQueue, setCropQueue] = useState<
    Array<{
      slotIndex: number;
      isLandscapeAutoPrompt: boolean;
    }>
  >([]);
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(
    null,
  );
  const [movingSlotIndex, setMovingSlotIndex] = useState<number | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [committedMediaUris, setCommittedMediaUris] = useState<
    (string | null)[]
  >([]);
  const [committedMediaTypes, setCommittedMediaTypes] = useState<
    ("image" | "video")[]
  >([]);
  const [committedMediaTrimRanges, setCommittedMediaTrimRanges] = useState<
    (VideoTrimRange | null)[]
  >([]);
  const [textValues, setTextValues] = useState<Record<string, string>>({});
  const draftRestoredRef = useRef(false);

  // Website-parity UI & Modal States
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<UpgradeReason>("PRO_TEMPLATE_REQUIRED");
  const [watermarkModalOpen, setWatermarkModalOpen] = useState(false);
  const [trendingModalOpen, setTrendingModalOpen] = useState(false);
  const [willShowWatermark, setWillShowWatermark] = useState(false);
  const [wmCreditsRemaining, setWmCreditsRemaining] = useState(0);
  const [showTourModal, setShowTourModal] = useState(false);
  const [showFullscreenPreview, setShowFullscreenPreview] = useState(false);
  const [showGpuNoticeModal, setShowGpuNoticeModal] = useState(false);
  const [selectedVideoCount, setSelectedVideoCount] = useState(0);
  const [showResolutionModal, setShowResolutionModal] = useState(false);
  const [selectedResolution, setSelectedResolution] = useState<ResolutionOption["id"]>(DEFAULT_RESOLUTION_ID);
  const [resolutionPickerForExport, setResolutionPickerForExport] =
    useState(false);
  const [exportedFileModal, setExportedFileModal] =
    useState<ExportResult | null>(null);
  const selectedResolutionOption =
    RESOLUTION_OPTIONS.find((option) => option.id === selectedResolution) ??
    RESOLUTION_OPTIONS[0];

  // Save Draft Modal State
  const [saveDraftModalOpen, setSaveDraftModalOpen] = useState(false);
  const [saveDraftProgress, setSaveDraftProgress] = useState<string | null>(null);
  const [saveDraftError, setSaveDraftError] = useState<string | null>(null);
  const [saveDraftNotice, setSaveDraftNotice] = useState<string | null>(null);
  const [draftLimitState, setDraftLimitState] = useState<{
    maxSlots: number;
    drafts: DraftLimitItem[];
  } | null>(null);

  // Saved Brand Outro (Pro Profile)
  const [savedBrandPreset, setSavedBrandPreset] = useState<SavedBrandOutroPreset | null>(null);
  const [brandSaveNotice, setBrandSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    if (cropSlotIndex !== null || cropQueue.length === 0) return;
    const next = cropQueue[0];
    setCropSlotIndex(next.slotIndex);
  }, [cropQueue, cropSlotIndex]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(EDITOR_TOUR_SEEN_KEY)
      .then((seen) => {
        if (active && !seen) setShowTourModal(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setWillShowWatermark(false);
      return;
    }
    fetchWatermarkStatus()
      .then((res) => {
        setWillShowWatermark(Boolean(res.showWatermark));
        setWmCreditsRemaining(res.watermarkedCredits ?? 0);
      })
      .catch(() => {});
  }, [session, profile]);

  useEffect(() => {
    if (!user?.id) {
      setSavedBrandPreset(null);
      return;
    }
    loadSavedBrandOutro(user.id)
      .then(setSavedBrandPreset)
      .catch(() => setSavedBrandPreset(null));
  }, [user?.id]);

  useEffect(() => {
    let mounted = true;

    async function loadTemplate() {
      if (!templateId) {
        setError("Template ID is missing.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await getTemplateById(templateId);

        if (!mounted) return;

        setTemplate(response.template);
        // Show the template's own media immediately so the preview is never
        // blank; picking clips and pressing Preview replaces it.
        setCommittedMediaUris(
          resolveEditorMediaUris([], response.template.defaultMedia, false),
        );
        setCommittedMediaTypes(
          resolveEditorMediaTypes([], response.template.defaultMedia, false),
        );
        setCommittedMediaTrimRanges(
          resolveEditorMediaTrimRanges([], response.template.defaultMedia, false),
        );
        setSpec(
          audio
            ? {
                ...response.spec,
                audioSrc: audio,
              }
            : response.spec,
        );

        if (resolvedDraftId) {
          const restored = await getDraft(resolvedDraftId);
          const state = restored.draft.state_json as
            | {
                slots?: Array<{
                  index?: number;
                  slotIndex?: number;
                  isUserUploaded?: boolean;
                  storagePath?: string | null;
                  mediaKind?: "image" | "video" | null;
                  mediaType?: "image" | "video" | null;
                  duration?: number | null;
                  trimStartMs?: number;
                  trimEndMs?: number | null;
                }>;
                repeatUserMedia?: boolean;
                textValues?: Record<string, string>;
                outro?: {
                  style?: OutroStyle;
                  data?: OutroData;
                };
              }
            | undefined;
          const storagePaths = Array.isArray(restored.draft.storage_paths)
            ? restored.draft.storage_paths.filter(
                (path): path is string => typeof path === "string",
              )
            : [];
          const restoredSlots = buildEditorSlots(
            getTemplateMediaSlotIndices(response.spec).map((slotIndex) => ({
              slotIndex,
            })),
            response.template.maxSlots,
          );

          const mediaSlots =
            state?.slots?.filter(
              (slot) =>
                slot.isUserUploaded ||
                slot.storagePath ||
                slot.mediaType,
            ) ?? [];
          const restoredMedia = mediaSlots.map((slot) => {
            const slotIndex = slot.index ?? slot.slotIndex ?? 0;
            const path =
              slot.storagePath &&
              storagePaths.includes(slot.storagePath)
                ? slot.storagePath
                : null;
            return {
              slotIndex,
              media: {
                id: path ?? `${slotIndex}`,
                uri: path ? restored.signedUrls[path] ?? "" : "",
                type:
                  slot.mediaKind ??
                  slot.mediaType ??
                  "image",
                storagePath: path,
                slotIndex,
                fileName: null,
                fileSize: null,
                width: 0,
                height: 0,
                duration:
                  typeof slot.duration === "number" ? slot.duration : null,
                trimStartMs: slot.trimStartMs ?? 0,
                trimEndMs: slot.trimEndMs ??
                  (typeof slot.duration === "number" ? slot.duration : null),
              },
            };
          });

          draftRestoredRef.current = true;
          setEditorSlots(
            restoredSlots.map((slot) =>
              restoredMedia.find((item) => item.slotIndex === slot.slotIndex) ??
              slot,
            ),
          );
          setRepeatUserMedia(Boolean(state?.repeatUserMedia));
          if (state?.textValues) setTextValues(state.textValues);
          if (state?.outro?.style) setOutroStyle(state.outro.style);
          if (state?.outro?.data) setOutroData(state.outro.data);
        }
      } catch (err) {
        if (!mounted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load this template.",
        );
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadTemplate();

    return () => {
      mounted = false;
    };
  }, [audio, draft, templateId]);

  const refreshTemplateData = useCallback(async () => {
    if (
      !templateId ||
      !template ||
      !spec ||
      resolvedDraftId ||
      draftRestoredRef.current ||
      hasUnappliedChanges ||
      isExporting ||
      isSavingDraft ||
      pickingSlot !== null ||
      editorSlots.some((slot) => slot.media) ||
      spec.textControls?.fields.some(
        (field) => textValues[field.key] !== field.defaultValue,
      )
    ) {
      return;
    }

    const response = await getTemplateById(templateId);
    const nextSpec = audio
      ? { ...response.spec, audioSrc: audio }
      : response.spec;
    if (
      response.template.updatedAt === template.updatedAt &&
      JSON.stringify(nextSpec) === JSON.stringify(spec)
    ) {
      return;
    }

    setTemplate(response.template);
    setSpec(nextSpec);
  }, [
    audio,
    editorSlots,
    hasUnappliedChanges,
    isExporting,
    isSavingDraft,
    pickingSlot,
    resolvedDraftId,
    spec,
    template,
    templateId,
    textValues,
  ]);

  useFocusedAutoRefresh(refreshTemplateData);

  async function handlePickFeatureVideo() {
    try {
      const picked = await pickMedia(1, "videos");
      if (picked[0]?.uri) {
        setFeatureVideoUri(picked[0].uri);
      }
    } catch (pickError) {
      Alert.alert(
        "Video Selection Failed",
        pickError instanceof Error ? pickError.message : "Could not select video.",
      );
    }
  }

  useEffect(() => {
    if (!template || !spec) return;

    if (!draftRestoredRef.current) {
      setEditorSlots(
        buildEditorSlots(
          getTemplateMediaSlotIndices(spec).map((slotIndex) => ({ slotIndex })),
          template.maxSlots,
        )
      );
    }
    setCommittedMediaUris(
      template.defaultMedia.map(resolveMediaUri),
    );
    setCommittedMediaTypes(
      template.defaultMedia.map((item) =>
        isVideoMedia(item) ? "video" : "image",
      ),
    );
    setCommittedMediaTrimRanges(
      template.defaultMedia.map(() => null),
    );
  }, [template, spec]);

  useEffect(() => {
    if (!spec?.textControls?.fields) {
      setTextValues({});
      return;
    }

    const initialValues = Object.fromEntries(
      spec.textControls.fields.map((field) => [
        field.key,
        field.defaultValue,
      ])
    );

    setTextValues(initialValues);
  }, [spec]);

  function requireAuth(): boolean {
    if (authLoading) return false;
    if (session) return true;
    setAuthModalOpen(true);
    return false;
  }

  function warnAboutSelectedVideos(selected: SelectedMedia[]) {
    const videoCount = selected.filter((media) => media.type === "video").length;
    if (videoCount > 0) {
      setSelectedVideoCount(videoCount);
    }
  }

  async function handlePickMedia(slotIndex: number) {
    if (!template || !requireAuth()) return;

    try {
      setPickingSlot(slotIndex);

      const selected: SelectedMedia[] = await pickMedia(
        Math.max(1, template.maxSlots - slotIndex),
        "mixed",
      );

      if (selected.length === 0) return;

      setEditorSlots((currentSlots) => {
        let next = currentSlots;
        selected.forEach((media, offset) => {
          const targetIndex = slotIndex + offset;
          if (targetIndex >= template.maxSlots) return;
          next = assignMedia(next, targetIndex, media);
        });
        return next;
      });
      const cropItems = selected
        .map((media, offset) => ({
          slotIndex: slotIndex + offset,
          isLandscapeAutoPrompt: Boolean(media.needsCropPrompt),
        }))
        .filter((item) => item.slotIndex < template.maxSlots)
        .filter((item) => selected[item.slotIndex - slotIndex]?.needsCropPrompt);
      setCropQueue((current) => [...current, ...cropItems]);
      setHasUnappliedChanges(true);
      setShowEmptySlotPrompt(false);
    } catch (error) {
      Alert.alert(
        "Media selection failed",
        error instanceof Error
          ? error.message
          : "Unable to select media."
      );
    } finally {
      setPickingSlot(null);
    }
  }

  async function handleBulkPickMedia() {
    if (!template || !requireAuth()) return;

    try {
      setPickingSlot(0);
      const selected = await pickMedia(template.maxSlots, "mixed");
      if (selected.length === 0) return;

      let nextSlots = editorSlots;
      const assignedSlotIndices: number[] = [];
      let selectedIndex = 0;

      for (
        let index = 0;
        index < nextSlots.length && selectedIndex < selected.length;
        index += 1
      ) {
        if (nextSlots[index].media) continue;
        const slotIndex = nextSlots[index].slotIndex;
        nextSlots = assignMedia(nextSlots, slotIndex, selected[selectedIndex]);
        assignedSlotIndices[selectedIndex] = slotIndex;
        selectedIndex += 1;
      }

      for (
        let index = 0;
        index < nextSlots.length && selectedIndex < selected.length;
        index += 1
      ) {
        const slotIndex = nextSlots[index].slotIndex;
        nextSlots = assignMedia(nextSlots, slotIndex, selected[selectedIndex]);
        assignedSlotIndices[selectedIndex] = slotIndex;
        selectedIndex += 1;
      }

      setEditorSlots(nextSlots);
      const cropItems = selected.flatMap((media, mediaIndex) => {
        const slotIndex = assignedSlotIndices[mediaIndex];
        if (media.type !== "image" || !media.needsCropPrompt || slotIndex === undefined) {
          return [];
        }
        return [{
          slotIndex,
          isLandscapeAutoPrompt: Boolean(media.needsCropPrompt),
        }];
      });
      setCropQueue((current) => [...current, ...cropItems]);
      setHasUnappliedChanges(true);
      setShowEmptySlotPrompt(false);
    } catch (error) {
      Alert.alert(
        "Media selection failed",
        error instanceof Error
          ? error.message
          : "Unable to select media.",
      );
    } finally {
      setPickingSlot(null);
    }
  }

  const pickOutroImage = async (type: "logo" | "background") => {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Please allow photo library access to select an image."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.9,
    });

    if (result.canceled || !result.assets?.[0]?.uri) return;

    const uri = result.assets[0].uri;

    setOutroData((prev) => ({
      ...prev,
      ...(type === "logo" ? { logoUri: uri } : { bgUri: uri }),
    }));
  };

  function handleRemoveMedia(slotIndex: number) {
    setEditorSlots((currentSlots) =>
      removeSlotMedia(currentSlots, slotIndex)
    );
    setHasUnappliedChanges(true);
    setSelectedSlotIndex(null);
  }

  function handleVideoTrimChange(
    slotIndex: number,
    endpoint: "start" | "end",
    valueMs: number,
  ) {
    setEditorSlots((currentSlots) =>
      currentSlots.map((slot) => {
        if (slot.slotIndex !== slotIndex || slot.media?.type !== "video") {
          return slot;
        }

        const duration = slot.media.duration;
        if (duration === null || duration < 100) return slot;

        const start = Math.max(
          0,
          Math.min(slot.media.trimStartMs ?? 0, duration - 100),
        );
        const end = Math.max(
          start + 100,
          Math.min(slot.media.trimEndMs ?? duration, duration),
        );
        const roundedValue = Math.round(valueMs / 100) * 100;
        const trimStartMs = endpoint === "start"
          ? Math.max(0, Math.min(roundedValue, end - 100))
          : start;
        const trimEndMs = endpoint === "end"
          ? Math.max(start + 100, Math.min(roundedValue, duration))
          : end;

        return {
          ...slot,
          media: { ...slot.media, trimStartMs, trimEndMs },
        };
      }),
    );
    setHasUnappliedChanges(true);
  }

  function handleResetVideoTrim(slotIndex: number) {
    setEditorSlots((currentSlots) =>
      currentSlots.map((slot) =>
        slot.slotIndex === slotIndex &&
        slot.media?.type === "video" &&
        slot.media.duration !== null
          ? {
              ...slot,
              media: {
                ...slot.media,
                trimStartMs: 0,
                trimEndMs: slot.media.duration,
              },
            }
          : slot,
      ),
    );
    setHasUnappliedChanges(true);
  }

  function handleReorderMedia(fromIndex: number, toIndex: number) {
    if (toIndex < 0 || toIndex >= editorSlots.length) return;
    setEditorSlots((current) =>
      moveSlotMedia(current, fromIndex, toIndex),
    );
    setHasUnappliedChanges(true);
  }

  function handleCropApplied(uri: string) {
    if (cropSlotIndex === null) return;
    setEditorSlots((current) =>
      current.map((slot) =>
        slot.slotIndex === cropSlotIndex && slot.media
          ? {
              ...slot,
              media: {
                ...slot.media,
                originalUri: slot.media.originalUri ?? slot.media.uri,
                uri,
              },
            }
          : slot,
      ),
    );
    setCropSlotIndex(null);
    setCropQueue((current) => current.slice(1));
    setHasUnappliedChanges(true);
  }

  function openCropSlot(slotIndex: number, isLandscapeAutoPrompt = false) {
    setCropQueue([{ slotIndex, isLandscapeAutoPrompt }]);
    setCropSlotIndex(slotIndex);
  }

  function closeCropSlot() {
    setCropSlotIndex(null);
    setCropQueue((current) => current.slice(1));
  }

  function applyPreview(repeatMedia: boolean) {
    if (!template) return;
    setRepeatUserMedia(repeatMedia);
    setCommittedMediaUris(
      resolveEditorMediaUris(editorSlots, template.defaultMedia, repeatMedia),
    );
    setCommittedMediaTypes(
      resolveEditorMediaTypes(editorSlots, template.defaultMedia, repeatMedia),
    );
    setCommittedMediaTrimRanges(
      resolveEditorMediaTrimRanges(
        editorSlots,
        template.defaultMedia,
        repeatMedia,
      ),
    );
    setHasUnappliedChanges(false);
    setShowEmptySlotPrompt(false);
    setPlaying(true);
  }

  function handlePreview() {
    const uploadedCount = editorSlots.filter((slot) => slot.media).length;
    const emptyCount = editorSlots.length - uploadedCount;
    if (hasUnappliedChanges && uploadedCount > 0 && emptyCount > 0) {
      setShowEmptySlotPrompt(true);
      return;
    }

    applyPreview(repeatUserMedia);
    setMobileView("preview");
  }

  function handleTextChange(key: string, value: string) {
    setTextValues((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function runExport(audioSettings: ExportAudioSettings = {}) {
    if (!template || !spec || isExporting) return;

    try {
      setIsExporting(true);
      setExportProgress(0);
      const resOpt =
        RESOLUTION_OPTIONS.find((r) => r.id === selectedResolution) ??
        RESOLUTION_OPTIONS[0];
      const exportSpec: AnyTemplateSpec = {
        ...spec,
        width: resOpt.width,
        height: resOpt.height,
      };
      const exportMediaUris = hasUnappliedChanges
        ? resolveEditorMediaUris(
            editorSlots,
            template.defaultMedia,
            repeatUserMedia,
          )
        : committedMediaUris;
      const exportMediaTypes = hasUnappliedChanges
        ? resolveEditorMediaTypes(
            editorSlots,
            template.defaultMedia,
            repeatUserMedia,
          )
        : committedMediaTypes;
      const exportMediaTrimRanges = hasUnappliedChanges
        ? resolveEditorMediaTrimRanges(
            editorSlots,
            template.defaultMedia,
            repeatUserMedia,
          )
        : committedMediaTrimRanges;
      const exportResult = await exportTemplate({
        templateId: template.id,
        title: template.title,
        spec: exportSpec,
        musicVolume: audioVolume,
        muteMusic,
        ...audioSettings,
        mediaUris: exportMediaUris,
        mediaTypes: exportMediaTypes,
        mediaTrimRanges: exportMediaTrimRanges,
        featureVideoUri,
        customAudioUri,
        outroStyle,
        outroData,
        textValues,
        quality:
          selectedResolution === "4k" || selectedResolution === "2k"
            ? selectedResolution
            : "1080p",
        onProgress: setExportProgress,
        onJobCreated: setExportJobId,
      });

      void trackUsageEvent({
        templateId: template.id,
        eventType: "export",
        resolution: selectedResolution,
        hadWatermark: willShowWatermark,
      });
      void refreshProfile();
      setExportedFileModal(exportResult);
    } catch (exportError) {
      if (
        exportError instanceof Error &&
        "code" in exportError &&
        exportError.code === "VIDEO_EXPORT_CANCELLED"
      ) {
        return;
      }
      Alert.alert(
        "Export failed",
        exportError instanceof Error
          ? exportError.message
          : "Unable to export this reel.",
      );
    } finally {
      setIsExporting(false);
      setExportProgress(0);
      setExportJobId(null);
    }
  }

  function showAudioExportOptions(gate?: ExportCheckResult) {
    setTrendingModalOpen(true);
    if (gate) {
      setWillShowWatermark(Boolean(gate.showWatermark));
      setWmCreditsRemaining(gate.watermarkedCredits ?? 0);
    }
  }

  function handleExport() {
    if (!template || !spec || isExporting || !requireAuth()) return;
    // Always ask for the quality right before exporting.
    setResolutionPickerForExport(true);
    setPlaying(false);
    setShowResolutionModal(true);
  }

  async function startExportFlow() {
    if (!template || !spec || isExporting) return;

    try {
      const gate = await checkExportAccessGate(template.id);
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

      showAudioExportOptions(gate);
    } catch {
      // Fallback safely if access check fails temporarily
      showAudioExportOptions();
    }
  }

  async function handleCancelExport() {
    if (!exportJobId) return;
    await cancelExport(exportJobId);
  }

  function handleSaveDraft() {
    if (!template || !spec || !requireAuth()) return;
    const selectedMedia = editorSlots
      .filter((slot) => slot.media)
      .map((slot) => ({
        ...slot.media!,
        slotIndex: slot.slotIndex,
        storagePath: slot.media!.storagePath ?? null,
      }));

    if (selectedMedia.length === 0) {
      Alert.alert("No media selected", "Add at least one clip or photo before saving a draft.");
      return;
    }

    setSaveDraftError(null);
    setSaveDraftNotice(null);
    setSaveDraftProgress(null);
    setDraftLimitState(null);
    setSaveDraftModalOpen(true);
  }

  async function confirmSaveDraft(customTitle: string) {
    if (!template || !spec) return;
    const selectedMedia = editorSlots
      .filter((slot) => slot.media)
      .map((slot) => ({
        ...slot.media!,
        slotIndex: slot.slotIndex,
        storagePath: slot.media!.storagePath ?? null,
      }));
    if (selectedMedia.length === 0) return;

    try {
      setIsSavingDraft(true);
      setSaveDraftError(null);
      setSaveDraftProgress("Preparing clips...");
      await saveDraft({
        draftId: resolvedDraftId,
        templateId: template.id,
        title: customTitle.trim() || template.title,
        stateJson: {
          version: 1,
          repeatUserMedia,
          slots: editorSlots.map((slot) => ({
            index: slot.slotIndex,
            isUserUploaded: Boolean(slot.media),
            storagePath: slot.media?.id?.startsWith("http")
              ? slot.media.id
              : null,
            mediaKind: slot.media?.type ?? undefined,
            duration: slot.media?.duration ?? null,
            trimStartMs:
              slot.media?.type === "video"
                ? slot.media.trimStartMs ?? 0
                : undefined,
            trimEndMs:
              slot.media?.type === "video"
                ? slot.media.trimEndMs ?? slot.media.duration
                : undefined,
          })),
          textValues,
          outro: {
            style: outroStyle,
            data: outroData,
          },
        },
        media: selectedMedia,
        onProgress: setSaveDraftProgress,
      });
      setDraftLimitState(null);
      setSaveDraftProgress(null);
      setSaveDraftNotice("Draft saved to your Cloud Drafts!");
    } catch (draftError) {
      setSaveDraftProgress(null);
      const parsed = extractDraftErrorCode(draftError);
      if (parsed.code === "PRO_REQUIRED") {
        setSaveDraftModalOpen(false);
        setUpgradeReason("PRO_TEMPLATE_REQUIRED");
        setUpgradeModalOpen(true);
        return;
      }
      if (parsed.code === "DRAFT_LIMIT_REACHED" && parsed.drafts) {
        setDraftLimitState({
          maxSlots: parsed.maxSlots ?? 2,
          drafts: parsed.drafts,
        });
      }
      setSaveDraftError(parsed.message);
    } finally {
      setIsSavingDraft(false);
    }
  }

  async function handleSaveBrandProfile() {
    if (!requireAuth() || !user?.id) return;
    if (profile?.plan_tier === "basic" && profile?.role !== "admin") {
      setUpgradeReason("PRO_TEMPLATE_REQUIRED");
      setUpgradeModalOpen(true);
      return;
    }
    const saved = await saveBrandOutroPreset(user.id, {
      styleType: outroStyle,
      logoUri: outroData.logoUri,
      contactText: outroData.contactText,
      socialHandle: outroData.socialHandle,
      customBgColor: outroData.customBgColor,
      gradientIndex: outroData.gradientIndex,
      transitionType: outroData.transitionType,
      logoAnim: outroData.logoAnim,
      textAnim: outroData.textAnim,
      animSpeed: outroData.animSpeed,
      contactTextSize: outroData.contactTextSize,
      socialTextSize: outroData.socialTextSize,
      logoScaleMultiplier: outroData.logoScaleMultiplier,
      logoOffsetY: outroData.logoOffsetY,
      bgDimOpacity: outroData.bgDimOpacity,
    });
    setSavedBrandPreset(saved);
    setBrandSaveNotice("Saved to your Pro Brand Profile!");
    setTimeout(() => setBrandSaveNotice(null), 2600);
  }

  function handleApplySavedBrandProfile() {
    if (!savedBrandPreset) return;
    const matched = OUTRO_STYLES.find((s) => s.id === savedBrandPreset.styleType);
    setOutroStyle(matched ? matched.id : "classic");
    setOutroData((prev) => ({
      ...prev,
      logoUri: savedBrandPreset.logoUri ?? prev.logoUri,
      contactText: savedBrandPreset.contactText,
      socialHandle: savedBrandPreset.socialHandle,
      customBgColor: savedBrandPreset.customBgColor,
      gradientIndex: savedBrandPreset.gradientIndex,
      transitionType: savedBrandPreset.transitionType,
      logoAnim: savedBrandPreset.logoAnim,
      textAnim: savedBrandPreset.textAnim,
      animSpeed: savedBrandPreset.animSpeed,
      contactTextSize: savedBrandPreset.contactTextSize,
      socialTextSize: savedBrandPreset.socialTextSize,
      logoScaleMultiplier: savedBrandPreset.logoScaleMultiplier,
      logoOffsetY: savedBrandPreset.logoOffsetY,
      bgDimOpacity: savedBrandPreset.bgDimOpacity,
    }));
    setBrandSaveNotice("Applied saved brand outro!");
    setTimeout(() => setBrandSaveNotice(null), 2200);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#111111" />
        <Text style={styles.loadingText}>Loading template...</Text>
      </View>
    );
  }

  if (error || !template || !spec) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Unable to open template</Text>
        <Text style={styles.errorText}>
          {error || "The template data is incomplete or unavailable."}
        </Text>

        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const previewMediaUris = committedMediaUris;
  const previewMediaTypes = committedMediaTypes;
  const previewMediaTrimRanges = committedMediaTrimRanges;
  const timelineDurationFrames =
    Math.max(1, spec.baseDurationFrames) +
    (outroStyle !== "none" ? OUTRO_DURATION_FRAMES : 0);
  const selectedMediaCount = editorSlots.filter((slot) => slot.media).length;
  const selectedSlotMedia = selectedSlotIndex === null
    ? null
    : editorSlots.find((slot) => slot.slotIndex === selectedSlotIndex)?.media ??
      null;
  const trimDurationMs = selectedSlotMedia?.duration ?? 0;
  const selectedTrimStartMs = Math.max(
    0,
    Math.min(
      selectedSlotMedia?.trimStartMs ?? 0,
      Math.max(0, trimDurationMs - 100),
    ),
  );
  const selectedTrimEndMs = Math.max(
    selectedTrimStartMs + 100,
    Math.min(
      selectedSlotMedia?.trimEndMs ?? trimDurationMs,
      trimDurationMs,
    ),
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.headerBack}
        >
          <ArrowLeft size={18} color="#475569" />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {template.title}
          </Text>
          {template.isPremium && (
            <View style={styles.headerProPill}>
              <Crown size={9} color="#d97706" />
              <Text style={styles.headerProText}>PRO</Text>
            </View>
          )}
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              setPlaying(false);
              setShowResolutionModal(true);
            }}
            style={styles.resolutionBadge}
          >
            <Text style={styles.resolutionText}>
              {selectedResolution.toUpperCase()}
            </Text>
            <Settings2 size={11} color="#7c3aed" />
          </Pressable>
          <Pressable
            onPress={() => setShowTourModal(true)}
            style={styles.headerIconButton}
            accessibilityLabel="Open quick tour"
          >
            <HelpCircle size={15} color="#64748b" />
          </Pressable>
          <UserAccountMenu compact />
        </View>
      </View>

      <View style={styles.mobileViewTabs}>
        <Pressable
          onPress={() => {
            setPlaying(false);
            setMobileView("edit");
          }}
          style={[
            styles.mobileViewTab,
            mobileView === "edit" && styles.mobileViewTabActive,
          ]}
        >
          <SlidersHorizontal
            size={14}
            color={mobileView === "edit" ? "#7c3aed" : "#64748b"}
          />
          <Text
            style={[
              styles.mobileViewTabText,
              mobileView === "edit" && styles.mobileViewTabTextActive,
            ]}
          >
            Edit
          </Text>
        </Pressable>

        <Pressable
          onPress={handlePreview}
          style={styles.mobileViewTab}
        >
          {mobileView === "preview" && (
            <LinearGradient
              pointerEvents="none"
              colors={["#9333ea", "#7c3aed", "#4f46e5"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          )}
          <Film
            size={14}
            color={mobileView === "preview" ? "#ffffff" : "#64748b"}
          />
          <Text
            style={[
              styles.mobileViewTabText,
              mobileView === "preview" && styles.previewTabTextActive,
            ]}
          >
            Preview
          </Text>
          {hasUnappliedChanges && mobileView === "edit" && (
            <View style={styles.unappliedDot} />
          )}
        </Pressable>
      </View>

      {mobileView === "edit" && (
        <View style={styles.editorTabs}>
          <Pressable
            onPress={() => setActiveTab("media")}
            style={[
              styles.editorTab,
              activeTab === "media" && styles.editorTabActive,
            ]}
          >
            <Text
              style={[
                styles.editorTabText,
                activeTab === "media" && styles.editorTabTextActive,
              ]}
            >
              Media &amp; Layers
            </Text>
            <Text
              style={[
                styles.mediaCount,
                selectedMediaCount >= template.maxSlots
                  ? styles.mediaCountFull
                  : activeTab === "media" && styles.mediaCountActive,
              ]}
            >
              {selectedMediaCount}/{template.maxSlots}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab("audio")}
            style={[
              styles.editorTab,
              activeTab === "audio" && styles.editorTabActive,
            ]}
          >
            <Text
              style={[
                styles.editorTabText,
                activeTab === "audio" && styles.editorTabTextActive,
              ]}
            >
              Audio
            </Text>
            {Boolean(customAudioUri) && (
              <CheckCircle2 size={14} color="#10b981" />
            )}
          </Pressable>

          <Pressable
            onPress={() => setActiveTab("branding")}
            style={[
              styles.editorTab,
              activeTab === "branding" && styles.editorTabActive,
            ]}
          >
            <Text
              style={[
                styles.editorTabText,
                activeTab === "branding" && styles.editorTabTextActive,
              ]}
            >
              Brand Outro
            </Text>
            {outroStyle !== "none" && (
              <CheckCircle2 size={14} color="#10b981" />
            )}
          </Pressable>
        </View>
      )}

      {mobileView === "preview" ? (
        <View style={styles.previewModeWrap}>
          <LinearGradient
            colors={["#17192e", "#121324", "#0d0e1b"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.previewStageFull}
          >
            <View style={styles.previewCenterArea}>
              <View style={styles.previewContainer}>
                {!showFullscreenPreview && (
                  <TemplatePreview
                    spec={spec}
                    mediaUris={previewMediaUris}
                    mediaTypes={previewMediaTypes}
                    mediaTrimRanges={previewMediaTrimRanges}
                    featureVideoUri={featureVideoUri}
                    customAudioUri={customAudioUri}
                    audioVolume={audioVolume}
                    muteMusic={muteMusic}
                    playing={playing && !showResolutionModal && !isExporting && !watermarkModalOpen}
                    seekFrame={seekFrame}
                    seekRequestId={seekRequestId}
                    showSafeZones={showSafeZones}
                    showOutroPreview={showOutroPreview}
                    showWatermark={willShowWatermark}
                    textValues={textValues}
                    outroStyle={outroStyle}
                    outroData={outroData}
                    onFrameChange={setCurrentFrame}
                  />
                )}
                <Pressable
                  onPress={() => setShowFullscreenPreview(true)}
                  style={styles.fullscreenCornerBtn}
                  accessibilityLabel="Fullscreen preview"
                >
                  <Maximize2 size={14} color="#ffffff" />
                </Pressable>
              </View>
            </View>

            <View style={styles.playerControls}>
              <Pressable
                style={styles.playButton}
                onPress={() => setPlaying((value) => !value)}
                accessibilityLabel={playing ? "Pause preview" : "Play preview"}
              >
                {playing ? (
                  <Pause size={15} color="#FFFFFF" fill="#FFFFFF" />
                ) : (
                  <Play size={15} color="#FFFFFF" fill="#FFFFFF" />
                )}
              </Pressable>

              <Slider
                style={styles.previewSlider}
                minimumValue={0}
                maximumValue={Math.max(0, timelineDurationFrames - 1)}
                step={1}
                value={currentFrame}
                minimumTrackTintColor="#a855f7"
                maximumTrackTintColor="rgba(255,255,255,0.22)"
                thumbTintColor="#FFFFFF"
                onSlidingComplete={(value) => {
                  setSeekFrame(Math.round(value));
                  setSeekRequestId((requestId) => requestId + 1);
                }}
              />

              <Text style={styles.timeCounter}>
                {formatFrameTime(currentFrame, spec.fps)} /{" "}
                {formatFrameTime(timelineDurationFrames, spec.fps)}
              </Text>

              <Pressable
                style={[
                  styles.previewUtilityButton,
                  showSafeZones && styles.igOverlayBtnActive,
                ]}
                onPress={() => setShowSafeZones((value) => !value)}
                accessibilityLabel={
                  showSafeZones ? "Hide IG Safe Zones" : "Show IG Safe Zones"
                }
              >
                {showSafeZones ? (
                  <EyeOff size={14} color="#FFFFFF" />
                ) : (
                  <Eye size={14} color="#FFFFFF" />
                )}
              </Pressable>

              <Pressable
                style={styles.previewUtilityButton}
                onPress={() => setShowGpuNoticeModal(true)}
                accessibilityLabel="Mobile GPU preview info"
              >
                <Cpu size={14} color="#FFFFFF" />
              </Pressable>

              {outroStyle !== "none" && (
                <Pressable
                  style={[
                    styles.previewUtilityButton,
                    showOutroPreview && styles.previewUtilityButtonActive,
                  ]}
                  onPress={() => setShowOutroPreview((value) => !value)}
                  accessibilityLabel={
                    showOutroPreview ? "Show reel preview" : "Preview brand outro"
                  }
                >
                  <Sparkles size={14} color="#FFFFFF" />
                </Pressable>
              )}

              <Pressable
                style={styles.previewUtilityButton}
                onPress={() => {
                  setPlaying(false);
                  setCurrentFrame(0);
                  setSeekFrame(0);
                  setSeekRequestId((requestId) => requestId + 1);
                }}
                accessibilityLabel="Restart preview"
              >
                <RefreshCw size={14} color="#FFFFFF" />
              </Pressable>
            </View>
          </LinearGradient>

          {/* Pinned Website-Style Bottom Action Sheet on Preview Tab */}
          <View style={styles.previewBottomSheet}>
            {selectedResolution !== DEFAULT_RESOLUTION_ID && (
              <View style={styles.resWarnBar}>
                <Text style={styles.resWarnText}>
                  {selectedResolution.toUpperCase()}{" "}
                  quality is selected. Medium is recommended for most reels.
                </Text>
                <Pressable
                  onPress={() => setSelectedResolution(DEFAULT_RESOLUTION_ID)}
                  style={styles.resWarnBtn}
                >
                  <Text style={styles.resWarnBtnText}>Medium</Text>
                </Pressable>
              </View>
            )}

            {session && (
              <View
                style={[
                  styles.creditStatusStrip,
                  willShowWatermark
                    ? styles.creditStatusWm
                    : (profile?.role !== "admin" &&
                        (profile?.clean_credits ?? 0) === 0 &&
                        wmCreditsRemaining === 0)
                      ? styles.creditStatusEmpty
                      : styles.creditStatusClean,
                ]}
              >
                {willShowWatermark ? (
                  <>
                    <Text style={styles.creditStripWmText} numberOfLines={1}>
                      Watermarked export • {wmCreditsRemaining} left
                    </Text>
                    <Pressable
                      onPress={() => {
                        setUpgradeReason("TOPUP");
                        setUpgradeModalOpen(true);
                      }}
                    >
                      <Text style={styles.creditStripWmLink}>Remove →</Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <View style={styles.creditStripLeft}>
                      <CheckCircle2 size={13} color="#059669" />
                      <Text style={styles.creditStripCleanText} numberOfLines={1}>
                        {profile?.role === "admin"
                          ? "Admin • Unlimited Clean Exports"
                          : `${profile?.plan_tier && profile.plan_tier !== "basic" ? "Pro Plan" : "Free Plan"} • ${profile?.clean_credits ?? 2} clean left`}
                      </Text>
                    </View>
                    {wmCreditsRemaining > 0 && profile?.role !== "admin" && (
                      <Text style={styles.creditStripBonusText}>
                        +{wmCreditsRemaining} WM
                      </Text>
                    )}
                  </>
                )}
              </View>
            )}

            <View style={styles.previewBottomActions}>
              <Pressable
                onPress={handleSaveDraft}
                disabled={isSavingDraft || isExporting}
                style={styles.editSaveButton}
              >
                {isSavingDraft ? (
                  <ActivityIndicator size="small" color="#7c3aed" />
                ) : profile?.plan_tier === "basic" && profile?.role !== "admin" ? (
                  <Crown size={14} color="#f59e0b" />
                ) : (
                  <FolderOpen size={14} color="#7c3aed" />
                )}
                <Text style={styles.editSaveButtonText}>
                  {resolvedDraftId ? "Update" : "Save Draft"}
                </Text>
              </Pressable>

              <Pressable
                onPress={isExporting ? handleCancelExport : handleExport}
                accessibilityLabel={
                  isExporting
                    ? `Cancel ${selectedResolution.toUpperCase()} export`
                    : `Export MP4 at ${selectedResolution.toUpperCase()}`
                }
                style={[
                  styles.exportGradientBtn,
                  isExporting && styles.editActionDisabled,
                ]}
              >
                <LinearGradient
                  pointerEvents="none"
                  colors={
                    isExporting
                      ? ["#dc2626", "#991b1b"]
                      : ["#9333ea", "#7c3aed", "#4f46e5"]
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={StyleSheet.absoluteFill}
                />
                {isExporting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Download size={15} color="#FFFFFF" />
                )}
                <Text style={styles.editExportButtonText}>
                  {isExporting
                    ? `${selectedResolution.toUpperCase()} • ${exportProgress}%`
                    : "Export MP4"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
      <ScrollView
        style={styles.editorScroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === "media" ? (
          <>
        {spec.textControls && spec.textControls.fields.length > 0 && (
          <View style={styles.textControlsSection}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  {spec.textControls.heading}
                </Text>

                {spec.textControls.subtitle && (
                  <Text style={styles.templateSubtitle}>
                    {spec.textControls.subtitle}
                  </Text>
                )}
              </View>

              {spec.textControls.showReset && (
                <Pressable
                  onPress={() => {
                    const defaults = Object.fromEntries(
                      spec.textControls!.fields.map((field) => [
                        field.key,
                        field.defaultValue,
                      ])
                    );

                    setTextValues(defaults);
                  }}
                >
                  <Text style={styles.resetText}>Reset</Text>
                </Pressable>
              )}
            </View>

            <View style={styles.textFieldsGrid}>
              {spec.textControls.fields.map((field) => (
                <View
                  key={field.key}
                  style={[
                    styles.textField,
                    field.fullWidth
                      ? styles.textFieldFullWidth
                      : spec.textControls!.columns === 3
                        ? styles.textFieldThird
                        : styles.textFieldHalf,
                  ]}
                >
                  {field.label && (
                    <Text style={styles.textFieldLabel}>
                      {field.label}
                    </Text>
                  )}

                  <TextInput
                    value={textValues[field.key] ?? ""}
                    onChangeText={(value) =>
                      handleTextChange(
                        field.key,
                        field.maxLength
                          ? value.slice(0, field.maxLength)
                          : value
                      )
                    }
                    placeholder={field.placeholder ?? ""}
                    maxLength={field.maxLength}
                    placeholderTextColor="#999999"
                    style={[
                      styles.textInput,
                      field.accent && styles.textInputAccent,
                    ]}
                  />
                </View>
              ))}
            </View>
          </View>
        )}

        {hasUnappliedChanges && (
          <View style={styles.pendingUpdateBanner}>
            <Text style={styles.pendingUpdateText}>
              Media updated — tap Preview to render
            </Text>
            <Pressable onPress={handlePreview} style={styles.pendingUpdateButton}>
              <Text style={styles.pendingUpdateButtonText}>Preview</Text>
            </Pressable>
          </View>
        )}

        {template.featureVideo && (
          <FeatureVideoSection
            config={template.featureVideo}
            customUri={featureVideoUri}
            onPickVideo={() => void handlePickFeatureVideo()}
            onResetDefault={() => setFeatureVideoUri(null)}
          />
        )}

        {selectedMediaCount > 0 && (
          <Pressable
            onPress={() => {
              setEditorSlots((currentSlots) =>
                currentSlots.map((slot) => ({ ...slot, media: null })),
              );
              setHasUnappliedChanges(true);
              setSelectedSlotIndex(null);
            }}
            style={{
              alignSelf: "flex-end",
              marginTop: 8,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 8,
              backgroundColor: "#fef2f2",
              borderWidth: 1,
              borderColor: "#fecaca",
            }}
          >
            <Text style={{ color: "#dc2626", fontSize: 12, fontWeight: "700" }}>
              Remove All ({selectedMediaCount})
            </Text>
          </Pressable>
        )}

        <Pressable
          onPress={handleBulkPickMedia}
          disabled={pickingSlot !== null}
          style={styles.bulkUploadButton}
        >
          <LinearGradient
            pointerEvents="none"
            colors={["#faf5ff", "#eef2ff", "#f5f3ff"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
          {pickingSlot === 0 ? (
            <ActivityIndicator size="small" color="#7c3aed" />
          ) : (
            <UploadCloud size={16} color="#7c3aed" />
          )}
          <Text style={styles.bulkUploadText}>
            {selectedMediaCount === 0
              ? `Select ${
                  template.mediaType === "videos"
                    ? "Clips"
                    : template.mediaType === "mixed"
                      ? "Photos / Clips"
                      : "Photos"
                } (${template.maxSlots} slots)`
              : `Add More ${
                  template.mediaType === "videos"
                    ? "Clips"
                    : template.mediaType === "mixed"
                      ? "Photos / Clips"
                      : "Photos"
                }`}
          </Text>
        </Pressable>

        {movingSlotIndex !== null && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: "#ede9fe",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 10,
              marginBottom: 8,
            }}
          >
            <Text style={{ color: "#5b21b6", fontSize: 12, fontWeight: "600" }}>
              Moving Slot {movingSlotIndex + 1} — tap any slot to place it
            </Text>
            <Pressable onPress={() => setMovingSlotIndex(null)}>
              <Text style={{ color: "#7c3aed", fontSize: 12, fontWeight: "700" }}>
                Cancel
              </Text>
            </Pressable>
          </View>
        )}

        <View style={styles.mediaGrid}>
          {editorSlots.map((slot, arrayIndex) => {
            const index = slot.slotIndex;
            const selectedMedia = slot.media;
            const isVideo = selectedMedia?.type === "video";
            const isMoving = movingSlotIndex === arrayIndex;
            const mediaUri =
              selectedMedia?.uri ??
              resolveMediaUri(template.defaultMedia[index]);

            return (
              <Pressable
                style={[
                  styles.mediaGridItem,
                  isMoving && { borderWidth: 2, borderColor: "#7c3aed", opacity: 0.75 },
                ]}
                key={index}
                onLongPress={() => {
                  if (selectedMedia) setMovingSlotIndex(arrayIndex);
                }}
                onPress={() => {
                  if (movingSlotIndex !== null) {
                    if (movingSlotIndex !== arrayIndex) {
                      handleReorderMedia(movingSlotIndex, arrayIndex);
                    }
                    setMovingSlotIndex(null);
                    return;
                  }
                  if (selectedMedia) {
                    setSelectedSlotIndex(index);
                  } else {
                    handlePickMedia(index);
                  }
                }}
              >
                <View
                  style={[
                    styles.mediaArtwork,
                    selectedMedia
                      ? styles.mediaArtworkUploaded
                      : styles.mediaArtworkEmpty,
                  ]}
                >
                  {mediaUri && !isVideo ? (
                    <Image
                      source={{ uri: mediaUri }}
                      style={StyleSheet.absoluteFill}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.videoPlaceholder}>
                      <Film size={23} color="#a78bfa" />
                    </View>
                  )}

                  <View style={styles.mediaSlotNumber}>
                    {isVideo && <Film size={9} color="#c4b5fd" />}
                    <Text style={styles.mediaSlotNumberText}>{index + 1}</Text>
                  </View>

                  {!selectedMedia ? (
                    <View
                      style={styles.emptySlotOverlay}
                    >
                      <View style={styles.emptySlotIcon}>
                        {pickingSlot === index ? (
                          <ActivityIndicator size="small" color="#7c3aed" />
                        ) : (
                          <Plus size={16} color="#475569" strokeWidth={2.5} />
                        )}
                      </View>
                      <Text style={styles.emptySlotText}>
                        {pickingSlot === index
                          ? "Loading"
                          : template.mediaType === "videos"
                            ? "Clip"
                            : "Add"}
                      </Text>
                    </View>
                  ) : (
                    <>
                      <View style={styles.mediaUploadedBadge}>
                        <Check size={10} color="#FFFFFF" />
                      </View>
                      <View style={styles.mediaSlotActions}>
                      {selectedMedia.type === "image" && (
                        <Pressable
                          onPress={(event) => {
                            event.stopPropagation();
                            openCropSlot(index);
                          }}
                          style={styles.mediaSlotCropButton}
                        >
                          <Crop size={12} color="#FFFFFF" />
                        </Pressable>
                      )}
                      <Pressable
                        onPress={(event) => {
                          event.stopPropagation();
                          setSelectedSlotIndex(index);
                        }}
                        style={styles.mediaSlotEditButton}
                      >
                        <Pencil size={11} color="#7c3aed" />
                        <Text style={styles.mediaSlotEditText}>Edit</Text>
                      </Pressable>
                      </View>
                    </>
                  )}
                </View>
              </Pressable>
            );
          })}

          {/* AddOutroGridCard matching website EditorMediaAddons (4-col slot cell!) */}
          <Pressable
            onPress={() => setActiveTab("branding")}
            style={[
              styles.addOutroGridCard,
              outroStyle !== "none" && styles.addOutroGridCardEnabled,
            ]}
          >
            <View
              style={[
                styles.addOutroBadge,
                outroStyle !== "none" && styles.addOutroBadgeEnabled,
              ]}
            >
              <Text style={styles.addOutroBadgeText}>
                {outroStyle !== "none" ? "OUTRO ON" : "+5S OUTRO"}
              </Text>
            </View>
            {outroStyle !== "none" && outroData.logoUri ? (
              <View style={styles.addOutroLogoBox}>
                <Image
                  source={{ uri: outroData.logoUri }}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="contain"
                />
              </View>
            ) : (
              <LinearGradient
                colors={
                  outroStyle !== "none"
                    ? ["#10b981", "#059669"]
                    : ["#9333ea", "#7c3aed", "#4f46e5"]
                }
                start={{ x: 0, y: 1 }}
                end={{ x: 1, y: 0 }}
                style={styles.addOutroIconWrap}
              >
                {outroStyle !== "none" ? (
                  <CheckCircle2 size={15} color="#ffffff" />
                ) : (
                  <Plus size={15} color="#ffffff" strokeWidth={2.5} />
                )}
              </LinearGradient>
            )}
            <View style={styles.addOutroTitleRow}>
              <Sparkles size={10} color="#7c3aed" />
              <Text style={styles.addOutroTitle} numberOfLines={1}>
                {outroStyle !== "none" ? "Outro" : "Add Outro"}
              </Text>
            </View>
          </Pressable>
        </View>

        {selectedMediaCount > 0 && (
          <Text style={styles.mediaGridHint}>
            Tap Crop or Edit on any uploaded slot to adjust framing, replace, or
            reorder.
          </Text>
        )}

          </>
        ) : activeTab === "audio" ? (
          <TemplateAudioPanel
            templateAudioName={template.audioName}
            defaultAudioSrc={spec.audioSrc}
            selectedAudioUri={customAudioUri}
            selectedAudioTitle={customAudioTitle}
            audioVolume={audioVolume}
            muteMusic={muteMusic}
            onSelectAudio={(uri, nextTitle) => {
              setCustomAudioUri(uri);
              setCustomAudioTitle(nextTitle);
            }}
            onChangeVolume={(vol) => {
              setAudioVolume(vol);
              if (vol > 0 && muteMusic) setMuteMusic(false);
            }}
            onToggleMute={() => setMuteMusic((prev) => !prev)}
          />
        ) : (
          <>
        <View style={styles.outroSection}>
          {/* Saved Brand Profile Strip (Pro Auto-Fill) */}
          <View style={styles.savedBrandCard}>
            <View style={styles.savedBrandLeft}>
              <Crown
                size={17}
                color={APP_THEME.colors.premiumAmber}
                fill="#facc15"
              />
              <Text style={styles.savedBrandTitle} numberOfLines={1}>
                Auto-Remember Brand Logo &amp; Outro
              </Text>
            </View>
            <View style={styles.savedBrandBtns}>
              <View style={styles.brandProBadge}>
                <Text style={styles.brandProBadgeText}>Pro</Text>
              </View>
              {savedBrandPreset && (
                <>
                  <Pressable
                    onPress={handleApplySavedBrandProfile}
                    style={styles.brandApplyBtn}
                  >
                    <Text style={styles.brandApplyBtnText}>Auto-Fill</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      if (!user?.id) return;
                      void clearSavedBrandOutro(user.id).then(() =>
                        setSavedBrandPreset(null),
                      );
                    }}
                    style={styles.brandClearBtn}
                  >
                    <Trash2 size={12} color="#71717a" />
                  </Pressable>
                </>
              )}
              {outroStyle !== "none" && (
                <Pressable
                  onPress={handleSaveBrandProfile}
                  style={styles.brandSaveBtn}
                >
                  <Text style={styles.brandSaveBtnText}>Save</Text>
                </Pressable>
              )}
            </View>
          </View>
          {brandSaveNotice && (
            <Text style={styles.brandNoticeText}>{brandSaveNotice}</Text>
          )}
          {outroStyle !== "none" && (
            <Pressable
              style={styles.previewOutroButton}
              onPress={() => {
                setShowOutroPreview(true);
                setPlaying(false);
                setMobileView("preview");
              }}
            >
              <Eye size={14} color="#FFFFFF" />
              <Text style={styles.previewOutroText}>Check Outro in Preview</Text>
              <ArrowRight size={14} color="#FFFFFF" />
            </Pressable>
          )}

          <View style={styles.outroSectionLabelRow}>
            <Text style={styles.outroSectionLabel}>OUTRO CARD LAYOUT</Text>
            {outroStyle !== "none" && (
              <Text style={styles.outroDurationBadge}>+ 5 SEC</Text>
            )}
          </View>
          <View style={styles.outroOptions}>
            {OUTRO_STYLES.map((option) => {
              const selected = outroStyle === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setOutroStyle(option.id)}
                  style={[
                    styles.outroOption,
                    selected && styles.outroOptionActive,
                    option.id === "none" && selected && styles.outroOptionNone,
                    option.id === "gradient-preset" &&
                      styles.outroOptionFullWidth,
                  ]}
                >
                  <Text
                    style={[
                      styles.outroOptionText,
                      selected && styles.outroOptionTextActive,
                      option.id === "none" &&
                        selected &&
                        styles.outroOptionNoneText,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {outroStyle !== "none" && (
            <View style={styles.outroAnimationSection}>
              <View style={styles.outroPanelTitle}>
                <Sparkles size={14} color="#7c3aed" />
                <Text style={styles.outroSubTitle}>Animation FX</Text>
              </View>

              <View style={styles.outroControlGrid}>
                <View style={styles.outroControl}>
                  <Text style={styles.outroLabel}>Reel Transition</Text>
                  <View style={styles.outroCompactOptions}>
                    {([
                      ["cut", "Instant Cut"],
                      ["fade", "Smooth Fade"],
                      ["circle", "Circle"],
                      ["slice", "Diagonal Slice"],
                      ["slide", "Slide Up"],
                    ] as const).map(([value, label]) => (
                      <Pressable
                        key={value}
                        onPress={() =>
                          setOutroData((prev) => ({
                            ...prev,
                            transitionType: value,
                          }))
                        }
                        style={[
                          styles.outroCompactOption,
                          outroData.transitionType === value &&
                            styles.outroCompactOptionActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.outroCompactOptionText,
                            outroData.transitionType === value &&
                              styles.outroCompactOptionTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={styles.outroControl}>
                  <Text style={styles.outroLabel}>Logo Animation</Text>
                  <View style={styles.outroCompactOptions}>
                    {([
                      ["spring", "Spring Bounce"],
                      ["drop", "Drop In"],
                      ["spin", "Spin Reveal"],
                      ["fade", "Simple Fade"],
                    ] as const).map(([value, label]) => (
                      <Pressable
                        key={value}
                        onPress={() =>
                          setOutroData((prev) => ({
                            ...prev,
                            logoAnim: value,
                          }))
                        }
                        style={[
                          styles.outroCompactOption,
                          outroData.logoAnim === value &&
                            styles.outroCompactOptionActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.outroCompactOptionText,
                            outroData.logoAnim === value &&
                              styles.outroCompactOptionTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={styles.outroControl}>
                  <Text style={styles.outroLabel}>Text Animation</Text>
                  <View style={styles.outroCompactOptions}>
                    {([
                      ["slideUp", "Slide Up Fade"],
                      ["scale", "Scale In"],
                      ["fade", "Simple Fade"],
                    ] as const).map(([value, label]) => (
                      <Pressable
                        key={value}
                        onPress={() =>
                          setOutroData((prev) => ({
                            ...prev,
                            textAnim: value,
                          }))
                        }
                        style={[
                          styles.outroCompactOption,
                          outroData.textAnim === value &&
                            styles.outroCompactOptionActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.outroCompactOptionText,
                            outroData.textAnim === value &&
                              styles.outroCompactOptionTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>

              <View style={styles.outroRangeHeader}>
                <Text style={styles.outroLabel}>Animation Speed</Text>
                <Text style={styles.outroValueBadge}>
                  {outroData.animSpeed} frames
                </Text>
              </View>
              <Slider
                minimumValue={15}
                maximumValue={60}
                step={1}
                value={outroData.animSpeed}
                minimumTrackTintColor="#7c3aed"
                maximumTrackTintColor="#ddd6fe"
                thumbTintColor="#7c3aed"
                onValueChange={(value) =>
                  setOutroData((prev) => ({ ...prev, animSpeed: value }))
                }
              />

              <View style={styles.outroRangeHeader}>
                <Text style={styles.outroLabel}>Logo Size</Text>
                <Text style={styles.outroValueBadge}>
                  {Math.round(outroData.logoScaleMultiplier * 100)}%
                </Text>
              </View>
              <Slider
                minimumValue={0.5}
                maximumValue={2}
                step={0.05}
                value={outroData.logoScaleMultiplier}
                minimumTrackTintColor="#7c3aed"
                maximumTrackTintColor="#ddd6fe"
                thumbTintColor="#7c3aed"
                onValueChange={(value) =>
                  setOutroData((prev) => ({
                    ...prev,
                    logoScaleMultiplier: value,
                  }))
                }
              />

              <View style={styles.outroRangeHeader}>
                <Text style={styles.outroLabel}>Outro Vertical Y</Text>
                <View style={styles.outroPositionButtons}>
                  {[
                    ["Top", -180],
                    ["Center", 0],
                    ["Bottom", 180],
                  ].map(([label, value]) => (
                    <Pressable
                      key={label}
                      onPress={() =>
                        setOutroData((prev) => ({
                          ...prev,
                          logoOffsetY: value as number,
                        }))
                      }
                      style={[
                        styles.outroPositionButton,
                        outroData.logoOffsetY === value &&
                          styles.outroPositionButtonActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.outroPositionText,
                          outroData.logoOffsetY === value &&
                            styles.outroPositionTextActive,
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <Slider
                minimumValue={-250}
                maximumValue={250}
                step={10}
                value={outroData.logoOffsetY}
                minimumTrackTintColor="#7c3aed"
                maximumTrackTintColor="#ddd6fe"
                thumbTintColor="#7c3aed"
                onValueChange={(value) =>
                  setOutroData((prev) => ({
                    ...prev,
                    logoOffsetY: value,
                  }))
                }
              />

              {["classic", "glass", "split"].includes(outroStyle) && (
                <>
                  <View style={styles.outroRangeHeader}>
                    <Text style={styles.outroLabel}>Background Dim</Text>
                    <Text style={styles.outroValueBadge}>
                      {Math.round(outroData.bgDimOpacity * 100)}%
                    </Text>
                  </View>
                  <Slider
                    minimumValue={0}
                    maximumValue={0.9}
                    step={0.05}
                    value={outroData.bgDimOpacity}
                    minimumTrackTintColor="#7c3aed"
                    maximumTrackTintColor="#ddd6fe"
                    thumbTintColor="#7c3aed"
                    onValueChange={(value) =>
                      setOutroData((prev) => ({
                        ...prev,
                        bgDimOpacity: value,
                      }))
                    }
                  />
                </>
              )}
            </View>
          )}

          {outroStyle !== "none" && (
            <View style={styles.outroAssetGrid}>
              <View style={styles.outroAssetControl}>
                <Text style={styles.outroAssetLabel}>Brand Logo</Text>
                <Pressable
                  style={styles.outroUploadBox}
                  onPress={() => pickOutroImage("logo")}
                >
                  {outroData.logoUri ? (
                    <Image
                      source={{ uri: outroData.logoUri }}
                      style={styles.outroLogoPreview}
                      resizeMode="contain"
                    />
                  ) : (
                    <>
                      <ImageIcon size={22} color="#94a3b8" />
                      <Text style={styles.outroUploadText}>Upload Logo</Text>
                    </>
                  )}
                </Pressable>
                {outroData.logoUri && (
                  <Pressable
                    onPress={() =>
                      setOutroData((prev) => ({ ...prev, logoUri: null }))
                    }
                  >
                    <Text style={styles.outroRemoveText}>Remove Logo</Text>
                  </Pressable>
                )}
              </View>

              {["classic", "glass", "split"].includes(outroStyle) && (
                <View style={styles.outroAssetControl}>
                  <Text style={styles.outroAssetLabel}>9:16 Background</Text>
                  <Pressable
                    style={styles.outroUploadBox}
                    onPress={() => pickOutroImage("background")}
                  >
                    {outroData.bgUri ? (
                      <Image
                        source={{ uri: outroData.bgUri }}
                        style={styles.outroBackgroundPreview}
                        resizeMode="cover"
                      />
                    ) : (
                      <>
                        <ImageIcon size={22} color="#94a3b8" />
                        <Text style={styles.outroUploadText}>Upload Image</Text>
                      </>
                    )}
                  </Pressable>
                  {outroData.bgUri && (
                    <Pressable
                      onPress={() =>
                        setOutroData((prev) => ({ ...prev, bgUri: null }))
                      }
                    >
                      <Text style={styles.outroRemoveText}>Remove Background</Text>
                    </Pressable>
                  )}
                </View>
              )}

              {outroStyle === "custom-color" && (
                <View style={styles.outroAssetControl}>
                  <Text style={styles.outroAssetLabel}>Background Color</Text>
                  <View style={styles.outroColorPanel}>
                    {["#4f46e5", "#7c3aed", "#0f172a", "#be123c", "#047857"].map(
                      (color) => (
                        <Pressable
                          key={color}
                          onPress={() =>
                            setOutroData((prev) => ({
                              ...prev,
                              customBgColor: color,
                            }))
                          }
                          style={[
                            styles.outroColorSwatch,
                            { backgroundColor: color },
                            outroData.customBgColor === color &&
                              styles.outroColorSwatchActive,
                          ]}
                        />
                      ),
                    )}
                    <TextInput
                      value={outroData.customBgColor}
                      onChangeText={(value) =>
                        setOutroData((prev) => ({
                          ...prev,
                          customBgColor: value,
                        }))
                      }
                      autoCapitalize="characters"
                      maxLength={7}
                      style={styles.outroColorInput}
                    />
                  </View>
                </View>
              )}

              {outroStyle === "gradient-preset" && (
                <View style={styles.outroAssetControl}>
                  <Text style={styles.outroAssetLabel}>Select Gradient</Text>
                  <View style={styles.outroGradientPanel}>
                    {PRESET_GRADIENTS.map((colors, index) => (
                      <Pressable
                        key={index}
                        onPress={() =>
                          setOutroData((prev) => ({
                            ...prev,
                            gradientIndex: index,
                          }))
                        }
                        style={[
                          styles.gradientPresetItem,
                          outroData.gradientIndex === index &&
                            styles.gradientPresetSelected,
                        ]}
                      >
                        <LinearGradient
                          colors={colors as [string, string]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.gradientPresetPreview}
                        />
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}

          {outroStyle !== "none" && (
            <View style={styles.outroBrandDetails}>
              <View style={styles.outroRangeHeader}>
                <Text style={styles.outroAssetLabel}>Contact & Address</Text>
                <Text style={styles.outroValueBadge}>
                  {outroData.contactTextSize}px
                </Text>
              </View>
              <TextInput
                value={outroData.contactText}
                onChangeText={(value) =>
                  setOutroData((prev) => ({ ...prev, contactText: value }))
                }
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                placeholder="123 Business Road, Suite 100&#10;Hyderabad, TG 500034"
                style={styles.outroTextInput}
              />
              <Slider
                minimumValue={15}
                maximumValue={60}
                step={1}
                value={outroData.contactTextSize}
                minimumTrackTintColor="#7c3aed"
                maximumTrackTintColor="#ddd6fe"
                thumbTintColor="#7c3aed"
                onValueChange={(value) =>
                  setOutroData((prev) => ({
                    ...prev,
                    contactTextSize: value,
                  }))
                }
              />

              <View style={styles.outroRangeHeader}>
                <Text style={styles.outroAssetLabel}>Social Handle</Text>
                <Text style={styles.outroValueBadge}>
                  {outroData.socialTextSize}px
                </Text>
              </View>
              <TextInput
                value={outroData.socialHandle}
                onChangeText={(value) =>
                  setOutroData((prev) => ({ ...prev, socialHandle: value }))
                }
                placeholder="@yourbrand"
                style={styles.outroTextInput}
              />
              <Slider
                minimumValue={15}
                maximumValue={60}
                step={1}
                value={outroData.socialTextSize}
                minimumTrackTintColor="#7c3aed"
                maximumTrackTintColor="#ddd6fe"
                thumbTintColor="#7c3aed"
                onValueChange={(value) =>
                  setOutroData((prev) => ({
                    ...prev,
                    socialTextSize: value,
                  }))
                }
              />
            </View>
          )}

          {outroStyle !== "none" && (
            <Text style={styles.outroHint}>Outro enabled · 5 seconds</Text>
          )}
        </View>
          </>
        )}
      </ScrollView>
      )}

      {mobileView === "edit" && (
        <View style={styles.editBottomBar}>
          <Pressable
            onPress={handleSaveDraft}
            disabled={isSavingDraft}
            style={styles.editSaveButton}
          >
            {isSavingDraft ? (
              <ActivityIndicator size="small" color="#7c3aed" />
            ) : profile?.plan_tier === "basic" && profile?.role !== "admin" ? (
              <Crown size={14} color="#f59e0b" />
            ) : (
              <FolderOpen size={14} color="#7c3aed" />
            )}
            <Text style={styles.editSaveButtonText}>
              {isSavingDraft
                ? "Saving..."
                : resolvedDraftId
                  ? "Update"
                  : "Save Draft"}
            </Text>
          </Pressable>

          <Pressable
            onPress={handlePreview}
            style={styles.editPreviewButton}
          >
            <LinearGradient
              pointerEvents="none"
              colors={["#9333ea", "#7c3aed", "#4f46e5"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
            <Film size={15} color="#FFFFFF" />
            <Text style={styles.editPreviewButtonText}>
              {hasUnappliedChanges ? "Preview Changes" : "Preview Video"}
            </Text>
            <ArrowRight size={15} color="#FFFFFF" />
          </Pressable>
        </View>
      )}

      <Modal
        visible={showEmptySlotPrompt}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEmptySlotPrompt(false)}
      >
        <View style={styles.promptBackdrop}>
          <View style={styles.promptCard}>
            <Text style={styles.promptTitle}>
              Fill remaining slots for preview?
            </Text>
            <Text style={styles.promptCopy}>
              Repeat your uploaded media across empty slots, or keep the template samples.
            </Text>
            <Pressable
              onPress={() => {
                applyPreview(true);
                setMobileView("preview");
              }}
              style={styles.promptPrimary}
            >
              <Text style={styles.promptPrimaryText}>Repeat & Preview</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                applyPreview(false);
                setMobileView("preview");
              }}
              style={styles.promptSecondary}
            >
              <Text style={styles.promptSecondaryText}>Use Template Samples</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={selectedVideoCount > 0}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedVideoCount(0)}
      >
        <View style={styles.unsupportedVideoBackdrop}>
          <View style={styles.unsupportedVideoCard}>
            <LinearGradient
              colors={["#fff7ed", "#fffbeb"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.unsupportedVideoHeader}
            >
              <View style={styles.unsupportedVideoIcon}>
                <Film size={23} color="#c2410c" />
                <View style={styles.unsupportedVideoAlertBadge}>
                  <AlertCircle size={13} color="#FFFFFF" />
                </View>
              </View>
              <Text style={styles.unsupportedVideoTitle}>
                Video clip{selectedVideoCount === 1 ? "" : "s"} selected
              </Text>
              <Text style={styles.unsupportedVideoSubtitle}>
                {selectedVideoCount} selected video
                {selectedVideoCount === 1 ? " is" : "s are"} kept. Video
                previews may be unstable on some devices.
              </Text>
            </LinearGradient>

            <View style={styles.unsupportedVideoBody}>
              <View style={styles.unsupportedVideoInfo}>
                <CheckCircle2 size={17} color="#059669" />
                <Text style={styles.unsupportedVideoInfoText}>
                  Your video clip will be added. If the preview freezes or
                  crashes, remove the clip and choose a photo instead.
                </Text>
              </View>
              <Pressable
                onPress={() => setSelectedVideoCount(0)}
                style={styles.unsupportedVideoButton}
              >
                <Text style={styles.unsupportedVideoButtonText}>Got it</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <MediaCropModal
        visible={cropSlotIndex !== null}
        uri={
          cropSlotIndex === null
            ? null
            : editorSlots.find((slot) => slot.slotIndex === cropSlotIndex)
                ?.media?.uri ?? null
        }
        slotNumber={(cropSlotIndex ?? 0) + 1}
        isLandscapeAutoPrompt={
          cropQueue[0]?.isLandscapeAutoPrompt ?? false
        }
        queueRemaining={Math.max(0, cropQueue.length - 1)}
        onClose={closeCropSlot}
        onApply={handleCropApplied}
      />

      <Modal
        visible={selectedSlotIndex !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedSlotIndex(null)}
      >
        <View style={styles.slotSheetBackdrop}>
          <View style={styles.slotSheet}>
            <View style={styles.slotSheetHandle} />
            <View style={styles.slotSheetHeader}>
              <View style={styles.slotSheetHeaderCopy}>
                {editorSlots.find(
                  (slot) => slot.slotIndex === selectedSlotIndex,
                )?.media?.type !== "video" && (
                  <Image
                    source={{
                      uri:
                        editorSlots.find(
                          (slot) => slot.slotIndex === selectedSlotIndex,
                        )?.media?.uri ??
                        resolveMediaUri(
                          template.defaultMedia[selectedSlotIndex ?? 0],
                        ) ??
                        "",
                    }}
                    style={styles.slotSheetPreview}
                    resizeMode="cover"
                  />
                )}
                <View>
                  <Text style={styles.slotSheetEyebrow}>
                    Slot {(selectedSlotIndex ?? 0) + 1} of {template.maxSlots}
                  </Text>
                  <Text style={styles.slotSheetTitle}>
                    {template.slotLabels[selectedSlotIndex ?? 0] ??
                      `Media Slot #${(selectedSlotIndex ?? 0) + 1}`}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setSelectedSlotIndex(null)}
                style={styles.slotSheetClose}
              >
                <X size={16} color="#64748b" />
              </Pressable>
            </View>

            <Text style={styles.slotSheetLabel}>Reorder Position</Text>
            <View style={styles.slotSheetButtonRow}>
              <Pressable
                disabled={(selectedSlotIndex ?? 0) <= 0}
                onPress={() => {
                  const fromIndex = editorSlots.findIndex(
                    (slot) => slot.slotIndex === selectedSlotIndex,
                  );
                  handleReorderMedia(fromIndex, fromIndex - 1);
                }}
                style={styles.slotSheetSecondaryButton}
              >
                <ChevronLeft size={15} color="#334155" />
                <Text style={styles.slotSheetSecondaryText}>Move Earlier</Text>
              </Pressable>
              <Pressable
                disabled={(selectedSlotIndex ?? 0) >= template.maxSlots - 1}
                onPress={() => {
                  const fromIndex = editorSlots.findIndex(
                    (slot) => slot.slotIndex === selectedSlotIndex,
                  );
                  handleReorderMedia(fromIndex, fromIndex + 1);
                }}
                style={styles.slotSheetSecondaryButton}
              >
                <Text style={styles.slotSheetSecondaryText}>Move Later</Text>
                <ChevronRight size={15} color="#334155" />
              </Pressable>
            </View>

            {selectedSlotMedia?.type === "video" && (
              <View style={styles.videoTrimSection}>
                <View style={styles.videoTrimLabelRow}>
                  <Text style={styles.slotSheetLabel}>Trim Video &amp; Audio</Text>
                  {trimDurationMs >= 200 && (
                    <Text style={styles.videoTrimTime}>
                      Selected: {formatTrimTime(selectedTrimEndMs - selectedTrimStartMs)} / {formatTrimTime(trimDurationMs)}
                    </Text>
                  )}
                </View>
                <Text style={styles.videoTrimHint}>
                  Slide Start &amp; End to pick which part of your video plays in preview and export.
                </Text>
                {trimDurationMs >= 200 ? (
                  <>
                    <View style={styles.videoTrimLabelRow}>
                      <Text style={styles.videoTrimLabel}>Start from</Text>
                      <Text style={styles.videoTrimTime}>
                        {formatTrimTime(selectedTrimStartMs)}
                      </Text>
                    </View>
                    <Slider
                      minimumValue={0}
                      maximumValue={trimDurationMs - 100}
                      step={100}
                      value={selectedTrimStartMs}
                      minimumTrackTintColor="#7c3aed"
                      maximumTrackTintColor="#e2e8f0"
                      thumbTintColor="#7c3aed"
                      onValueChange={(value) =>
                        handleVideoTrimChange(
                          selectedSlotIndex ?? 0,
                          "start",
                          value,
                        )
                      }
                    />
                    <View style={styles.videoTrimLabelRow}>
                      <Text style={styles.videoTrimLabel}>End at</Text>
                      <Text style={styles.videoTrimTime}>
                        {formatTrimTime(selectedTrimEndMs)}
                      </Text>
                    </View>
                    <Slider
                      minimumValue={selectedTrimStartMs + 100}
                      maximumValue={trimDurationMs}
                      step={100}
                      value={selectedTrimEndMs}
                      minimumTrackTintColor="#7c3aed"
                      maximumTrackTintColor="#e2e8f0"
                      thumbTintColor="#7c3aed"
                      onValueChange={(value) =>
                        handleVideoTrimChange(
                          selectedSlotIndex ?? 0,
                          "end",
                          value,
                        )
                      }
                    />
                    <Text style={styles.videoTrimHint}>
                      If a template cut is longer than this range, the selected
                      video portion loops.
                    </Text>
                    <Pressable
                      onPress={() =>
                        handleResetVideoTrim(selectedSlotIndex ?? 0)
                      }
                      style={styles.videoTrimResetButton}
                    >
                      <Text style={styles.videoTrimResetText}>
                        Reset trim
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <Text style={styles.videoTrimHint}>
                    Video duration is unavailable or too short to trim. Select
                    this clip again to load its duration.
                  </Text>
                )}
              </View>
            )}

            <View style={styles.slotSheetButtonRow}>
              <Pressable
                onPress={() => {
                  const index = selectedSlotIndex;
                  setSelectedSlotIndex(null);
                  if (index !== null) handlePickMedia(index);
                }}
                style={styles.slotSheetDarkButton}
              >
                <RefreshCw size={14} color="#FFFFFF" />
                <Text style={styles.slotSheetDarkText}>Replace</Text>
              </Pressable>
              {editorSlots.find(
                (slot) => slot.slotIndex === selectedSlotIndex,
              )?.media?.type === "image" && (
                <Pressable
                  onPress={() => {
                    const index = selectedSlotIndex;
                    setSelectedSlotIndex(null);
                    if (index !== null) openCropSlot(index);
                  }}
                  style={styles.slotSheetPrimaryButton}
                >
                  <Crop size={14} color="#FFFFFF" />
                  <Text style={styles.slotSheetPrimaryText}>Crop & Zoom</Text>
                </Pressable>
              )}
            </View>

            <Pressable
              onPress={() => {
                const index = selectedSlotIndex;
                setSelectedSlotIndex(null);
                if (index !== null) handleRemoveMedia(index);
              }}
              style={styles.slotSheetResetButton}
            >
              <Trash2 size={14} color="#b91c1c" />
              <Text style={styles.slotSheetResetText}>Reset to Default</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Fullscreen Preview Modal */}
      <Modal
        visible={showFullscreenPreview}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setShowFullscreenPreview(false)}
      >
        <SafeAreaView style={styles.fsScreen} edges={["top", "bottom"]}>
          <View style={styles.fsTopBar}>
            <Text style={styles.fsTitle} numberOfLines={1}>
              {template.title}
            </Text>
            <Pressable
              onPress={() => setShowFullscreenPreview(false)}
              style={styles.fsCloseBtn}
            >
              <X size={18} color="#ffffff" />
            </Pressable>
          </View>
          <View style={styles.fsStage}>
            <View style={styles.fsFrameWrap}>
              <TemplatePreview
                spec={spec}
                mediaUris={previewMediaUris}
                mediaTypes={previewMediaTypes}
                mediaTrimRanges={previewMediaTrimRanges}
                featureVideoUri={featureVideoUri}
                customAudioUri={customAudioUri}
                audioVolume={audioVolume}
                muteMusic={muteMusic}
                playing={playing && showFullscreenPreview}
                seekFrame={seekFrame}
                seekRequestId={seekRequestId}
                showSafeZones={showSafeZones}
                showOutroPreview={showOutroPreview}
                showWatermark={willShowWatermark}
                textValues={textValues}
                outroStyle={outroStyle}
                outroData={outroData}
                onFrameChange={setCurrentFrame}
              />
            </View>
          </View>
          <View style={styles.fsBottomBar}>
            <Pressable
              onPress={() => setPlaying((v) => !v)}
              style={styles.fsPlayBtn}
            >
              {playing ? (
                <Pause size={18} color="#09090b" />
              ) : (
                <Play size={18} color="#09090b" />
              )}
              <Text style={styles.fsPlayText}>
                {playing ? "Pause" : "Play Reel"}
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Resolution Switcher Modal */}
      <Modal
        visible={showResolutionModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setShowResolutionModal(false);
          setResolutionPickerForExport(false);
        }}
      >
        <View style={styles.promptBackdrop}>
          <View style={styles.resCard}>
            <View style={styles.resHeader}>
              <Text style={styles.resTitle}>Export Quality</Text>
              <Pressable
                onPress={() => {
                  setShowResolutionModal(false);
                  setResolutionPickerForExport(false);
                }}
              >
                <X size={18} color="#52525b" />
              </Pressable>
            </View>
            {RESOLUTION_OPTIONS.map((opt) => {
              const active = selectedResolution === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    setSelectedResolution(opt.id);
                    setShowResolutionModal(false);
                    if (resolutionPickerForExport) {
                      setResolutionPickerForExport(false);
                      void startExportFlow();
                    }
                  }}
                  style={[styles.resOption, active && styles.resOptionActive]}
                >
                  <View>
                    <Text style={styles.resOptionTitle}>
                      {opt.id.toUpperCase()} · {opt.width} × {opt.height} ({opt.label})
                    </Text>
                    <Text style={styles.resOptionDesc}>{opt.desc}</Text>
                  </View>
                  {active && <Check size={16} color="#7c3aed" />}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Mobile GPU Engine Info Modal */}
      <Modal
        visible={showGpuNoticeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGpuNoticeModal(false)}
      >
        <View style={styles.promptBackdrop}>
          <View style={styles.promptCard}>
            <Text style={styles.promptTitle}>On-Device GPU Rendering</Text>
            <Text style={styles.promptCopy}>
              Your reel is rendered locally on your phone GPU using Skia and
              hardware H.264 encoding — your photos never wait in a cloud render
              queue. Keep the app open during export.
            </Text>
            <Pressable
              onPress={() => setShowGpuNoticeModal(false)}
              style={styles.promptPrimary}
            >
              <Text style={styles.promptPrimaryText}>Got It</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Export Success Modal ("Video Downloaded!") */}
      <ExportProgressModal
        visible={isExporting}
        progress={exportProgress}
        resolution={selectedResolution.toUpperCase()}
        dimensions={`${selectedResolutionOption.width} × ${selectedResolutionOption.height}`}
        onCancel={handleCancelExport}
        cancelDisabled={!exportJobId}
      />

      <Modal
        visible={exportedFileModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setExportedFileModal(null)}
      >
        <View style={styles.promptBackdrop}>
          <View style={styles.exportSuccessCard}>
            <View style={styles.exportSuccessIcon}>
              <CheckCircle2 size={30} color="#059669" />
            </View>
            <Text style={styles.exportSuccessTitle}>Video Downloaded!</Text>
            <Text style={styles.exportSuccessSub}>
              Saved {exportedFileModal?.width}×{exportedFileModal?.height} MP4 (
              {exportedFileModal?.fileName}) using{" "}
              {exportedFileModal?.codec === "hevc"
                ? "H.265 / HEVC"
                : "H.264 / AVC"} at {exportedFileModal?.fps} FPS and{" "}
              {Math.round((exportedFileModal?.bitrate ?? 0) / 1000)} kbps,
              directly to your phone gallery.
            </Text>
            <View style={styles.exportSuccessActions}>
              <Pressable
                onPress={() => {
                  void Share.share({
                    message: `Just created "${template.title}" on ${EXPORT_CONTRACT.watermark.text}! ${EXPORT_CONTRACT.website}`,
                  });
                }}
                style={styles.exportShareBtn}
              >
                <Text style={styles.exportShareText}>Share App</Text>
              </Pressable>
              <Pressable
                onPress={() => setExportedFileModal(null)}
                style={styles.exportDoneBtn}
              >
                <Text style={styles.exportDoneText}>Done</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <AuthGateModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        templateTitle={template.title}
      />

      <WatermarkNoticeModal
        isOpen={watermarkModalOpen}
        onContinueWithWatermark={() => {
          setWatermarkModalOpen(false);
          showAudioExportOptions();
        }}
        onUpgrade={() => {
          setWatermarkModalOpen(false);
          setUpgradeReason("TOPUP");
          setUpgradeModalOpen(true);
        }}
        planTier={profile?.plan_tier || "basic"}
        watermarkedCredits={wmCreditsRemaining}
      />

      <TrendingExportModal
        isOpen={trendingModalOpen}
        onClose={() => setTrendingModalOpen(false)}
        audioName={template.audioName}
        isTrending={Boolean(
          template.isTrending || template.category === "Trends",
        )}
        onSelectExport={(audioSettings) => {
          setTrendingModalOpen(false);
          void runExport(audioSettings);
        }}
      />

      <UpgradeProModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        reason={upgradeReason}
        onSuccess={() => {
          void refreshProfile();
        }}
      />

      <SaveDraftModal
        isOpen={saveDraftModalOpen}
        onClose={() => setSaveDraftModalOpen(false)}
        templateTitle={template.title}
        activeDraftId={resolvedDraftId ?? null}
        initialDraftTitle={template.title}
        isSaving={isSavingDraft}
        saveProgress={saveDraftProgress}
        errorMsg={saveDraftError}
        savedNotice={saveDraftNotice}
        limitState={draftLimitState}
        onConfirmSave={confirmSaveDraft}
        onDeleteExistingDraft={async (id) => {
          await deleteDraft(id);
          setDraftLimitState((prev) =>
            prev
              ? {
                  ...prev,
                  drafts: prev.drafts.filter((d) => d.id !== id),
                }
              : null,
          );
        }}
      />

      <EditorOnboardingTour
        visible={showTourModal}
        onDismiss={() => setShowTourModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  previewOutroButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 18,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: "#0f172a",
  },
  previewOutroText: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#FFFFFF",
  },
  loadingText: {
    marginTop: 12,
    color: "#666666",
    fontSize: 14,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111111",
  },
  errorText: {
    marginTop: 8,
    color: "#666666",
    textAlign: "center",
  },
  backButton: {
    marginTop: 20,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#111111",
  },
  backButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  header: {
    height: 48,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  headerBack: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "#f1f5f9",
  },
  headerTitleWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: "900",
    color: "#0f172a",
  },
  headerProPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  headerProText: {
    fontSize: 8.5,
    fontWeight: "900",
    color: "#b45309",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  resolutionBadge: {
    height: 28,
    paddingHorizontal: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e9d5ff",
    backgroundColor: "#faf5ff",
  },
  resolutionText: {
    color: "#6d28d9",
    fontSize: 9.5,
    fontWeight: "900",
  },
  headerIconButton: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "#f1f5f9",
  },
  headerProfileButton: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
  },
  mobileViewTabs: {
    flexDirection: "row",
    gap: 4,
    marginHorizontal: 12,
    marginTop: 4,
    marginBottom: 8,
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.7)",
    backgroundColor: "#f1f5f9",
  },
  mobileViewTab: {
    flex: 1,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
  },
  mobileViewTabActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#0f172a",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  previewTabActive: {
    backgroundColor: "#7c3aed",
  },
  mobileViewTabText: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: "900",
  },
  mobileViewTabTextActive: {
    color: "#7c3aed",
  },
  previewTabTextActive: {
    color: "#FFFFFF",
  },
  unappliedDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#f43f5e",
    borderWidth: 1.5,
    borderColor: "#ffffff",
  },
  mediaCountFull: {
    backgroundColor: "#d1fae5",
    color: "#047857",
  },
  previewModeWrap: {
    flex: 1,
    flexDirection: "column",
    justifyContent: "space-between",
  },
  previewStageFull: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    justifyContent: "space-between",
  },
  previewCenterArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 0,
  },
  previewBottomSheet: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: 10,
    gap: 8,
  },
  resWarnBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  resWarnText: {
    flex: 1,
    fontSize: 10.5,
    fontWeight: "600",
    color: "#78350f",
  },
  resWarnBtn: {
    backgroundColor: "#d97706",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  resWarnBtnText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#ffffff",
  },
  creditStatusStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  creditStatusClean: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0",
  },
  creditStatusWm: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
  },
  creditStatusEmpty: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
  },
  creditStripLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flex: 1,
  },
  creditStripCleanText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#065f46",
  },
  creditStripBonusText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#047857",
  },
  creditStripWmText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    color: "#92400e",
  },
  creditStripWmLink: {
    fontSize: 10.5,
    fontWeight: "900",
    color: "#78350f",
    textDecorationLine: "underline",
  },
  previewBottomActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  exportGradientBtn: {
    minHeight: 44,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 13,
    overflow: "hidden",
    shadowColor: "#7c3aed",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  igOverlayBtnActive: {
    borderColor: "#f472b6",
    backgroundColor: "#ec4899",
  },
  editorTabs: {
    flexDirection: "row",
    paddingHorizontal: 0,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  editorTab: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  editorTabActive: {
    borderBottomColor: "#7c3aed",
  },
  editorTabText: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: "800",
  },
  editorTabTextActive: {
    color: "#6d28d9",
  },
  mediaCount: {
    overflow: "hidden",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "#f1f5f9",
    color: "#64748b",
    fontSize: 9,
    fontWeight: "900",
  },
  mediaCountActive: {
    backgroundColor: "#ede9fe",
    color: "#6d28d9",
  },
  bulkUploadButton: {
    minHeight: 42,
    position: "relative",
    overflow: "hidden",
    marginHorizontal: 0,
    marginTop: 12,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e9d5ff",
    backgroundColor: "#f5f3ff",
  },
  bulkUploadText: {
    color: "#6d28d9",
    fontSize: 12,
    fontWeight: "900",
  },
  pendingUpdateBanner: {
    marginHorizontal: 0,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd6fe",
    backgroundColor: "#f5f3ff",
  },
  pendingUpdateText: {
    flex: 1,
    color: "#4c1d95",
    fontSize: 10,
    fontWeight: "700",
  },
  pendingUpdateButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: "#7c3aed",
  },
  pendingUpdateButtonText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },
  mediaSlotUtilityButton: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
  },
  promptBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    padding: 16,
    backgroundColor: "rgba(2,6,23,0.7)",
  },
  promptCard: {
    width: "100%",
    padding: 20,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
  },
  promptTitle: {
    color: "#0f172a",
    fontSize: 16,
    fontWeight: "900",
  },
  promptCopy: {
    marginTop: 7,
    color: "#64748b",
    fontSize: 12,
    lineHeight: 18,
  },
  promptPrimary: {
    minHeight: 46,
    marginTop: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#7c3aed",
  },
  promptPrimaryText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  promptSecondary: {
    minHeight: 44,
    marginTop: 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
  },
  promptSecondaryText: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "800",
  },
  unsupportedVideoBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
    backgroundColor: "rgba(15,23,42,0.72)",
  },
  unsupportedVideoCard: {
    width: "100%",
    maxWidth: 380,
    overflow: "hidden",
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  unsupportedVideoHeader: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 20,
  },
  unsupportedVideoIcon: {
    width: 62,
    height: 62,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#fed7aa",
    backgroundColor: "rgba(255,255,255,0.85)",
  },
  unsupportedVideoAlertBadge: {
    position: "absolute",
    right: -5,
    bottom: -4,
    width: 23,
    height: 23,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    backgroundColor: "#ea580c",
  },
  unsupportedVideoTitle: {
    color: "#0f172a",
    fontSize: 19,
    fontWeight: "900",
    textAlign: "center",
  },
  unsupportedVideoSubtitle: {
    marginTop: 7,
    color: "#64748b",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  unsupportedVideoBody: {
    padding: 20,
    gap: 16,
  },
  unsupportedVideoInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    backgroundColor: "#ecfdf5",
  },
  unsupportedVideoInfoText: {
    flex: 1,
    color: "#065f46",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 17,
  },
  unsupportedVideoButton: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "#7c3aed",
  },
  unsupportedVideoButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  editBottomBar: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: "rgba(255,255,255,0.98)",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 8,
  },
  previewBottomBar: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: "rgba(255,255,255,0.98)",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  editSaveButton: {
    minHeight: 44,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#ddd6fe",
    backgroundColor: "#f5f3ff",
  },
  editSaveButtonText: {
    color: "#6d28d9",
    fontSize: 11,
    fontWeight: "900",
  },
  editExportButton: {
    minHeight: 44,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 13,
    backgroundColor: "#0f172a",
  },
  editExportButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  editActionDisabled: {
    opacity: 0.65,
  },
  editPreviewButton: {
    minHeight: 44,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
    borderRadius: 13,
    backgroundColor: "#6d28d9",
    shadowColor: "#7c3aed",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  editPreviewButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  enabledDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#10b981",
  },
  editorScroll: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 16,
  },
  editorEyebrow: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e9d5ff",
    backgroundColor: "#faf5ff",
    marginBottom: 9,
  },
  editorEyebrowText: {
    color: "#7c3aed",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.55,
  },
  textControlsSection: {
    marginBottom: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 18,
    backgroundColor: "#ffffff",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 8,
    elevation: 1,
  },
  textFieldsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  textField: {
    marginTop: 10,
  },
  textFieldThird: {
    width: "31.5%",
  },
  textFieldHalf: {
    width: "49%",
  },
  textFieldFullWidth: {
    width: "100%",
  },
  textFieldLabel: {
    marginBottom: 7,
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  textInput: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 11,
    backgroundColor: "#f8fafc",
    color: "#0f172a",
    fontSize: 13,
  },
  textInputAccent: {
    borderColor: "#fde68a",
    backgroundColor: "#fffbeb",
    color: "#b45309",
  },
  resetText: {
    color: "#7c3aed",
    fontSize: 12,
    fontWeight: "600",
  },
  templateSubtitle: {
    marginTop: 0,
    fontSize: 13,
    color: "#64748b",
  },
  previewContainer: {
    height: "96%",
    maxWidth: "88%",
    aspectRatio: 9 / 16,
    alignSelf: "center",
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "#000000",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  previewStage: {
    marginHorizontal: -14,
    marginTop: 0,
    marginBottom: 16,
    paddingTop: 18,
    paddingBottom: 12,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 6,
  },
  playerControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 12,
    paddingHorizontal: 12,
  },
  playButton: {
    width: 34,
    height: 34,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7c3aed",
    borderRadius: 17,
  },
  previewSlider: {
    flex: 1,
    minWidth: 48,
    height: 34,
  },
  timeCounter: {
    width: 49,
    flexShrink: 0,
    color: "#cbd5e1",
    fontSize: 8,
    fontWeight: "700",
    fontFamily: "monospace",
    textAlign: "center",
  },
  previewUtilityButton: {
    width: 30,
    height: 30,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.09)",
  },
  previewUtilityButtonActive: {
    borderColor: "#a78bfa",
    backgroundColor: "#7c3aed",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 12,
  },
  mediaHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  mediaPanelHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    gap: 8,
  },
  mediaPanelSubtitle: {
    color: "#94a3b8",
    fontSize: 9,
    marginTop: 2,
  },
  mediaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  mediaGridItem: {
    width: "23.5%",
    minWidth: 0,
  },
  mediaArtwork: {
    width: "100%",
    aspectRatio: 3 / 4,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 11,
    backgroundColor: "#e2e8f0",
  },
  mediaArtworkUploaded: {
    borderColor: "#a78bfa",
  },
  mediaArtworkEmpty: {
    borderColor: "#e2e8f0",
  },
  videoPlaceholder: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0f172a",
  },
  mediaSlotNumber: {
    position: "absolute",
    top: 4,
    left: 4,
    minWidth: 18,
    height: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 4,
    borderRadius: 5,
    backgroundColor: "rgba(2,6,23,0.78)",
  },
  mediaSlotNumberText: {
    color: "#FFFFFF",
    fontSize: 8,
    fontWeight: "900",
  },
  emptySlotOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.65)",
  },
  emptySlotIcon: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.96)",
  },
  emptySlotText: {
    color: "#334155",
    fontSize: 9,
    fontWeight: "900",
  },
  mediaSlotActions: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    padding: 4,
    backgroundColor: "rgba(15,23,42,0.86)",
  },
  mediaSlotCropButton: {
    minHeight: 25,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
    backgroundColor: "#7c3aed",
  },
  mediaUploadedBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#10b981",
  },
  mediaSlotEditButton: {
    flex: 1,
    minHeight: 25,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    borderRadius: 7,
    backgroundColor: "rgba(255,255,255,0.95)",
  },
  mediaSlotEditText: {
    color: "#0f172a",
    fontSize: 8,
    fontWeight: "900",
  },
  mediaSlotRemoveButton: {
    width: 25,
    height: 25,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
    backgroundColor: "#dc2626",
  },
  slotSheetBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(2,6,23,0.65)",
  },
  slotSheet: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: "#FFFFFF",
  },
  slotSheetHandle: {
    width: 40,
    height: 4,
    alignSelf: "center",
    borderRadius: 2,
    backgroundColor: "#e2e8f0",
  },
  slotSheetHeader: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  slotSheetHeaderCopy: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  slotSheetPreview: {
    width: 48,
    height: 64,
    borderRadius: 11,
    backgroundColor: "#e2e8f0",
  },
  slotSheetEyebrow: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#f5f3ff",
    color: "#6d28d9",
    fontSize: 9,
    fontWeight: "900",
  },
  slotSheetTitle: {
    marginTop: 5,
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "900",
  },
  slotSheetClose: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "#f1f5f9",
  },
  slotSheetLabel: {
    marginTop: 18,
    color: "#94a3b8",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  videoTrimSection: {
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "#f8fafc",
  },
  videoTrimLabelRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  videoTrimLabel: {
    color: "#475569",
    fontSize: 10,
    fontWeight: "800",
  },
  videoTrimTime: {
    color: "#6d28d9",
    fontSize: 11,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  videoTrimHint: {
    marginTop: 4,
    color: "#64748b",
    fontSize: 10,
    lineHeight: 15,
  },
  videoTrimResetButton: {
    minHeight: 32,
    marginTop: 6,
    alignSelf: "flex-end",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 9,
    backgroundColor: "#ede9fe",
  },
  videoTrimResetText: {
    color: "#6d28d9",
    fontSize: 10,
    fontWeight: "800",
  },
  slotSheetButtonRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  slotSheetSecondaryButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
  },
  slotSheetSecondaryText: {
    color: "#334155",
    fontSize: 11,
    fontWeight: "800",
  },
  slotSheetDarkButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    backgroundColor: "#0f172a",
  },
  slotSheetDarkText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },
  slotSheetPrimaryButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    backgroundColor: "#7c3aed",
  },
  slotSheetPrimaryText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },
  slotSheetResetButton: {
    minHeight: 44,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fecdd3",
    backgroundColor: "#fff1f2",
  },
  slotSheetResetText: {
    color: "#b91c1c",
    fontSize: 11,
    fontWeight: "900",
  },
  mediaSlotCaption: {
    marginTop: 4,
    color: "#475569",
    fontSize: 8,
    fontWeight: "700",
    textAlign: "center",
  },
  sectionIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f3ff",
    borderWidth: 1,
    borderColor: "#ede9fe",
  },
  outroHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: "#0f172a",
  },
  sectionCount: {
    fontSize: 10,
    color: "#64748b",
    fontWeight: "700",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: "#f1f5f9",
  },
  slot: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 15,
    backgroundColor: "#ffffff",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 5,
    elevation: 1,
  },
  slotNumber: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f3ff",
  },
  slotNumberText: {
    color: "#7c3aed",
    fontWeight: "900",
  },
  slotDetails: {
    flex: 1,
    marginLeft: 12,
  },
  slotTitle: {
    fontSize: 13,
    color: "#1e293b",
    fontWeight: "800",
  },
  slotDescription: {
    marginTop: 4,
    fontSize: 11,
    color: "#94a3b8",
  },
  slotStatus: {
    fontSize: 11,
    color: "#666666",
  },
  slotAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: "#7c3aed",
  },
  slotActionContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  slotActionText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },
  removeAction: {
    marginLeft: 4,
    paddingHorizontal: 7,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  removeActionText: {
    color: "#dc2626",
    fontSize: 9,
    fontWeight: "800",
  },
  outroSection: {
    marginTop: 8,
    padding: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  outroSectionLabel: {
    flex: 1,
    color: "#64748b",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  outroSectionLabelRow: {
    marginTop: 10,
    marginBottom: 6,
    flexDirection: "row",
    alignItems: "center",
  },
  outroDurationBadge: {
    color: "#7c3aed",
    backgroundColor: "#f5f3ff",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  outroAnimationSection: {
    marginTop: 16,
    padding: 14,
    backgroundColor: "#faf5ff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#ede9fe",
    gap: 12,
  },
  outroPanelTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  outroControlGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  outroControl: {
    width: "48%",
    gap: 6,
  },
  outroCompactOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  outroCompactOption: {
    width: "100%",
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
  },
  outroCompactOptionActive: {
    borderColor: "#7c3aed",
    backgroundColor: "#7c3aed",
  },
  outroCompactOptionText: {
    color: "#475569",
    fontSize: 9,
    fontWeight: "800",
  },
  outroCompactOptionTextActive: {
    color: "#FFFFFF",
  },
  outroRangeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  outroValueBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#e9d5ff",
    backgroundColor: "#FFFFFF",
    color: "#6d28d9",
    fontSize: 9,
    fontWeight: "900",
  },
  outroPositionButtons: {
    flexDirection: "row",
    gap: 5,
  },
  outroPositionButton: {
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
  },
  outroPositionButtonActive: {
    borderColor: "#7c3aed",
    backgroundColor: "#7c3aed",
  },
  outroPositionText: {
    color: "#475569",
    fontSize: 8,
    fontWeight: "800",
  },
  outroPositionTextActive: {
    color: "#FFFFFF",
  },
  outroAssetGrid: {
    marginTop: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  outroAssetControl: {
    width: "48%",
    gap: 6,
  },
  outroAssetLabel: {
    color: "#64748b",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  outroColorPanel: {
    minHeight: 150,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
  },
  outroColorSwatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: "transparent",
  },
  outroColorSwatchActive: {
    borderColor: "#7c3aed",
    transform: [{ scale: 1.1 }],
  },
  outroColorInput: {
    width: "100%",
    minHeight: 38,
    marginTop: 4,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    color: "#475569",
    fontSize: 10,
    fontWeight: "800",
    textAlign: "center",
  },
  outroGradientPanel: {
    minHeight: 150,
    padding: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#e2e8f0",
    backgroundColor: "#FFFFFF",
  },
  outroBrandDetails: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    gap: 8,
  },
  outroDetailsSection: {
    marginTop: 16,
    padding: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    gap: 10,
  },
  outroTextInput: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#111827",
    fontSize: 13,
    backgroundColor: "#FFFFFF",
  },
  outroUploadBox: {
    width: "100%",
    height: 150,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#cbd5e1",
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  outroLogoPreview: {
    width: "85%",
    height: "85%",
  },
  outroBackgroundPreview: {
    width: "100%",
    height: "100%",
  },
  outroUploadText: {
    color: "#64748b",
    fontSize: 9,
    fontWeight: "800",
  },
  outroRemoveText: {
    color: "#DC2626",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 6,
    marginBottom: 10,
  },
  colorPreviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  colorPreview: {
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
  },
  gradientPresetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  gradientPresetItem: {
    width: 58,
    height: 58,
    borderRadius: 12,
    padding: 3,
    borderWidth: 2,
    borderColor: "transparent",
    position: "relative",
  },
  gradientPresetSelected: {
    borderColor: "#6366F1",
  },
  gradientPresetPreview: {
    flex: 1,
    borderRadius: 8,
  },
  gradientSelectedText: {
    position: "absolute",
    right: 5,
    top: 3,
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
    textShadowColor: "#000000",
    textShadowRadius: 3,
  },
  outroSubTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6D28D9",
  },
  outroLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#4B5563",
    marginTop: 4,
  },
  outroOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  outroOption: {
    width: "31.5%",
    minHeight: 44,
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: APP_THEME.colors.premiumBorder,
    backgroundColor: "#FFFFFF",
  },
  outroOptionFullWidth: {
    width: "100%",
  },
  outroOptionActive: {
    backgroundColor: APP_THEME.colors.premiumPurple,
    borderColor: APP_THEME.colors.premiumPurple,
    shadowColor: APP_THEME.colors.premiumPurple,
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  outroOptionNone: {
    backgroundColor: APP_THEME.colors.premiumNoneBackground,
    borderColor: APP_THEME.colors.premiumNoneBorder,
  },
  outroOptionText: {
    color: APP_THEME.colors.premiumMuted,
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
  },
  outroOptionTextActive: {
    color: "#FFFFFF",
  },
  outroOptionNoneText: {
    color: APP_THEME.colors.premiumNone,
  },
  outroHint: {
    marginTop: 12,
    color: "#7C3AED",
    fontSize: 12,
    fontWeight: "600",
  },
  info: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#F6F6F6",
  },
  infoText: {
    fontSize: 12,
    lineHeight: 18,
    color: "#666666",
  },
  fullscreenCornerBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(9, 9, 11, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  previewStatusBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  gpuPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(139, 92, 246, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.3)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  gpuPillText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#ddd6fe",
  },
  creditPill: {
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.35)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  creditPillWm: {
    backgroundColor: "rgba(245, 158, 11, 0.16)",
    borderColor: "rgba(251, 191, 36, 0.35)",
  },
  creditPillCleanText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#6ee7b7",
  },
  creditPillWmText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#fde68a",
  },
  addOutroGridCard: {
    width: "23.5%",
    aspectRatio: 3 / 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#c084fc",
    backgroundColor: "#faf5ff",
    padding: 5,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  addOutroGridCardEnabled: {
    borderColor: "#34d399",
    backgroundColor: "#ecfdf5",
  },
  addOutroBadge: {
    position: "absolute",
    top: 4,
    left: 4,
    right: 4,
    backgroundColor: "#9333ea",
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    alignItems: "center",
  },
  addOutroBadgeEnabled: {
    backgroundColor: "#059669",
  },
  addOutroBadgeText: {
    fontSize: 7.5,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: 0.3,
  },
  addOutroIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
    marginBottom: 4,
  },
  addOutroLogoBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    padding: 3,
    marginTop: 14,
    marginBottom: 4,
  },
  addOutroTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  addOutroTitle: {
    fontSize: 9.5,
    fontWeight: "900",
    color: "#0f172a",
    textAlign: "center",
  },
  mediaGridHint: {
    marginTop: 10,
    fontSize: 10.5,
    color: "#94a3b8",
    textAlign: "center",
  },
  savedBrandCard: {
    backgroundColor: "rgba(255, 251, 235, 0.6)",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 16,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  savedBrandLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  savedBrandTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#0f172a",
  },
  savedBrandSub: {
    fontSize: 11,
    color: "#6d28d9",
    marginTop: 1,
  },
  savedBrandBtns: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  brandProBadge: {
    minWidth: 40,
    height: 20,
    paddingHorizontal: 7,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#facc15",
  },
  brandProBadgeText: {
    color: "#451a03",
    fontSize: 9,
    fontWeight: "900",
  },
  brandApplyBtn: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#c4b5fd",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  brandApplyBtnText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#5b21b6",
  },
  brandClearBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    alignItems: "center",
    justifyContent: "center",
  },
  brandSaveBtn: {
    backgroundColor: "#6d28d9",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  brandSaveBtnText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#ffffff",
  },
  brandNoticeText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#059669",
    marginBottom: 10,
  },
  fsScreen: {
    flex: 1,
    backgroundColor: "#09090b",
  },
  fsTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  fsTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    color: "#ffffff",
  },
  fsCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  fsStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  fsFrameWrap: {
    width: "100%",
    maxWidth: 340,
  },
  fsBottomBar: {
    padding: 16,
    alignItems: "center",
  },
  fsPlayBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ffffff",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
  },
  fsPlayText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#09090b",
  },
  resCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 18,
    gap: 10,
  },
  resHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  resTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#09090b",
  },
  resOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e4e4e7",
    backgroundColor: "#fafafa",
  },
  resOptionActive: {
    borderColor: "#7c3aed",
    backgroundColor: "#f5f3ff",
  },
  resOptionTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#09090b",
  },
  resOptionDesc: {
    fontSize: 11.5,
    color: "#71717a",
    marginTop: 1,
  },
  exportSuccessCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 22,
    alignItems: "center",
    gap: 10,
  },
  exportSuccessIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: "#d1fae5",
    alignItems: "center",
    justifyContent: "center",
  },
  exportSuccessTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#09090b",
  },
  exportSuccessSub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: "#52525b",
    textAlign: "center",
  },
  exportSuccessActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
    width: "100%",
  },
  exportShareBtn: {
    flex: 1,
    backgroundColor: "#f4f4f5",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  exportShareText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#18181b",
  },
  exportDoneBtn: {
    flex: 1,
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  exportDoneText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#ffffff",
  },
});
