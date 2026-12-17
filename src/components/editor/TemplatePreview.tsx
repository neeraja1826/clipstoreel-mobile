import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, View, Text } from "react-native";
import { Canvas } from "@shopify/react-native-skia";
import {
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { LinearGradient } from "expo-linear-gradient";
import {
  Bookmark,
  Camera,
  Heart,
  MessageCircle,
  MoreVertical,
  Music,
  Send,
} from "lucide-react-native";

import type { TemplateSpecV1 } from "../../engine/templateSpec";
import type { AnyTemplateSpec } from "../../engine/templateSpecV2";
import {
  getFrameState,
  getPreviousCutState,
} from "../../engine/frameMath";
import { getFilterMatrixForFrame } from "../../engine/filterMatrices";
import { getLayoutCells } from "../../engine/layout";
import { TEXT_ANIMATION } from "../../constants/textAnimation";
import { FRAMED_CARD_STYLE } from "../../constants/framedCard";
import type { VideoTrimRange } from "../../types/media";
import { getVideoSourceTimeSeconds } from "../../features/editor/mediaTiming";
import { EXPORT_CONTRACT } from "../../constants/exportProfiles";
import FrameRenderer from "./FrameRenderer";
import OutroPreview, { type OutroStyle } from "./OutroPreview";
import VideoMediaLayer from "./VideoMediaLayer";
import { FilteredVideoView } from "../../../modules/video-export/src";
import LayerFrameRendererV2 from "./LayerFrameRendererV2";

type MediaKind = "image" | "video";

function getHexWithAlpha(hex: string, opacity: number): string {
  const alpha = Math.round(Math.max(0, Math.min(1, opacity)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex}${alpha}`;
}

export type { OutroStyle };

type OutroPreviewData = {
  transitionType: "cut" | "fade" | "slice" | "circle" | "slide";
  logoAnim: "spring" | "drop" | "spin" | "fade";
  textAnim: "slideUp" | "scale" | "fade";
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

type Props = {
  spec: AnyTemplateSpec;
  mediaUris: (string | null)[];
  mediaTypes: MediaKind[];
  mediaTrimRanges?: (VideoTrimRange | null)[];
  playing: boolean;
  seekFrame: number;
  seekRequestId: number;
  showSafeZones: boolean;
  showOutroPreview: boolean;
  textValues: Record<string, string>;
  outroStyle: OutroStyle;
  outroData: OutroPreviewData;
  audioVolume?: number;
  muteMusic?: boolean;
  showWatermark?: boolean;
  onFrameChange?: (frame: number) => void;
};

type TextOverlayProps = {
  spec: TemplateSpecV1;
  frame: number;
  textValues: Record<string, string>;
};

type VideoTransformState = {
  cut: { layout?: string };
  motion: {
    translateX: number;
    translateY: number;
    rotateDeg: number;
    scale: number;
  };
  transition: {
    translateX: number;
    translateY: number;
    extraScale: number;
  };
};

function getVideoTransform(
  state: VideoTransformState | null,
  frameSize: { width: number; height: number },
  specWidth: number,
  specHeight: number,
) {
  if (!state || frameSize.width === 0 || frameSize.height === 0) {
    return [];
  }

  const isFullLayout = (state.cut.layout ?? "full") === "full";
  const translateX =
    (state.transition.translateX +
      (isFullLayout ? state.motion.translateX : 0)) *
    (frameSize.width / specWidth);
  const translateY =
    (state.transition.translateY +
      (isFullLayout ? state.motion.translateY : 0)) *
    (frameSize.height / specHeight);

  return [
    { translateX },
    { translateY },
    {
      rotate: isFullLayout ? `${state.motion.rotateDeg}deg` : "0deg",
    },
    {
      scale:
        (isFullLayout ? state.motion.scale : 1) *
        state.transition.extraScale,
    },
  ];
}

function getFramedCardConfig(
  layout: string | undefined,
  borderColor: string | undefined,
) {
  if (layout !== "framed-card") return null;

  return {
    horizontalPaddingRatio: FRAMED_CARD_STYLE.horizontalPaddingRatio,
    verticalPaddingRatio: FRAMED_CARD_STYLE.verticalPaddingRatio,
    cornerRadiusPerReferenceWidth:
      FRAMED_CARD_STYLE.cornerRadiusPerReferenceWidth,
    borderWidthPerReferenceWidth:
      FRAMED_CARD_STYLE.borderWidthPerReferenceWidth,
    backdropBlurPerReferenceWidth:
      FRAMED_CARD_STYLE.backdropBlurPerReferenceWidth,
    backdropBrightness: FRAMED_CARD_STYLE.backdropBrightness,
    backdropScale: FRAMED_CARD_STYLE.backdropScale,
    borderColor: borderColor ?? FRAMED_CARD_STYLE.borderColor,
  };
}

function getSpringProgress(
  frame: number,
  fps: number,
  config: { damping: number; stiffness: number; mass: number },
): number {
  const { damping, stiffness, mass } = config;
  const naturalFrequency = Math.sqrt(stiffness / mass);
  const dampingRatio =
    damping / (2 * Math.sqrt(stiffness * mass));
  const dampedFrequency =
    naturalFrequency * Math.sqrt(1 - dampingRatio * dampingRatio);
  const time = Math.max(0, frame) / fps;
  const decay = Math.exp(-dampingRatio * naturalFrequency * time);
  const oscillation =
    Math.cos(dampedFrequency * time) +
    (dampingRatio / Math.sqrt(1 - dampingRatio * dampingRatio)) *
      Math.sin(dampedFrequency * time);

  return 1 - decay * oscillation;
}

function TextOverlayLayer({
  spec,
  frame,
  textValues,
}: TextOverlayProps) {
  const overlays = spec.textOverlays ?? [];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {overlays.map((overlay) => {
        if (
          frame < overlay.startFrame ||
          frame >= overlay.endFrame
        ) {
          return null;
        }

        const mainText = overlay.textKey
          ? (textValues[overlay.textKey] ?? overlay.defaultText).trim()
          : overlay.defaultText.trim();

        const subText = overlay.subTextKey
          ? (
              textValues[overlay.subTextKey] ??
              overlay.defaultSubText ??
              ""
            ).trim()
          : (overlay.defaultSubText ?? "").trim();

        if (!mainText && !subText) return null;

        const duration = Math.max(
          1,
          overlay.endFrame - overlay.startFrame
        );

        const localFrame = frame - overlay.startFrame;

        const enterProgress = getSpringProgress(
          localFrame,
          spec.fps,
          TEXT_ANIMATION.entranceSpring,
        );

        const exitStart = Math.max(
          0,
          duration - TEXT_ANIMATION.exitFadeFrames,
        );
        const exitProgress =
          localFrame >= exitStart
            ? Math.max(
                0,
                1 -
                  (localFrame - exitStart) /
                    Math.max(1, duration - exitStart),
              )
            : 1;

        const isImpact = overlay.style === "impact-slam";
        const isPill = overlay.style === "minimal-pill";
        const isLowerThird = overlay.style === "lower-third";
        const isGlitch = overlay.style === "glitch-banner";
        const isItalic = overlay.style === "lyric-serif-italic";
        const isTracking = overlay.style === "cinematic-tracking";
        const isWordPop = overlay.style === "word-pop-spring";

        const accent = overlay.accentColor ?? "#10B981";

        const scale = isWordPop
          ? 1
          : isImpact
            ? 1.55 + (1 - 1.55) * enterProgress
            : 0.88 + (1 - 0.88) * enterProgress;

        const translateY = isWordPop
          ? 0
          : 34 * (1 - enterProgress);
        const words = mainText.split(/\s+/).filter(Boolean);

        const positionStyle =
          overlay.positionY === "top"
            ? styles.overlayTop
            : overlay.positionY === "bottom"
              ? styles.overlayBottom
              : styles.overlayCenter;

        return (
          <View
            key={overlay.id}
            style={[
              styles.overlayContainer,
              positionStyle,
              { opacity: exitProgress },
            ]}
          >
            <View
              style={{
                alignItems: "center",
                transform: [
                  { translateY },
                  { scale: isWordPop ? scale * (0.95 + 0.05 * enterProgress) : scale },
                ],
              }}
            >
              {isLowerThird ? (
                <View
                  style={[
                    styles.lowerThirdBox,
                    { borderLeftColor: accent },
                  ]}
                >
                  <Text style={styles.lowerThirdTitle}>
                    {mainText}
                  </Text>

                  {subText ? (
                    <Text
                      style={[
                        styles.lowerThirdSubtitle,
                        { color: accent },
                      ]}
                    >
                      {subText}
                    </Text>
                  ) : null}
                </View>
              ) : isPill ? (
                <View
                  style={[
                    styles.pillBox,
                    { borderColor: accent },
                  ]}
                >
                  <Text style={styles.pillText}>
                    {mainText.toUpperCase()}
                  </Text>
                </View>
              ) : (
                <>
                  {isWordPop ? (
                    <View style={styles.wordPopText}>
                      {words.map((word, index) => {
                        const wordProgress = getSpringProgress(
                          localFrame -
                            index * TEXT_ANIMATION.wordDelayFrames,
                          spec.fps,
                          TEXT_ANIMATION.wordPopSpring,
                        );

                        return (
                          <Text
                            key={`${index}-${word}`}
                            style={[
                              styles.overlayText,
                              styles.wordPopWord,
                              {
                                transform: [{ scale: wordProgress }],
                              },
                            ]}
                          >
                            {word.toUpperCase()}
                          </Text>
                        );
                      })}
                    </View>
                  ) : isGlitch ? (
                    <View style={styles.glitchTextStack}>
                      <Text
                        style={[
                          styles.overlayText,
                          styles.glitchText,
                          styles.glitchGhost,
                          {
                            color: accent,
                            transform: [{ translateX: -2 }],
                          },
                        ]}
                      >
                        {mainText.toUpperCase()}
                      </Text>
                      <Text
                        style={[
                          styles.overlayText,
                          styles.glitchText,
                          styles.glitchGhost,
                          {
                            color: "#EC4899",
                            transform: [{ translateX: 2 }],
                          },
                        ]}
                      >
                        {mainText.toUpperCase()}
                      </Text>
                      <Text
                        style={[
                          styles.overlayText,
                          styles.glitchText,
                          {
                            textShadowColor: "rgba(0,0,0,0.85)",
                          },
                        ]}
                      >
                        {mainText.toUpperCase()}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      style={[
                        styles.overlayText,
                        isImpact && styles.impactText,
                        isItalic && styles.italicText,
                        isTracking && styles.trackingText,
                        {
                          textShadowColor: isGlitch
                            ? accent
                            : `${accent}99`,
                        },
                      ]}
                    >
                      {mainText.toUpperCase()}
                    </Text>
                  )}

                  {subText ? (
                    <Text
                      style={[
                        styles.overlaySubtitle,
                        { color: accent },
                      ]}
                    >
                      {subText.toUpperCase()}
                    </Text>
                  ) : null}
                </>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function TemplatePreview({
  spec,
  mediaUris,
  mediaTypes,
  mediaTrimRanges = [],
  playing,
  seekFrame,
  seekRequestId,
  showSafeZones,
  showOutroPreview,
  textValues,
  outroStyle,
  outroData,
  audioVolume = 1,
  muteMusic = false,
  showWatermark = false,
  onFrameChange,
}: Props) {
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  const [frame, setFrame] = useState(0);
  const [isOutroPlaying, setIsOutroPlaying] = useState(false);
  const [outroFrame, setOutroFrame] = useState(0);
  const [manualOutroFinished, setManualOutroFinished] = useState(false);

  const OUTRO_DURATION_FRAMES = 150;

  const frameRef = useRef(0);
  const restartPendingRef = useRef(false);
  const audioPlayer = useAudioPlayer(spec.audioSrc);
  const audioStatus = useAudioPlayerStatus(audioPlayer);
  const nativeVideoRendererEnabled =
    Platform.OS === "android" && FilteredVideoView !== null;

  const v1Spec = spec.schemaVersion === 1 ? spec : null;
  const state = useMemo(
    () => v1Spec ? getFrameState(v1Spec, frame) : null,
    [v1Spec, frame],
  );
  const previousState = useMemo(
    () =>
      v1Spec && state?.cut.transitionIn === "diagonal-wipe"
        ? getPreviousCutState(v1Spec, state.cutIndex)
        : null,
    [v1Spec, state],
  );
const timelineDurationFrames =
  spec.baseDurationFrames +
  (outroStyle !== "none" ? OUTRO_DURATION_FRAMES : 0);
  const activeCells = useMemo(() => {
    if (!v1Spec) return [];
    if (!state) return [];

    return getLayoutCells(
      state.cut.layout,
      state.cut.slotIndex,
      state.cut.extraSlotIndices ?? [],
      spec.width,
      spec.height
    );
  }, [state, v1Spec]);
  const previousCells = useMemo(
    () =>
      previousState && v1Spec
        ? getLayoutCells(
            previousState.cut.layout,
            previousState.cut.slotIndex,
            previousState.cut.extraSlotIndices ?? [],
            v1Spec.width,
            v1Spec.height,
          )
        : [],
    [previousState, v1Spec],
  );
  const videoFilterMatrix = useMemo(
    () =>
      state && v1Spec
        ? getFilterMatrixForFrame(
            state.cut.filter,
            state.localFrame,
            state.duration,
          )
        : [],
    [state],
  );
  const fadeFrames = spec.endFadeOutFrames ?? 0;
  const endFadeOpacity =
    fadeFrames > 0
      ? Math.max(
          0,
          Math.min(
            1,
            (frame - (spec.baseDurationFrames - fadeFrames)) / fadeFrames,
          ),
        )
      : 0;
  const watermarkLayout = EXPORT_CONTRACT.watermark.layout;
  const watermarkScaleX = frameSize.width / watermarkLayout.referenceWidth;
  const watermarkScaleY = frameSize.height / watermarkLayout.referenceHeight;
  const watermarkStyle = {
    top: watermarkLayout.margin * watermarkScaleX,
    right: watermarkLayout.margin * watermarkScaleX,
    width: watermarkLayout.width * watermarkScaleX,
    height: watermarkLayout.height * watermarkScaleY,
    borderRadius: watermarkLayout.cornerRadius * watermarkScaleX,
    backgroundColor: getHexWithAlpha(
      watermarkLayout.backgroundColor,
      watermarkLayout.backgroundOpacity,
    ),
  };
  const watermarkTitleStyle = {
    position: "absolute" as const,
    left: watermarkLayout.horizontalPadding * watermarkScaleX,
    top:
      watermarkLayout.titleBaseline * watermarkScaleY -
      watermarkLayout.titleFontSize * watermarkScaleX * 0.9,
    fontSize: watermarkLayout.titleFontSize * watermarkScaleX,
    lineHeight: watermarkLayout.titleFontSize * watermarkScaleX,
    fontWeight: String(watermarkLayout.titleFontWeight) as "900",
    letterSpacing:
      watermarkLayout.titleLetterSpacing * watermarkScaleX,
    color: getHexWithAlpha(
      watermarkLayout.textColor,
      watermarkLayout.titleOpacity,
    ),
  };
  const watermarkSubtitleStyle = {
    position: "absolute" as const,
    left: watermarkLayout.horizontalPadding * watermarkScaleX,
    top:
      watermarkLayout.subtitleBaseline * watermarkScaleY -
      watermarkLayout.subtitleFontSize * watermarkScaleX * 0.9,
    fontSize: watermarkLayout.subtitleFontSize * watermarkScaleX,
    lineHeight: watermarkLayout.subtitleFontSize * watermarkScaleX,
    fontWeight: String(watermarkLayout.subtitleFontWeight) as "600",
    color: getHexWithAlpha(
      watermarkLayout.textColor,
      watermarkLayout.subtitleOpacity,
    ),
  };
  const videoTransform = useMemo(() => {
    return getVideoTransform(
      state,
      frameSize,
      spec.width,
      spec.height,
    );
  }, [frameSize, spec.height, spec.width, state]);
  const previousVideoTransform = useMemo(
    () =>
      getVideoTransform(
        previousState,
        frameSize,
        spec.width,
        spec.height,
      ),
    [frameSize, previousState, spec.height, spec.width],
  );
  const previousVideoFilterMatrix = useMemo(
    () =>
      previousState && v1Spec
        ? getFilterMatrixForFrame(
            previousState.cut.filter,
            previousState.localFrame,
            previousState.duration,
          )
        : [],
    [previousState],
  );

  useEffect(() => {
    console.log("AUDIO SOURCE:", spec.audioSrc);
    console.log("AUDIO STATUS:", {
      loaded: audioStatus.isLoaded,
      playing: audioStatus.playing,
      currentTime: audioStatus.currentTime,
      duration: audioStatus.duration,
      error: audioStatus.error,
      muted: audioStatus.mute,
    });
  }, [
    spec.audioSrc,
    audioStatus.isLoaded,
    audioStatus.playing,
    audioStatus.currentTime,
    audioStatus.duration,
    audioStatus.error,
    audioStatus.mute,
  ]);

  useEffect(() => {
    audioPlayer.volume = audioVolume;
    audioPlayer.muted = muteMusic;
  }, [audioPlayer, audioVolume, muteMusic]);

  useEffect(() => {
    if (!playing || !audioStatus.isLoaded || isOutroPlaying) {
      audioPlayer.pause();
      return;
    }

    audioPlayer.volume = audioVolume;
    audioPlayer.muted = muteMusic;
    audioPlayer.play();
  }, [
    playing,
    isOutroPlaying,
    audioStatus.isLoaded,
    audioPlayer,
    audioVolume,
    muteMusic,
  ]);

 useEffect(() => {
  const mainDuration = Math.max(1, spec.baseDurationFrames);
  const hasOutro = outroStyle !== "none";
  const totalDuration =
    mainDuration + (hasOutro ? OUTRO_DURATION_FRAMES : 0);

  const safeFrame = Math.max(
    0,
    Math.min(totalDuration - 1, Math.round(seekFrame)),
  );

  restartPendingRef.current = false;

  if (hasOutro && safeFrame >= mainDuration) {
    const targetOutroFrame = Math.min(
      OUTRO_DURATION_FRAMES - 1,
      safeFrame - mainDuration,
    );

    setFrame(mainDuration - 1);
    frameRef.current = mainDuration - 1;

    setOutroFrame(targetOutroFrame);
    setIsOutroPlaying(true);

    audioPlayer.pause();

    onFrameChange?.(mainDuration + targetOutroFrame);
    return;
  }

  setIsOutroPlaying(false);
  setOutroFrame(0);

  frameRef.current = safeFrame;
  setFrame(safeFrame);
  onFrameChange?.(safeFrame);

  if (audioStatus.isLoaded) {
    audioPlayer.seekTo(safeFrame / spec.fps);
  }
}, [
  seekFrame,
  seekRequestId,
  spec.baseDurationFrames,
  spec.fps,
  audioStatus.isLoaded,
  audioPlayer,
  onFrameChange,
  outroStyle,
]);

  useEffect(() => {
    if (!playing || !audioStatus.isLoaded) return;

    const totalFrames = Math.max(1, spec.baseDurationFrames);

    // Allow the next restart after playback returns to the beginning.
    if (audioStatus.currentTime < 0.25) {
      restartPendingRef.current = false;
    }

    const currentFrame = Math.floor(
      audioStatus.currentTime * spec.fps
    );

    // Restart when the timeline reaches its final frame.
    if (currentFrame >= totalFrames - 1) {
      if (!restartPendingRef.current) {
        restartPendingRef.current = true;

        if (outroStyle !== "none") {
          audioPlayer.pause();
          setOutroFrame(0);
          setIsOutroPlaying(true);
        } else {
          frameRef.current = 0;
          setFrame(0);
          onFrameChange?.(0);

          audioPlayer.seekTo(0);
          audioPlayer.play();
        }
      }

      return;
    }

    const safeFrame = Math.max(0, Math.min(totalFrames - 1, currentFrame));

    if (safeFrame !== frameRef.current) {
      frameRef.current = safeFrame;
      setFrame(safeFrame);
      onFrameChange?.(safeFrame);
    }
  }, [
    playing,
    audioStatus.isLoaded,
    audioStatus.currentTime,
    spec.fps,
    spec.baseDurationFrames,
    audioPlayer,
    onFrameChange,
    outroStyle,
  ]);

  useEffect(() => {
    if (!showOutroPreview) {
      setManualOutroFinished(false);
      setOutroFrame(0);
    }
  }, [showOutroPreview]);

  useEffect(() => {
    const shouldAnimate =
      isOutroPlaying || (showOutroPreview && !manualOutroFinished);

    if (!shouldAnimate || (isOutroPlaying && !playing)) {
      return;
    }

    const interval = setInterval(() => {
      setOutroFrame((current) => {
        const next = current + 1;

        if (next >= OUTRO_DURATION_FRAMES) {
          clearInterval(interval);

          if (isOutroPlaying) {
            setIsOutroPlaying(false);
            setOutroFrame(0);

            frameRef.current = 0;
            setFrame(0);
            onFrameChange?.(0);

            restartPendingRef.current = false;

            audioPlayer.seekTo(0);
            audioPlayer.play();

            return 0;
          }

          // Manual preview: finish and hold the final design.
          setManualOutroFinished(true);
          return OUTRO_DURATION_FRAMES;
        }
if (isOutroPlaying) {
  onFrameChange?.(spec.baseDurationFrames + next);
}
        return next;
      });
    }, 1000 / spec.fps);

    return () => clearInterval(interval);
  }, [
    isOutroPlaying,
    showOutroPreview,
    manualOutroFinished,
    playing,
    spec.fps,
    audioPlayer,
    onFrameChange,
  ]);

  useEffect(() => {
    if (!playing) {
      frameRef.current = 0;
      setFrame(0);
      onFrameChange?.(0);
    }
  }, [playing]);

  return (
    <View
      style={styles.frame}
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        setFrameSize((current) =>
          current.width === width && current.height === height
            ? current
            : { width, height },
        );
      }}
    >
      {spec.schemaVersion === 1 ? (
        <Canvas style={StyleSheet.absoluteFill}>
          <FrameRenderer
            spec={spec}
            mediaUris={mediaUris}
            mediaTypes={mediaTypes}
            frame={frame}
          />
        </Canvas>
      ) : (
        <>
          <LayerFrameRendererV2
            spec={spec}
            frame={frame}
            mediaUris={mediaUris}
            mediaTypes={mediaTypes}
            mediaTrimRanges={mediaTrimRanges}
            textValues={textValues}
            playing={playing && !isOutroPlaying}
            seekToken={String(seekRequestId)}
          />
        </>
      )}

      {previousState && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: nativeVideoRendererEnabled
                ? 1
                : previousState.transition.opacity,
              transform: previousVideoTransform,
            },
          ]}
        >
          {previousCells.map((cell, index) => {
            const uri = mediaUris[cell.slotIndex];
            const trimRange = mediaTrimRanges[cell.slotIndex];
            if (
              mediaTypes[cell.slotIndex] !== "video" ||
              !uri
            ) {
              return null;
            }

            return (
              <View
                key={`previous-${previousState.cutIndex}-${cell.slotIndex}-${index}`}
                style={[
                  styles.videoPosition,
                  {
                    left: `${(cell.x / spec.width) * 100}%`,
                    top: `${(cell.y / spec.height) * 100}%`,
                    width: `${(cell.width / spec.width) * 100}%`,
                    height: `${(cell.height / spec.height) * 100}%`,
                  },
                ]}
              >
                <VideoMediaLayer
                  uri={uri}
                  playing={false}
                  muted
                  seekPositionSeconds={getVideoSourceTimeSeconds(
                    previousState.localFrame,
                    spec.fps,
                    trimRange,
                  )}
                  trimStartSeconds={(trimRange?.trimStartMs ?? 0) / 1_000}
                  trimEndSeconds={
                    trimRange?.trimEndMs != null
                      ? trimRange.trimEndMs / 1_000
                      : undefined
                  }
                  seekToken={`${seekRequestId}:previous:${previousState.cutIndex}`}
                  filterMatrix={previousVideoFilterMatrix}
                  filterType={previousState.cut.filter}
                  blur={previousState.transition.blur}
                  opacity={previousState.transition.opacity}
                  flashColor={previousState.transition.flashColor}
                  flashOpacity={previousState.transition.flashOpacity}
                  endFadeOpacity={0}
                  frameWidth={spec.width}
                  frameHeight={spec.height}
                  cellRect={[
                    cell.x / spec.width,
                    cell.y / spec.height,
                    cell.width / spec.width,
                    cell.height / spec.height,
                  ]}
                  framedCardConfig={getFramedCardConfig(
                    previousState.cut.layout,
                    previousState.cut.auraColor,
                  )}
                />
              </View>
            );
          })}
        </View>
      )}

      {state && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: nativeVideoRendererEnabled
                ? 1
                : state.transition.opacity,
              transform: videoTransform,
            },
          ]}
        >
          {activeCells.map((cell, index) => {
            const uri = mediaUris[cell.slotIndex];
            const trimRange = mediaTrimRanges[cell.slotIndex];

            if (
              mediaTypes[cell.slotIndex] !== "video" ||
              !uri
            ) {
              return null;
            }

            return (
              <View
                key={`${state.cutIndex}-${cell.slotIndex}-${index}`}
                style={[
                  styles.videoPosition,
                  {
                    left: `${(cell.x / spec.width) * 100}%`,
                    top: `${(cell.y / spec.height) * 100}%`,
                    width: `${(cell.width / spec.width) * 100}%`,
                    height: `${(cell.height / spec.height) * 100}%`,
                  },
                ]}
              >
                <VideoMediaLayer
                  uri={uri}
                  playing={playing && !isOutroPlaying}
                  muted
                  seekPositionSeconds={getVideoSourceTimeSeconds(
                    state.localFrame,
                    spec.fps,
                    trimRange,
                  )}
                  trimStartSeconds={(trimRange?.trimStartMs ?? 0) / 1_000}
                  trimEndSeconds={
                    trimRange?.trimEndMs != null
                      ? trimRange.trimEndMs / 1_000
                      : undefined
                  }
                  seekToken={`${seekRequestId}:${state.cutIndex}`}
                  filterMatrix={videoFilterMatrix}
                  filterType={state.cut.filter}
                  blur={state.transition.blur}
                  opacity={state.transition.opacity}
                  flashColor={state.transition.flashColor}
                  flashOpacity={state.transition.flashOpacity}
                  endFadeOpacity={endFadeOpacity}
                  frameWidth={spec.width}
                  frameHeight={spec.height}
                  cellRect={[
                    cell.x / spec.width,
                    cell.y / spec.height,
                    cell.width / spec.width,
                    cell.height / spec.height,
                  ]}
                  wipeProgress={
                    state.cut.transitionIn === "diagonal-wipe"
                      ? state.transition.wipeProgress
                      : null
                  }
                  framedCardConfig={
                    getFramedCardConfig(
                      state.cut.layout,
                      state.cut.auraColor,
                    )
                  }
                />
              </View>
            );
          })}
        </View>
      )}

      {spec.schemaVersion === 1 && (
        <TextOverlayLayer
          spec={spec}
          frame={frame}
          textValues={textValues}
        />
      )}

      {(showOutroPreview || isOutroPlaying) && outroStyle !== "none" && (
        <View style={StyleSheet.absoluteFill}>
          <OutroPreview
            outroStyle={outroStyle}
            outroData={outroData}
            progress={outroFrame / OUTRO_DURATION_FRAMES}
          />
        </View>
      )}

      {showWatermark && (
        <View pointerEvents="none" style={[styles.watermarkCorner, watermarkStyle]}>
          <Text style={watermarkTitleStyle}>{EXPORT_CONTRACT.watermark.text}</Text>
          <Text style={watermarkSubtitleStyle}>
            {EXPORT_CONTRACT.website.replace(/^https?:\/\//, "")}
          </Text>
        </View>
      )}

      {showSafeZones && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {/* Top Safe Zone Shade */}
          <View style={styles.safeTopZone}>
            <View style={styles.igTopBar}>
              <Text style={styles.igReelsLabel}>Reels</Text>
              <Camera size={16} color="rgba(255,255,255,0.85)" />
            </View>
            <View style={styles.safePill}>
              <Text style={styles.safePillText}>TOP SAFE ZONE</Text>
            </View>
          </View>

          {/* Dashed safe perimeter */}
          <View style={styles.safeZoneFrame} />

          {/* Right IG Action Column */}
          <View style={styles.igRightRail}>
            <View style={styles.igActionItem}>
              <Heart size={18} color="#ffffff" />
              <Text style={styles.igActionNum}>24.8K</Text>
            </View>
            <View style={styles.igActionItem}>
              <MessageCircle size={18} color="#ffffff" />
              <Text style={styles.igActionNum}>412</Text>
            </View>
            <View style={styles.igActionItem}>
              <Send size={17} color="#ffffff" />
              <Text style={styles.igActionNum}>1.9K</Text>
            </View>
            <Bookmark size={17} color="#ffffff" />
            <MoreVertical size={16} color="#ffffff" />
          </View>

          {/* Bottom IG Profile & Controls Zone */}
          <View style={styles.safeBottomZone}>
            <View style={styles.igProfileRow}>
              <LinearGradient
                colors={["#e11d48", "#7c3aed"]}
                style={styles.igAvatar}
              >
                <Text style={styles.igAvatarText}>CR</Text>
              </LinearGradient>
              <Text style={styles.igHandle}>
                {EXPORT_CONTRACT.website.replace(/^https?:\/\//, "")}
              </Text>
              <View style={styles.igFollowPill}>
                <Text style={styles.igFollowText}>Follow</Text>
              </View>
            </View>
            <View style={styles.igAudioLine}>
              <Music size={10} color="#ffffff" />
              <Text style={styles.igAudioText} numberOfLines={1}>
                Original beat-synced audio • Clips to Reel
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    aspectRatio: 9 / 16,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "#000000",
  },
  videoPosition: {
    position: "absolute",
    overflow: "hidden",
  },
  safeZoneFrame: {
    position: "absolute",
    top: "11%",
    bottom: "16%",
    left: "5%",
    right: "14%",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.45)",
    borderRadius: 10,
  },
  watermarkCorner: {
    position: "absolute",
  },
  safeTopZone: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 10,
    paddingHorizontal: 12,
    paddingBottom: 8,
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(248, 113, 113, 0.35)",
  },
  igTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  igReelsLabel: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#ffffff",
  },
  safePill: {
    alignSelf: "center",
    marginTop: 2,
    backgroundColor: "rgba(220, 38, 38, 0.65)",
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  safePillText: {
    fontSize: 8,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: 0.6,
  },
  igRightRail: {
    position: "absolute",
    right: 8,
    bottom: "18%",
    alignItems: "center",
    gap: 10,
  },
  igActionItem: {
    alignItems: "center",
    gap: 2,
  },
  igActionNum: {
    fontSize: 8.5,
    fontWeight: "700",
    color: "#ffffff",
  },
  safeBottomZone: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "rgba(9, 9, 11, 0.55)",
    borderTopWidth: 1,
    borderTopColor: "rgba(248, 113, 113, 0.35)",
    gap: 5,
  },
  igProfileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  igAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  igAvatarText: {
    fontSize: 8.5,
    fontWeight: "900",
    color: "#ffffff",
  },
  igHandle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#ffffff",
  },
  igFollowPill: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.65)",
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  igFollowText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#ffffff",
  },
  igAudioLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  igAudioText: {
    flex: 1,
    fontSize: 9.5,
    color: "rgba(255,255,255,0.85)",
  },
  overlayContainer: {
    position: "absolute",
    left: "5.9%",
    right: "5.9%",
    alignItems: "center",
    justifyContent: "center",
  },
  overlayTop: {
    top: "11.45%",
  },
  overlayCenter: {
    top: "50%",
    transform: [{ translateY: -30 }],
  },
  overlayBottom: {
    bottom: "15.1%",
  },
  overlayText: {
    color: "#FFFFFF",
    fontSize: 27,
    fontWeight: "900",
    lineHeight: 31,
    textAlign: "center",
    letterSpacing: -0.5,
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 10,
  },
  wordPopText: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 5,
    rowGap: 5,
  },
  wordPopWord: {
    fontWeight: "900",
    textShadowColor: "rgba(0,0,0,0.85)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  impactText: {
    fontSize: 32,
    fontWeight: "900",
  },
  glitchText: {
    letterSpacing: 1.5,
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 12,
  },
  glitchTextStack: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  glitchGhost: {
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    textShadowRadius: 0,
  },
  italicText: {
    fontFamily: "serif",
    fontStyle: "italic",
    fontWeight: "500",
  },
  trackingText: {
    letterSpacing: 3,
    fontWeight: "700",
  },
  overlaySubtitle: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.25)",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    textAlign: "center",
  },
  pillBox: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    backgroundColor: "rgba(9,13,22,0.78)",
  },
  pillText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 1.2,
    textAlign: "center",
  },
  lowerThirdBox: {
    width: "100%",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
    backgroundColor: "rgba(5,8,16,0.78)",
  },
  lowerThirdTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 24,
  },
  lowerThirdSubtitle: {
    marginTop: 5,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
  },
});
