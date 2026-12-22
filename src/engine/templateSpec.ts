export type BeatMotionType =
  | "punch-in"
  | "punch-out"
  | "slow-zoom-in"
  | "slow-zoom-out"
  | "pan-left"
  | "pan-right"
  | "tilt-up"
  | "shake"
  | "pendulum"
  | "static";

export type BeatTransitionInType =
  | "cut"
  | "flash"
  | "fade"
  | "whip-up"
  | "whip-down"
  | "whip-left"
  | "whip-right"
  | "zoom-burst"
  | "glitch"
  | "optical-dissolve"
  | "blur-snap-h"
  | "blur-snap-v"
  | "diagonal-wipe";

export type BeatLightFxType =
  | "none"
  | "golden-sunlight"
  | "film-burn"
  | "camera-flash";

export type BeatFilterType =
  | "none"
  | "bw"
  | "bw-to-color"
  | "emerald-aura"
  | "crimson-noir"
  | "warm-film"
  | "golden-glow"
  | "cyber-tint";

export type BeatSplitLayout =
  | "full"
  | "vertical-2"
  | "vertical-3"
  | "horizontal-2"
  | "grid-2x2"
  | "framed-card";

export type BeatTextStyle =
  | "cinematic-title"
  | "impact-slam"
  | "glitch-banner"
  | "minimal-pill"
  | "lower-third"
  | "lyric-serif-italic"
  | "cinematic-tracking"
  | "word-pop-spring";

export interface BeatCutSpec {
  startFrame: number;
  endFrame: number;
  slotIndex: number;
  motion?: BeatMotionType;
  transitionIn?: BeatTransitionInType;
  filter?: BeatFilterType;
  layout?: BeatSplitLayout;
  extraSlotIndices?: number[];
  flashColor?: string;
  flashOpacity?: number;
  flashDurationFrames?: number;
  flashBlendScreen?: boolean;
  auraColor?: string;
  lightFx?: BeatLightFxType;
  lightFxIntensity?: number;
  lightFxFrames?: number;
  crossfadeInFrames?: number;
  pendulumAngleDeg?: number;
  transformOrigin?: "center" | "bottom";
  scaleStart?: number;
  scaleEnd?: number;
  translateXStartRatio?: number;
  translateXEndRatio?: number;
  translateYStartRatio?: number;
  translateYEndRatio?: number;
  brightnessStart?: number;
  brightnessEnd?: number;
  brightnessFrames?: number;
  contrastStart?: number;
  contrastEnd?: number;
  contrastFrames?: number;
  fixedMediaSrc?: string;
  usesFeatureVideo?: boolean;
}

export interface BeatTextOverlaySpec {
  id: string;
  startFrame: number;
  endFrame: number;
  textKey?: string;
  defaultText: string;
  subTextKey?: string;
  defaultSubText?: string;
  style?: BeatTextStyle;
  accentColor?: string;
  positionY?: "top" | "center" | "bottom";
}

export interface TemplateTextControlsConfig {
  heading: string;
  subtitle?: string;
  accentColor: "amber" | "fuchsia";
  columns?: 2 | 3;
  showReset?: boolean;
  fields: Array<{
    key: string;
    label?: string;
    defaultValue: string;
    placeholder?: string;
    maxLength?: number;
    accent?: boolean;
    fullWidth?: boolean;
  }>;
}

export interface TemplateFeatureVideoSpec {
  defaultVideoUrl: string;
  heading: string;
  replaceLabel: string;
  uploadLabel: string;
  accentColor: "indigo" | "teal" | "violet";
}

export interface TemplateSpecV1 {
  schemaVersion: 1;
  minEngineVersion: number;
  fps: number;
  width: number;
  height: number;
  id: string;
  compositionId: string;
  audioSrc: string;
  baseDurationFrames: number;
  outroOverlapContentEndFrame?: number;
  muteAudioDefault?: boolean;
  backgroundColor?: string;
  defaultFlashColor?: string;
  themeAuraColor?: string;
  themeAuraOpacity?: number;
  goldenHourWash?: boolean;
  scanlines?: boolean;
  endFadeOutFrames?: number;
  endFadeOutColor?: string;
  featureVideo?: TemplateFeatureVideoSpec;
  fixedMediaAssets?: string[];
  cuts: BeatCutSpec[];
  textOverlays?: BeatTextOverlaySpec[];
  textControls?: TemplateTextControlsConfig;
}
