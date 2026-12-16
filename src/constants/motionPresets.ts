import type {
  BeatFilterType,
  BeatMotionType,
  BeatTransitionInType,
} from "../engine/templateSpec";

export type MotionPreset = {
  id: string;
  name: string;
  description: string;
  motion: BeatMotionType;
  transitionIn: BeatTransitionInType;
  filter: BeatFilterType;
  durationSec: number;
};

export const MOTION_PRESETS: MotionPreset[] = [
  {
    id: "viral-punch",
    name: "Viral Punch",
    description: "Fast beat cuts & punch zoom",
    motion: "punch-in",
    transitionIn: "flash",
    filter: "none",
    durationSec: 1.5,
  },
  {
    id: "smooth-drift",
    name: "Smooth Drift",
    description: "Gentle pan with clean dissolves",
    motion: "pan-right",
    transitionIn: "optical-dissolve",
    filter: "none",
    durationSec: 2.2,
  },
  {
    id: "dreamy-zoom",
    name: "Dreamy Slow Zoom",
    description: "Calming push-in & soft fades",
    motion: "slow-zoom-in",
    transitionIn: "fade",
    filter: "golden-glow",
    durationSec: 2.5,
  },
  {
    id: "beat-whip",
    name: "Beat Whip",
    description: "Dynamic vertical whip snaps",
    motion: "punch-out",
    transitionIn: "whip-up",
    filter: "none",
    durationSec: 1.4,
  },
  {
    id: "editorial-bw",
    name: "Editorial B&W",
    description: "Classic high-contrast monochrome",
    motion: "slow-zoom-out",
    transitionIn: "cut",
    filter: "bw",
    durationSec: 2,
  },
  {
    id: "dynamic-rush",
    name: "Dynamic Rush",
    description: "Zoom bursts with handheld energy",
    motion: "shake",
    transitionIn: "zoom-burst",
    filter: "none",
    durationSec: 1.2,
  },
  {
    id: "warm-film",
    name: "Warm Golden Film",
    description: "Sun-kissed Kodak color tone",
    motion: "pan-left",
    transitionIn: "fade",
    filter: "warm-film",
    durationSec: 2.4,
  },
  {
    id: "emerald-aura",
    name: "Emerald Aura",
    description: "Deep cinematic green highlights",
    motion: "pendulum",
    transitionIn: "blur-snap-h",
    filter: "emerald-aura",
    durationSec: 1.8,
  },
  {
    id: "crimson-noir",
    name: "Crimson Noir",
    description: "Bold dark moody red look",
    motion: "punch-in",
    transitionIn: "diagonal-wipe",
    filter: "crimson-noir",
    durationSec: 1.7,
  },
  {
    id: "cyber-glitch",
    name: "Cyber Glitch",
    description: "RGB glitch cuts & neon tint",
    motion: "punch-in",
    transitionIn: "glitch",
    filter: "cyber-tint",
    durationSec: 1.3,
  },
];

export const MOTION_PARAMETERS: Record<
  BeatMotionType,
  {
    punchScale: number;
    panDistance: number;
    tiltDistance: number;
    rotateDegrees: number;
  }
> = {
  "punch-in": { punchScale: 1.14, panDistance: 37.8, tiltDistance: 67.2, rotateDegrees: 2.2 },
  "punch-out": { punchScale: 1.12, panDistance: 37.8, tiltDistance: 67.2, rotateDegrees: 2.2 },
  "slow-zoom-in": { punchScale: 1.1, panDistance: 37.8, tiltDistance: 67.2, rotateDegrees: 2.2 },
  "slow-zoom-out": { punchScale: 1.11, panDistance: 37.8, tiltDistance: 67.2, rotateDegrees: 2.2 },
  "pan-left": { punchScale: 1.1, panDistance: 37.8, tiltDistance: 67.2, rotateDegrees: 2.2 },
  "pan-right": { punchScale: 1.1, panDistance: 37.8, tiltDistance: 67.2, rotateDegrees: 2.2 },
  "tilt-up": { punchScale: 1.1, panDistance: 37.8, tiltDistance: 67.2, rotateDegrees: 2.2 },
  shake: { punchScale: 1.12, panDistance: 18, tiltDistance: 14, rotateDegrees: 2.2 },
  pendulum: { punchScale: 1.09, panDistance: 37.8, tiltDistance: 67.2, rotateDegrees: 2.2 },
  static: { punchScale: 1, panDistance: 0, tiltDistance: 0, rotateDegrees: 0 },
};

export const MOTION_TIMING = {
  punchFrame: 4,
  shakeDecayFrames: 8,
  transitionMaxFrames: 7,
  transitionMinFrames: 3,
  transitionDurationRatio: 0.45,
  diagonalWipeMaxFrames: 12,
  diagonalWipeMinFrames: 5,
  diagonalWipeMaxProgress: 150,
  opticalDissolveOpacityEndFrame: 5,
  opticalDissolveBlurMidFrame: 3,
  opticalDissolveBlurEndFrame: 12,
  blurSnapMovementFrames: 7,
  blurSnapOpacityFrames: 3,
  blurSnapPeakProgress: 0.35,
  flashPeakFrame: 1,
  flashEndFrame: 5,
} as const;

export const TRANSITION_PARAMETERS = {
  maxTranslateWhipUp: 537.6,
  maxTranslateWhipDown: -537.6,
  maxTranslateWhipLeft: 302.4,
  maxTranslateWhipRight: -302.4,
  zoomBurstScale: 1.32,
  glitchOffset: 14,
  blurSnapHorizontalOffset: 34,
  blurSnapVerticalOffset: 40,
  blurAmount: 18,
  blurSnapMidAmount: 10,
  whipBlurAmount: 10,
  zoomBurstBlurAmount: 8,
  opticalDissolveStartBlur: 6,
  opticalDissolveMidBlur: 3,
  flashPeak: 0.72,
} as const;
