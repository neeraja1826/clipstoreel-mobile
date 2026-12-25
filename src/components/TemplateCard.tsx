import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import {
  Crown,
  Film,
  ImageIcon,
  Layers3,
  Music,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import VideoMediaLayer from "./editor/VideoMediaLayer";
import { resolveMediaUri } from "../services/media";
import type { TemplateItem } from "../types/template";
import { useFocusEffect } from "expo-router";

// Shared global tracker so only one card previews at a time
let activePreviewTemplateId: string | null = null;
const previewListeners = new Set<(id: string | null) => void>();

export function setGlobalCardPreview(id: string | null) {
  if (activePreviewTemplateId === id) return;
  activePreviewTemplateId = id;
  previewListeners.forEach((fn) => fn(id));
}

export function useStopCardPreviewOnScroll() {
  const lastScrollYRef = useRef<number | null>(null);

  const onScrollBeginDrag = useCallback(() => {
    setGlobalCardPreview(null);
  }, []);

  const onScroll = useCallback(
    (e: { nativeEvent: { contentOffset: { y: number } } }) => {
      const y = e.nativeEvent.contentOffset.y;
      const prev = lastScrollYRef.current;
      lastScrollYRef.current = y;
      if (activePreviewTemplateId && prev !== null && Math.abs(y - prev) > 8) {
        setGlobalCardPreview(null);
      }
    },
    [],
  );

  return {
    onScrollBeginDrag,
    onScroll,
    scrollEventThrottle: 32,
  } as const;
}

interface TemplateCardProps {
  item: TemplateItem;
  variant?: "trending" | "featured";
  compactMobile?: boolean;
  fullWidth?: boolean;
  onPress: () => void;
}

export function subscribeCardPreview(listener: (activeId: string | null) => void) {
  previewListeners.add(listener);
  return () => {
    previewListeners.delete(listener);
  };
}

export const TemplateCard: React.FC<TemplateCardProps> = ({
  item,
  variant = "featured",
  compactMobile = false,
  fullWidth = false,
  onPress,
}) => {
  const isTrending = variant === "trending";
  const isPremium = Boolean(item.isPremium);
  const instanceId = useId();
  const gradId = `playGrad-${instanceId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [previewMuted, setPreviewMuted] = useState(true);
  const thumbnailUri = resolveMediaUri(item.thumbnail) ?? item.thumbnail;
  const previewUri = resolveMediaUri(item.previewVideo);

  useEffect(() => {
    const listener = (activeId: string | null) => {
      const active = activeId === instanceId;
      setIsPreviewing(active);
      if (!active) setIsVideoReady(false);
    };
    previewListeners.add(listener);
    return () => {
      previewListeners.delete(listener);
      if (activePreviewTemplateId === instanceId) {
        setGlobalCardPreview(null);
      }
    };
  }, [instanceId]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (activePreviewTemplateId === instanceId) {
          setGlobalCardPreview(null);
        }
      };
    }, [instanceId])
  );

  const cutsColor = isTrending ? "#fda4af" : "#d8b4fe";
  const mediaIconColor = isTrending ? "#e11d48" : "#7c3aed";
  const activeRingStyle = isPreviewing
    ? isPremium
      ? styles.ringPremium
      : isTrending
        ? styles.ringTrending
        : styles.ringFeatured
    : null;

  const handleCardPress = () => {
    if (!previewUri || isPreviewing) {
      setGlobalCardPreview(null);
      onPress();
      return;
    }
    setPreviewMuted(false);
    setGlobalCardPreview(instanceId);
  };

  return (
    <Pressable
      onPress={handleCardPress}
      delayLongPress={160}
      onLongPress={() => {
        if (previewUri && !isPreviewing) {
          setPreviewMuted(true);
          setGlobalCardPreview(instanceId);
        }
      }}
      style={({ pressed }) => [
        styles.card,
        compactMobile ? styles.cardCompact : styles.cardGallery,
        fullWidth && styles.cardFullWidth,
        activeRingStyle,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.artwork}>
        <Image
          source={{ uri: thumbnailUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />

        {isPreviewing && previewUri && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <VideoMediaLayer
              uri={previewUri}
              playing
              muted={previewMuted}
              onReady={() => setIsVideoReady(true)}
              preferExpoVideo
            />
          </View>
        )}

        <LinearGradient
          pointerEvents="none"
          colors={["transparent", "rgba(0,0,0,0.45)", "rgba(0,0,0,0.90)"]}
          locations={[0.35, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />

        {/* Centered Frosted Circular Pink-to-Violet Gradient Play Button (hidden while playing) */}
        {!!previewUri && !isPreviewing && (
          <View
            pointerEvents="none"
            style={[
              styles.centerPlayCircle,
              compactMobile ? styles.centerPlayCompact : styles.centerPlayGallery,
            ]}
          >
            <Svg
              width={compactMobile ? 20 : 25}
              height={compactMobile ? 20 : 25}
              viewBox="0 0 24 24"
            >
              <Defs>
                <SvgLinearGradient
                  id={gradId}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <Stop offset="0%" stopColor="#ff008c" />
                  <Stop offset="50%" stopColor="#9c27ff" />
                  <Stop offset="100%" stopColor="#5200ff" />
                </SvgLinearGradient>
              </Defs>
              <Path
                d="M6.8 4.4C6.8 3.15 8.18 2.4 9.25 3.06L19.45 9.35C20.48 9.98 20.48 11.48 19.45 12.11L9.25 18.4C8.18 19.06 6.8 18.3 6.8 17.05V4.4Z"
                fill={`url(#${gradId})`}
                transform="translate(0, 1.3)"
              />
            </Svg>
          </View>
        )}

        {/* Top-Left: BPM Pill (gallery only) + PRO Badge + Live Preview Pill */}
        <View
          style={[
            styles.topLeftStack,
            compactMobile ? styles.topLeftCompact : styles.topLeftGallery,
          ]}
        >
          {!compactMobile && (
            <View style={styles.bpmPill}>
              <Music size={10} color={isTrending ? "#e11d48" : "#7c3aed"} />
              <Text style={styles.bpmText}>{item.bpm}</Text>
            </View>
          )}

          {isPremium && (
            <LinearGradient
              colors={["#fbbf24", "#facc15", "#f59e0b"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[
                styles.proPill,
                compactMobile && styles.proPillCompact,
              ]}
            >
              <Crown
                size={compactMobile ? 8 : 9}
                color="#020617"
                fill="#020617"
              />
              <Text
                style={[
                  styles.proPillText,
                  compactMobile && styles.proPillTextCompact,
                ]}
              >
                PRO
              </Text>
            </LinearGradient>
          )}

          {isPreviewing && (
            <View style={styles.playingPill}>
              {isVideoReady ? (
                <>
                  <View style={styles.playingDot} />
                  <Text style={styles.playingText}>Playing</Text>
                </>
              ) : (
                <>
                  <ActivityIndicator size={9} color="#FFFFFF" />
                  <Text style={styles.playingText}>Loading</Text>
                </>
              )}
            </View>
          )}
        </View>

        {/* Top-Right: Duration Badge + Sound Mute/Unmute Toggle */}
        <View
          style={[
            styles.topRightStack,
            compactMobile ? styles.topRightCompact : styles.topRightGallery,
          ]}
        >
          <View style={styles.durationPill}>
            <Text
              style={[
                styles.durationText,
                compactMobile && styles.durationTextCompact,
              ]}
            >
              {item.duration}
            </Text>
          </View>

          {!!previewUri && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                setPreviewMuted((m) => !m);
              }}
              hitSlop={6}
              accessibilityLabel={
                previewMuted ? "Unmute template preview" : "Mute template preview"
              }
              style={[
                styles.soundButton,
                compactMobile && styles.soundButtonCompact,
              ]}
            >
              {previewMuted ? (
                <VolumeX
                  size={compactMobile ? 11 : 13}
                  color="#cbd5e1"
                />
              ) : (
                <Volume2
                  size={compactMobile ? 11 : 13}
                  color="#34d399"
                />
              )}
            </Pressable>
          )}
        </View>

        {/* Bottom Artwork Caption */}
        <View
          style={[
            styles.artworkFooter,
            compactMobile ? styles.artworkFooterCompact : styles.artworkFooterGallery,
          ]}
        >
          <Text
            style={[
              styles.cutsText,
              { color: cutsColor },
              compactMobile && styles.cutsTextCompact,
            ]}
            numberOfLines={1}
          >
            {item.cutsCount} Cuts
          </Text>
          <Text
            style={[
              styles.titleText,
              compactMobile && styles.titleTextCompact,
            ]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
        </View>
      </View>

      {/* Card Footer */}
      <View
        style={[
          styles.footer,
          compactMobile ? styles.footerCompact : styles.footerGallery,
        ]}
      >
        {!compactMobile && (
          <View style={styles.subtitleBlock}>
            <Text style={styles.subtitleText} numberOfLines={1}>
              {item.subtitle}
            </Text>
            <Text style={styles.audioNameText} numberOfLines={1}>
              {item.audioName}
            </Text>
          </View>
        )}

        <View
          style={[
            styles.mediaPill,
            isTrending ? styles.mediaPillTrending : styles.mediaPillFeatured,
            compactMobile && styles.mediaPillCompact,
          ]}
        >
          {item.mediaType === "videos" ? (
            <Film size={11} color={mediaIconColor} />
          ) : item.mediaType === "mixed" ? (
            <Layers3 size={11} color={mediaIconColor} />
          ) : (
            <ImageIcon size={11} color={mediaIconColor} />
          )}
          <Text
            style={[
              styles.mediaPillText,
              isTrending ? styles.mediaTextTrending : styles.mediaTextFeatured,
              compactMobile && styles.mediaPillTextCompact,
            ]}
            numberOfLines={1}
          >
            {item.requiredMediaLabel}
          </Text>
        </View>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            setGlobalCardPreview(null);
            onPress();
          }}
          style={({ pressed }) => [{ width: "100%" }, pressed && { opacity: 0.9 }]}
        >
          <LinearGradient
            colors={
              isPremium
                ? ["#f59e0b", "#f97316", "#f43f5e"]
                : ["#9333ea", "#4f46e5", "#7c3aed"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.ctaButton}
          >
            {isPremium && (
              <Crown size={compactMobile ? 10 : 12} color="#FFFFFF" />
            )}
            <Text
              style={[
                styles.ctaText,
                compactMobile && styles.ctaTextCompact,
              ]}
            >
              {compactMobile
                ? isPremium
                  ? "Use Pro"
                  : "Use"
                : isPremium
                  ? "Use Pro Template"
                  : "Use Template"}
            </Text>
          </LinearGradient>
        </Pressable>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.9)",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cardCompact: {
    width: "31.8%",
    marginBottom: 10,
  },
  cardGallery: {
    width: "48.2%",
    marginBottom: 12,
  },
  cardFullWidth: {
    width: "100%",
    marginBottom: 0,
  },
  ringPremium: {
    borderColor: "#fbbf24",
    borderWidth: 2,
    transform: [{ scale: 1.03 }],
    elevation: 6,
  },
  ringTrending: {
    borderColor: "#fb7185",
    borderWidth: 2,
    transform: [{ scale: 1.03 }],
    elevation: 6,
  },
  ringFeatured: {
    borderColor: "#a855f7",
    borderWidth: 2,
    transform: [{ scale: 1.03 }],
    elevation: 6,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.98 }],
  },
  artwork: {
    width: "100%",
    aspectRatio: 9 / 13.5,
    overflow: "hidden",
    backgroundColor: "#0f172a",
    justifyContent: "center",
    alignItems: "center",
  },
  centerPlayCircle: {
    zIndex: 25,
    borderRadius: 999,
    backgroundColor: "rgba(15, 23, 42, 0.34)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.68)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  centerPlayCompact: {
    width: 38,
    height: 38,
  },
  centerPlayGallery: {
    width: 46,
    height: 46,
  },
  centerPlayActive: {
    backgroundColor: "rgba(15, 23, 42, 0.62)",
    borderColor: "rgba(255, 255, 255, 0.9)",
  },
  topLeftStack: {
    position: "absolute",
    alignItems: "flex-start",
    gap: 4,
  },
  topLeftCompact: { top: 5, left: 5 },
  topLeftGallery: { top: 7, left: 7 },
  bpmPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
  },
  bpmText: {
    color: "#1e293b",
    fontSize: 8.5,
    fontWeight: "800",
  },
  proPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(253,230,138,0.8)",
  },
  proPillCompact: {
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  proPillText: {
    color: "#020617",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  proPillTextCompact: {
    fontSize: 7,
  },
  playingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.8)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  playingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#34d399",
  },
  playingText: {
    color: "#FFFFFF",
    fontSize: 8.5,
    fontWeight: "800",
  },
  topRightStack: {
    position: "absolute",
    alignItems: "flex-end",
    gap: 5,
    zIndex: 25,
  },
  durationPill: {
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  topRightCompact: { top: 5, right: 5 },
  topRightGallery: { top: 7, right: 7 },
  soundButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(0,0,0,0.68)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  soundButtonCompact: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  durationText: {
    color: "#FFFFFF",
    fontSize: 8.5,
    fontWeight: "800",
  },
  durationTextCompact: {
    fontSize: 7.5,
  },
  artworkFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  artworkFooterCompact: { paddingHorizontal: 6, paddingBottom: 6 },
  artworkFooterGallery: { paddingHorizontal: 9, paddingBottom: 8 },
  cutsText: {
    fontSize: 8.5,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  cutsTextCompact: { fontSize: 7.5 },
  titleText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "800",
    marginTop: 1,
  },
  titleTextCompact: {
    fontSize: 10,
  },
  footer: {
    backgroundColor: "#FFFFFF",
  },
  footerCompact: {
    padding: 6,
    gap: 5,
  },
  footerGallery: {
    padding: 8,
    gap: 6,
  },
  subtitleBlock: {
    gap: 1,
  },
  subtitleText: {
    color: "#1e293b",
    fontSize: 10.5,
    fontWeight: "800",
  },
  audioNameText: {
    color: "#94a3b8",
    fontSize: 9,
    fontFamily: "monospace",
  },
  mediaPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  mediaPillCompact: {
    paddingHorizontal: 4,
  },
  mediaPillTrending: {
    backgroundColor: "#fff1f2",
    borderColor: "rgba(254,205,211,0.9)",
  },
  mediaPillFeatured: {
    backgroundColor: "#faf5ff",
    borderColor: "rgba(233,213,255,0.9)",
  },
  mediaPillText: {
    fontSize: 10.5,
    fontWeight: "800",
    flexShrink: 1,
  },
  mediaPillTextCompact: {
    fontSize: 9.5,
  },
  mediaTextTrending: { color: "#881337" },
  mediaTextFeatured: { color: "#581c87" },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 7,
    borderRadius: 9,
  },
  ctaText: {
    color: "#FFFFFF",
    fontSize: 10.5,
    fontWeight: "800",
  },
  ctaTextCompact: {
    fontSize: 9.5,
  },
});
