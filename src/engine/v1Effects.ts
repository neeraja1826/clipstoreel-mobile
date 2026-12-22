import type { BeatCutSpec, TemplateSpecV1 } from "./templateSpec";

/**
 * Single source of truth for the legacy (schema v1) full-frame effects so the
 * on-device preview (FrameRenderer) and the exporter (drawTemplateFrame) stay
 * pixel-for-pixel consistent.
 */

export const V1_EFFECT_STYLE = {
  cameraFlashColor: "#FFFFFF",
  goldenSunlight: {
    centerYRatio: 806 / 1920,
    radiusScaleGrowth: 0.25,
    colors: [
      "rgba(255,255,255,0.96)",
      "rgba(254,240,138,0.82)",
      "rgba(251,146,60,0.45)",
      "rgba(251,146,60,0)",
    ],
    positions: [0, 0.32, 0.65, 1],
  },
  filmBurn: {
    centerXRatio: 0.25,
    centerYRatio: 0.35,
    scale: 1.12,
    translateStartRatio: -25 / 1080,
    translateTravelRatio: 60 / 1080,
    colors: [
      "rgba(254,215,170,0.92)",
      "rgba(249,115,22,0.75)",
      "rgba(225,29,72,0.38)",
      "rgba(225,29,72,0)",
    ],
    positions: [0, 0.38, 0.72, 1],
  },
  emeraldAura: {
    colors: [
      "rgba(16,185,129,0.06)",
      "rgba(16,185,129,0.06)",
      "rgba(6,78,59,0.52)",
    ],
    positions: [0, 0.35, 1],
  },
  crimsonNoir: {
    colors: [
      "rgba(220,38,38,0.08)",
      "rgba(220,38,38,0.08)",
      "rgba(69,10,10,0.55)",
    ],
    positions: [0, 0.3, 1],
  },
  themeAura: {
    defaultOpacity: 0.35,
    centerXRatio: 0.5,
    centerYRatio: 0.45,
    radiusScale: 1.2,
    innerColor: "rgba(0,0,0,0)",
    positions: [0.4, 1],
  },
  scanlines: {
    pitchRatio: 6 / 1920,
    thicknessRatio: 2 / 1920,
    color: "rgba(0,0,0,0.16)",
  },
} as const;

export function getCameraFlashOpacity(
  frame: number,
  duration: number,
  intensity: number,
): number {
  const dur = Math.max(4, duration);
  const k1 = dur * 0.18;

  if (frame > dur) return 0;

  const opacity =
    frame <= k1
      ? 0.95 + (0.45 - 0.95) * (frame / k1)
      : 0.45 * (1 - (frame - k1) / (dur - k1));

  return Math.max(0, Math.min(1, opacity * intensity));
}

export function getGoldenSunlightOpacity(
  frame: number,
  duration: number,
  intensity: number,
): number {
  const dur = Math.max(4, duration);
  const k1 = dur * 0.18;
  const k2 = dur * 0.58;

  if (frame > dur) return 0;

  let opacity: number;

  if (frame <= k1) {
    opacity = 0.85 + (0.95 - 0.85) * (frame / k1);
  } else if (frame <= k2) {
    opacity = 0.95 + (0.38 - 0.95) * ((frame - k1) / (k2 - k1));
  } else {
    opacity = 0.38 * (1 - (frame - k2) / (dur - k2));
  }

  return Math.max(0, Math.min(1, opacity * intensity));
}

export function getFilmBurnOpacity(
  frame: number,
  duration: number,
  intensity: number,
): number {
  const dur = Math.max(4, duration);
  const k1 = dur * 0.18;
  const k2 = dur * 0.58;

  if (frame > dur) return 0;

  let opacity: number;

  if (frame <= k1) {
    opacity = 0.7 + (0.92 - 0.7) * (frame / k1);
  } else if (frame <= k2) {
    opacity = 0.92 + (0.42 - 0.92) * ((frame - k1) / (k2 - k1));
  } else {
    opacity = 0.42 * (1 - (frame - k2) / (dur - k2));
  }

  return Math.max(0, Math.min(1, opacity * intensity));
}

export function getEndFadeOpacity(
  spec: { endFadeOutFrames?: number; baseDurationFrames: number },
  frame: number,
): number {
  const fadeFrames = spec.endFadeOutFrames ?? 0;
  if (fadeFrames <= 0) return 0;
  return Math.max(
    0,
    Math.min(1, (frame - (spec.baseDurationFrames - fadeFrames)) / fadeFrames),
  );
}

export type V1CutEffects = {
  cameraFlashOpacity: number;
  goldenSunlightOpacity: number;
  /** 0 → 1 progress used to grow the golden sunlight radius. */
  goldenSunlightGrowth: number;
  filmBurnOpacity: number;
  /** Horizontal film burn travel as a fraction of frame width. */
  filmBurnTranslateXRatio: number;
  emeraldAura: boolean;
  crimsonNoir: boolean;
  themeAuraColor: string | null;
  themeAuraOpacity: number;
  scanlines: boolean;
  endFadeOpacity: number;
};

export function getV1CutEffects(
  spec: TemplateSpecV1,
  cut: BeatCutSpec,
  frame: number,
): V1CutEffects {
  const localFrame = frame - cut.startFrame;
  const duration = cut.endFrame - cut.startFrame;
  const lightFxDuration = Math.max(
    4,
    cut.lightFxFrames ?? Math.min(18, duration),
  );
  const intensity = cut.lightFxIntensity ?? 0.95;
  const progress = Math.max(0, Math.min(1, localFrame / lightFxDuration));
  const themeAuraOpacity =
    spec.themeAuraOpacity ?? V1_EFFECT_STYLE.themeAura.defaultOpacity;

  return {
    cameraFlashOpacity:
      cut.lightFx === "camera-flash"
        ? getCameraFlashOpacity(localFrame, lightFxDuration, intensity)
        : 0,
    goldenSunlightOpacity:
      cut.lightFx === "golden-sunlight"
        ? getGoldenSunlightOpacity(localFrame, lightFxDuration, intensity)
        : 0,
    goldenSunlightGrowth: progress,
    filmBurnOpacity:
      cut.lightFx === "film-burn"
        ? getFilmBurnOpacity(localFrame, lightFxDuration, intensity)
        : 0,
    filmBurnTranslateXRatio:
      V1_EFFECT_STYLE.filmBurn.translateStartRatio +
      V1_EFFECT_STYLE.filmBurn.translateTravelRatio * progress,
    emeraldAura: cut.filter === "emerald-aura",
    crimsonNoir: cut.filter === "crimson-noir",
    themeAuraColor:
      spec.themeAuraColor && themeAuraOpacity > 0 ? spec.themeAuraColor : null,
    themeAuraOpacity,
    scanlines: spec.scanlines === true,
    endFadeOpacity: getEndFadeOpacity(spec, frame),
  };
}
