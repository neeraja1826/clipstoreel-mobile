import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { subscribeCardPreview } from "./TemplateCard";
import { useFocusEffect } from "expo-router";
import {
  Animated as RNAnimated,
  Easing as RNEasing,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Reanimated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import {
  ArrowRight,
  Crown,
  Layers,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import VideoMediaLayer from "./editor/VideoMediaLayer";
import { resolveMediaUri } from "../services/media";
import type { TemplateItem } from "../types/template";

interface HeroThemeSpotlightProps {
  items: TemplateItem[];
  title: string;
  subtitle: string;
  badgeText: string;
  primaryColor: string;
  secondaryColor: string;
  cycleSeconds?: number;
  ambientIntensity?: string;
  onPressTheme: () => void;
  onSelectTemplate: (item: TemplateItem) => void;
}

const CARD_W = 154;
const CARD_H = 264;

function getContrastTextColor(hex: string): string {
  const cleaned = hex.replace("#", "");
  if (cleaned.length !== 6) return "#FFFFFF";
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#020617" : "#FFFFFF";
}

function getWrappedDelta(index: number, pos: number, total: number): number {
  "worklet";
  if (total <= 1) return 0;
  let d = (index - pos) % total;
  if (d < 0) d += total;
  if (d > total / 2) d -= total;
  return d;
}

interface DeckCardProps {
  item: TemplateItem;
  index: number;
  total: number;
  pos: SharedValue<number>;
  isCenter: boolean;
  delayElapsed: boolean;
  isVideoReady: boolean;
  onVideoReady: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  primaryColor: string;
  secondaryColor: string;
  badgeText: string;
  badgeTextColor: string;
  onPressCenter: () => void;
  onBringToFront: () => void;
}

const DeckCard: React.FC<DeckCardProps> = ({
  item,
  index,
  total,
  pos,
  isCenter,
  delayElapsed,
  isVideoReady,
  onVideoReady,
  isMuted,
  onToggleMute,
  primaryColor,
  secondaryColor,
  badgeText,
  badgeTextColor,
  onPressCenter,
  onBringToFront,
}) => {
  const previewUri = resolveMediaUri(item.previewVideo);

  const animatedStyle = useAnimatedStyle(() => {
    "worklet";
    const d = getWrappedDelta(index, pos.value, total);
    const absD = Math.abs(d);

    const translateX = interpolate(
      d,
      [-2.5, -2, -1, 0, 1, 2, 2.5],
      [-138, -120, -70, 0, 70, 120, 138],
      Extrapolation.CLAMP,
    );

    const scale = interpolate(
      absD,
      [0, 1, 2, 2.6],
      [1, 0.89, 0.78, 0.68],
      Extrapolation.CLAMP,
    );

    const opacity = interpolate(
      absD,
      [0, 1, 2, 2.45],
      [1, 0.97, 0.9, 0],
      Extrapolation.CLAMP,
    );

    const zIndex = 100 - Math.round(absD * 25);

    return {
      opacity,
      zIndex,
      transform: [{ translateX }, { scale }],
    };
  }, [index, total]);

  return (
    <Reanimated.View
      style={[styles.cardSlot, animatedStyle]}
      pointerEvents="box-none"
    >
      {isCenter && !!badgeText && (
        <LinearGradient
          pointerEvents="none"
          colors={[primaryColor, secondaryColor]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.floatingThemeBadge}
        >
          <Sparkles size={10} color={badgeTextColor} />
          <Text
            style={[styles.floatingThemeBadgeText, { color: badgeTextColor }]}
          >
            {badgeText}
          </Text>
        </LinearGradient>
      )}

      <Pressable
        onPress={isCenter ? onPressCenter : onBringToFront}
        style={[
          styles.cardShell,
          isCenter
            ? [
                styles.cardShellActive,
                { borderColor: primaryColor, shadowColor: primaryColor },
              ]
            : styles.cardShellSide,
        ]}
      >
        <Image
          source={{ uri: resolveMediaUri(item.thumbnail) ?? item.thumbnail }}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: isCenter && delayElapsed && isVideoReady ? 0 : 1,
            },
          ]}
          resizeMode="cover"
        />

        {isCenter && delayElapsed && previewUri && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <VideoMediaLayer
              uri={previewUri}
              playing
              muted={isMuted}
              onReady={onVideoReady}
            />
          </View>
        )}

        {!isCenter && <View style={styles.sideScrim} pointerEvents="none" />}

        <View style={styles.cutsPill}>
          <View style={[styles.cutsDot, { backgroundColor: primaryColor }]} />
          <Text style={styles.cutsText}>{item.cutsCount} Cuts</Text>
        </View>

        {item.isPremium && (
          <LinearGradient
            colors={["#fbbf24", "#facc15"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.proPill}
          >
            <Crown size={8} color="#020617" fill="#020617" />
            <Text style={styles.proText}>PRO</Text>
          </LinearGradient>
        )}

        {isCenter && previewUri && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            style={styles.muteButton}
          >
            {isMuted ? (
              <VolumeX size={12} color="#FFFFFF" />
            ) : (
              <Volume2 size={12} color="#34d399" />
            )}
          </Pressable>
        )}
      </Pressable>
    </Reanimated.View>
  );
};

export const HeroThemeSpotlight: React.FC<HeroThemeSpotlightProps> = ({
  items,
  title,
  subtitle,
  badgeText,
  primaryColor,
  secondaryColor,
  cycleSeconds = 3.5,
  ambientIntensity = "medium",
  onPressTheme,
  onSelectTemplate,
}) => {
  const [step, setStep] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    return subscribeCardPreview((activeId) => {
      if (activeId !== null) {
        setIsMuted(true);
      }
    });
  }, []);
  const [delayElapsed, setDelayElapsed] = useState(false);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isScreenFocused, setIsScreenFocused] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => {
        setIsScreenFocused(false);
        setIsVideoReady(false);
      };
    }, []),
  );

  const pos = useSharedValue(0);
  const progressAnim = useRef(new RNAnimated.Value(0)).current;
  const dragStartPosRef = useRef(0);
  const stepRef = useRef(0);

  const cycleMs = Math.max(
    2000,
    Math.min(10000, Math.round(Number(cycleSeconds || 3.5) * 1000)),
  );

  const total = items.length;
  const currentIndex = total > 0 ? ((step % total) + total) % total : 0;

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  const animateToStep = (nextStep: number) => {
    setStep(nextStep);
    stepRef.current = nextStep;
    pos.value = withTiming(nextStep, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  };

  // Hold thumbnail for 1s after centering before starting video preview (matches web)
  useEffect(() => {
    setDelayElapsed(false);
    setIsVideoReady(false);
    const t = setTimeout(() => setDelayElapsed(true), 1000);
    return () => clearTimeout(t);
  }, [currentIndex, total]);

  useEffect(() => {
    if (total < 2) {
      progressAnim.setValue(1);
      return;
    }
    if (isDragging) {
      progressAnim.stopAnimation();
      return;
    }

    progressAnim.setValue(0);
    const anim = RNAnimated.timing(progressAnim, {
      toValue: 1,
      duration: cycleMs,
      easing: RNEasing.linear,
      useNativeDriver: false,
    });

    anim.start(({ finished }) => {
      if (finished) {
        animateToStep(stepRef.current + 1);
      }
    });

    return () => anim.stop();
  }, [step, total, cycleMs, isDragging, progressAnim]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) =>
          total > 1 && Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 0.8,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          setIsDragging(true);
          dragStartPosRef.current = stepRef.current;
          pos.value = stepRef.current;
        },
        onPanResponderMove: (_e, g) => {
          pos.value = dragStartPosRef.current - g.dx / 140;
        },
        onPanResponderRelease: (_e, g) => {
          setIsDragging(false);
          let target = Math.round(pos.value);
          if (target === dragStartPosRef.current) {
            if (g.vx < -0.35 || g.dx < -32) {
              target = dragStartPosRef.current + 1;
            } else if (g.vx > 0.35 || g.dx > 32) {
              target = dragStartPosRef.current - 1;
            }
          }
          setStep(target);
          stepRef.current = target;
          pos.value = withSpring(target, {
            damping: 24,
            stiffness: 220,
            mass: 0.7,
          });
        },
        onPanResponderTerminate: () => {
          setIsDragging(false);
          const target = Math.round(pos.value);
          setStep(target);
          stepRef.current = target;
          pos.value = withSpring(target, {
            damping: 20,
            stiffness: 190,
          });
        },
      }),
    [total, pos],
  );

  if (total === 0) return null;

  const mainItem = items[currentIndex];
  const badgeTextColor = getContrastTextColor(primaryColor);
  const waveOpacity =
    ambientIntensity === "vivid"
      ? 0.42
      : ambientIntensity === "subtle"
        ? 0.16
        : 0.28;

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.root}>
      {/* Stepped Cascading Deck Carousel Stage (matches uploaded reference layout) */}
      <View style={styles.stage} {...panResponder.panHandlers}>
        {/* Silk Wave SVG Backdrop */}
        <Svg
          viewBox="0 0 760 340"
          fill="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: Math.min(1, waveOpacity * 2.2) },
          ]}
          pointerEvents="none"
        >
          <Defs>
            <SvgLinearGradient
              id="fanWaveGrad"
              x1="0%"
              y1="50%"
              x2="100%"
              y2="50%"
            >
              <Stop offset="0%" stopColor={primaryColor} stopOpacity="0.06" />
              <Stop offset="30%" stopColor={primaryColor} stopOpacity="0.34" />
              <Stop
                offset="70%"
                stopColor={secondaryColor}
                stopOpacity="0.32"
              />
              <Stop
                offset="100%"
                stopColor={secondaryColor}
                stopOpacity="0.06"
              />
            </SvgLinearGradient>
          </Defs>
          <Path
            d="M 20 190 C 130 50, 250 30, 380 120 C 510 210, 620 40, 740 165"
            stroke="url(#fanWaveGrad)"
            strokeWidth={36}
            strokeLinecap="round"
          />
          <Path
            d="M 40 235 C 170 110, 280 250, 410 140 C 540 30, 640 185, 730 130"
            stroke="url(#fanWaveGrad)"
            strokeWidth={16}
            strokeLinecap="round"
          />
        </Svg>

        {items.map((item, idx) => {
          const d = getWrappedDelta(idx, currentIndex, total);
          const isCenter = idx === currentIndex;
          return (
            <DeckCard
              key={item.id}
              item={item}
              index={idx}
              total={total}
              pos={pos}
              isCenter={isCenter}
              delayElapsed={delayElapsed && isScreenFocused}
              isVideoReady={isVideoReady}
              onVideoReady={() => setIsVideoReady(true)}
              isMuted={isMuted}
              onToggleMute={() => setIsMuted((m) => !m)}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              badgeText={badgeText}
              badgeTextColor={badgeTextColor}
              onPressCenter={() => onSelectTemplate(item)}
              onBringToFront={() => animateToStep(step + d)}
            />
          );
        })}
      </View>

      {/* Floating White Theme Info Bar */}
      <Pressable
        onPress={onPressTheme}
        style={({ pressed }) => [
          styles.infoBar,
          pressed && styles.infoBarPressed,
        ]}
      >
        <View style={styles.infoBarTopRow}>
          <View style={styles.infoBarLeft}>
            <View
              style={[
                styles.infoBarIcon,
                {
                  backgroundColor: `${primaryColor}16`,
                  borderColor: `${primaryColor}38`,
                },
              ]}
            >
              <Layers size={16} color={primaryColor} />
            </View>
            <View style={styles.infoBarTitles}>
              <Text style={styles.infoBarTitle} numberOfLines={1}>
                {title || "Featured Theme"}
              </Text>
              <Text
                style={[styles.infoBarBadge, { color: primaryColor }]}
                numberOfLines={1}
              >
                {badgeText || "FEATURED DROP"}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.infoBarArrow,
              { backgroundColor: `${primaryColor}18` },
            ]}
          >
            <ArrowRight size={15} color={primaryColor} />
          </View>
        </View>

        {!!(subtitle || mainItem.subtitle) && (
          <Text style={styles.infoBarSubtitle} numberOfLines={2}>
            {subtitle || mainItem.subtitle}
          </Text>
        )}

        <View style={styles.progressTrack}>
          <RNAnimated.View
            style={[styles.progressFillWrap, { width: progressWidth }]}
          >
            <LinearGradient
              colors={[primaryColor, secondaryColor]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </RNAnimated.View>
        </View>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    width: "100%",
    marginTop: 4,
  },
  stage: {
    height: CARD_H + 18,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  cardSlot: {
    position: "absolute",
    width: CARD_W,
    height: CARD_H,
  },
  cardShell: {
    width: "100%",
    height: "100%",
    borderRadius: 20,
    backgroundColor: "#020617",
    overflow: "hidden",
  },
  cardShellActive: {
    borderWidth: 2,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.38,
    shadowRadius: 20,
    elevation: 12,
  },
  cardShellSide: {
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.85)",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  sideScrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(2, 6, 23, 0.14)",
  },
  floatingThemeBadge: {
    position: "absolute",
    top: -11,
    right: 6,
    zIndex: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  floatingThemeBadgeText: {
    fontSize: 8.5,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  cutsPill: {
    position: "absolute",
    top: 8,
    left: 8,
    zIndex: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
  },
  cutsDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  cutsText: {
    color: "#0f172a",
    fontSize: 9,
    fontWeight: "800",
  },
  proPill: {
    position: "absolute",
    top: 32,
    left: 8,
    zIndex: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  proText: {
    color: "#020617",
    fontSize: 8,
    fontWeight: "900",
  },
  muteButton: {
    position: "absolute",
    bottom: 8,
    right: 8,
    zIndex: 30,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.68)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  infoBar: {
    marginTop: 4,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.85)",
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    overflow: "hidden",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 4,
  },
  infoBarPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.99 }],
  },
  infoBarTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  infoBarLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  infoBarIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  infoBarTitles: {
    flex: 1,
  },
  infoBarTitle: {
    color: "#020617",
    fontSize: 13.5,
    fontWeight: "900",
    letterSpacing: -0.2,
  },
  infoBarBadge: {
    fontSize: 9,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 1,
  },
  infoBarArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  infoBarSubtitle: {
    color: "#64748b",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 7,
  },
  progressTrack: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 3.5,
    backgroundColor: "#e2e8f0",
  },
  progressFillWrap: {
    height: "100%",
    overflow: "hidden",
  },
});
