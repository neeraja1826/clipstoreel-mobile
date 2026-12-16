
import type {
  BeatCutSpec,
  BeatMotionType,
  BeatTransitionInType,
  TemplateSpecV1,
} from "./templateSpec";

import {
  MOTION_PARAMETERS,
  MOTION_TIMING,
  TRANSITION_PARAMETERS,
} from "../constants/motionPresets";

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const easeOutCubic = (t: number) =>
  1 - Math.pow(1 - t, 3);

export const easeInOutCubic = (t: number) =>
  t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const easeOutExp = (t: number) =>
  t === 1 ? 1 : 1 - Math.pow(2, -10 * t);

export function lerpPiecewise(
  frame: number,
  input: number[],
  output: number[],
  easeFn?: (t: number) => number,
): number {
  if (frame <= input[0]) return output[0];

  const last = input.length - 1;

  if (frame >= input[last]) return output[last];

  for (let i = 0; i < last; i++) {
    if (frame >= input[i] && frame <= input[i + 1]) {
      const span = Math.max(
        0.000001,
        input[i + 1] - input[i],
      );

      const rawT = clamp(
        (frame - input[i]) / span,
        0,
        1,
      );

      const t = easeFn ? easeFn(rawT) : rawT;

      return output[i] + (output[i + 1] - output[i]) * t;
    }
  }

  return output[last];
}

export type MotionState = {
  scale: number;
  translateX: number;
  translateY: number;
  rotateDeg: number;
  skewXDeg: number;
};

export type TransitionState = {
  opacity: number;
  translateX: number;
  translateY: number;
  extraScale: number;
  blur: number;
  flashOpacity: number;
  flashColor: string;

  /** 0..150 percentage used by the web diagonal-wipe polygon. */
  wipeProgress: number;
};

export type ActiveCutState = {
  cut: BeatCutSpec;
  cutIndex: number;
  localFrame: number;
  duration: number;
  safeDuration: number;
  slotIndex: number;
};

export function getActiveCut(
  spec: TemplateSpecV1,
  frame: number,
): ActiveCutState | null {
  const totalFrames = Math.max(
    1,
    spec.baseDurationFrames,
  );

  const safeFrame = clamp(
    Math.floor(frame),
    0,
    totalFrames - 1,
  );

  const cutIndex = spec.cuts.findIndex(
    (cut) =>
      safeFrame >= cut.startFrame &&
      safeFrame < cut.endFrame,
  );

  if (cutIndex === -1) return null;

  const cut = spec.cuts[cutIndex];

  const duration = Math.max(
    1,
    cut.endFrame - cut.startFrame,
  );

  return {
    cut,
    cutIndex,
    localFrame: safeFrame - cut.startFrame,
    duration,
    safeDuration: Math.max(2, duration),
    slotIndex: cut.slotIndex,
  };
}

export function getMotionState(
  motion: BeatMotionType | undefined,
  frame: number,
  duration: number,
): MotionState {
  const f = Math.max(0, frame);
  const d = Math.max(2, duration);

  const state: MotionState = {
    scale: 1,
    translateX: 0,
    translateY: 0,
    rotateDeg: 0,
    skewXDeg: 0,
  };

  switch (motion ?? "static") {
    case "punch-in":
      state.scale = lerpPiecewise(
        f,
        [0, MOTION_TIMING.punchFrame, d],
        [
          MOTION_PARAMETERS["punch-in"].punchScale,
          1.04,
          1,
        ],
        easeOutCubic,
      );
      break;

    case "punch-out":
      state.scale = lerpPiecewise(
        f,
        [0, MOTION_TIMING.punchFrame, d],
        [
          1,
          1.07,
          MOTION_PARAMETERS["punch-out"].punchScale,
        ],
        easeOutCubic,
      );
      break;

    case "slow-zoom-in":
      state.scale = lerpPiecewise(
        f,
        [0, d],
        [1, MOTION_PARAMETERS["slow-zoom-in"].punchScale],
      );
      break;

    case "slow-zoom-out":
      state.scale = lerpPiecewise(
        f,
        [0, d],
        [MOTION_PARAMETERS["slow-zoom-out"].punchScale, 1],
      );
      break;

    case "pan-left":
      state.scale = 1.1;
      state.translateX = lerpPiecewise(
        f,
        [0, d],
        [
          MOTION_PARAMETERS["pan-left"].panDistance,
          -MOTION_PARAMETERS["pan-left"].panDistance,
        ],
      );
      break;

    case "pan-right":
      state.scale = 1.1;
      state.translateX = lerpPiecewise(
        f,
        [0, d],
        [
          -MOTION_PARAMETERS["pan-right"].panDistance,
          MOTION_PARAMETERS["pan-right"].panDistance,
        ],
      );
      break;

    case "tilt-up":
      state.scale = 1.1;
      state.translateY = lerpPiecewise(
        f,
        [0, d],
        [
          MOTION_PARAMETERS["tilt-up"].tiltDistance,
          -MOTION_PARAMETERS["tilt-up"].tiltDistance,
        ],
      );
      break;

    case "shake": {
      const decay = lerpPiecewise(
        f,
        [0, MOTION_TIMING.shakeDecayFrames],
        [1, 0],
      );

      state.translateX =
        Math.sin(f * 2.7) *
        MOTION_PARAMETERS.shake.panDistance *
        decay;

      state.translateY =
        Math.cos(f * 3.1) *
        MOTION_PARAMETERS.shake.tiltDistance *
        decay;

      state.scale = 1.07 + 0.05 * decay;
      break;
    }

    case "pendulum":
      state.scale = 1.09;
      state.rotateDeg =
        Math.sin((f / d) * Math.PI) *
        MOTION_PARAMETERS.pendulum.rotateDegrees;
      break;

    case "static":
    default:
      break;
  }

  return state;
}

export function getTransitionState(
  cut: BeatCutSpec,
  frame: number,
  duration: number,
  defaultFlashColor = "#FFFFFF",
): TransitionState {
  const f = Math.max(0, frame);
  const d = Math.max(1, duration);

  const tDur = Math.min(
    MOTION_TIMING.transitionMaxFrames,
    Math.max(
      MOTION_TIMING.transitionMinFrames,
      Math.floor(d * MOTION_TIMING.transitionDurationRatio),
    ),
  );

  const state: TransitionState = {
    opacity: 1,
    translateX: 0,
    translateY: 0,
    extraScale: 1,
    blur: 0,
    flashOpacity: 0,
    flashColor: cut.flashColor || defaultFlashColor,
    wipeProgress: 150,
  };

  const transition: BeatTransitionInType =
    cut.transitionIn ?? "cut";

  switch (transition) {
    case "fade":
      state.opacity = lerpPiecewise(
        f,
        [0, tDur],
        [0, 1],
      );
      break;

    case "flash": {
      const peak =
        cut.flashOpacity ?? TRANSITION_PARAMETERS.flashPeak;

      state.flashOpacity = lerpPiecewise(
        f,
        [
          0,
          MOTION_TIMING.flashPeakFrame,
          MOTION_TIMING.flashEndFrame,
        ],
        [peak, peak * 0.75, 0],
      );
      break;
    }

    case "whip-up":
      state.translateY = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.maxTranslateWhipUp, 0],
        easeOutCubic,
      );

      state.blur = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.whipBlurAmount, 0],
      );
      break;

    case "whip-down":
      state.translateY = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.maxTranslateWhipDown, 0],
        easeOutCubic,
      );

      state.blur = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.whipBlurAmount, 0],
      );
      break;

    case "whip-left":
      state.translateX = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.maxTranslateWhipLeft, 0],
        easeOutCubic,
      );

      state.blur = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.whipBlurAmount, 0],
      );
      break;

    case "whip-right":
      state.translateX = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.maxTranslateWhipRight, 0],
        easeOutCubic,
      );

      state.blur = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.whipBlurAmount, 0],
      );
      break;

    case "zoom-burst":
      state.extraScale = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.zoomBurstScale, 1],
        easeOutExp,
      );

      state.blur = lerpPiecewise(
        f,
        [0, tDur],
        [TRANSITION_PARAMETERS.zoomBurstBlurAmount, 0],
      );
      break;

    case "glitch":
      if (f < 4) {
        const gx =
          f % 2 === 0
            ? TRANSITION_PARAMETERS.glitchOffset
            : -TRANSITION_PARAMETERS.glitchOffset;

        state.translateX = gx;
      }
      break;

    case "optical-dissolve":
      state.opacity = lerpPiecewise(
        f,
        [0, MOTION_TIMING.opticalDissolveOpacityEndFrame],
        [0, 1],
      );

      state.blur = lerpPiecewise(
        f,
        [
          0,
          MOTION_TIMING.opticalDissolveBlurMidFrame,
          MOTION_TIMING.opticalDissolveBlurEndFrame,
        ],
        [
          TRANSITION_PARAMETERS.opticalDissolveStartBlur,
          TRANSITION_PARAMETERS.opticalDissolveMidBlur,
          0,
        ],
      );
      break;

    case "blur-snap-h": {
      const p = lerpPiecewise(
        f,
        [0, MOTION_TIMING.blurSnapMovementFrames],
        [0, 1],
        easeOutCubic,
      );

      state.translateX += lerpPiecewise(
        p,
        [0, 1],
        [
          TRANSITION_PARAMETERS.blurSnapHorizontalOffset,
          0,
        ],
      );

      state.opacity = lerpPiecewise(
        f,
        [0, MOTION_TIMING.blurSnapOpacityFrames],
        [0, 1],
      );

      state.blur = lerpPiecewise(
        p,
        [0, MOTION_TIMING.blurSnapPeakProgress, 1],
        [
          TRANSITION_PARAMETERS.blurAmount,
          TRANSITION_PARAMETERS.blurSnapMidAmount,
          0,
        ],
      );
      break;
    }

    case "blur-snap-v": {
      const p = lerpPiecewise(
        f,
        [0, MOTION_TIMING.blurSnapMovementFrames],
        [0, 1],
        easeOutCubic,
      );

      state.translateY += lerpPiecewise(
        p,
        [0, 1],
        [
          TRANSITION_PARAMETERS.blurSnapVerticalOffset,
          0,
        ],
      );

      state.opacity = lerpPiecewise(
        f,
        [0, MOTION_TIMING.blurSnapOpacityFrames],
        [0, 1],
      );

      state.blur = lerpPiecewise(
        p,
        [0, MOTION_TIMING.blurSnapPeakProgress, 1],
        [
          TRANSITION_PARAMETERS.blurAmount,
          TRANSITION_PARAMETERS.blurSnapMidAmount,
          0,
        ],
      );
      break;
    }

    case "diagonal-wipe": {
      // Preserve the web renderer's transition duration.
      const wipeDur = Math.min(
        MOTION_TIMING.diagonalWipeMaxFrames,
        Math.max(
          MOTION_TIMING.diagonalWipeMinFrames,
          Math.floor(d * MOTION_TIMING.transitionDurationRatio),
        ),
      );

      // Progress from 0 to 150 using ease-in-out cubic.
      const progress = lerpPiecewise(
        f,
        [0, wipeDur],
        [0, MOTION_TIMING.diagonalWipeMaxProgress],
        easeInOutCubic,
      );

      state.wipeProgress = progress;
      break;
    }

    case "cut":
    default:
      break;
  }

  return state;
}

export function getFrameState(
  spec: TemplateSpecV1,
  frame: number,
) {
  const active = getActiveCut(spec, frame);

  if (!active) return null;

  const motion = getMotionState(
    active.cut.motion,
    active.localFrame,
    active.safeDuration,
  );

  const transition = getTransitionState(
    active.cut,
    active.localFrame,
    active.duration,
    spec.defaultFlashColor,
  );

  return {
    ...active,
    motion,
    transition,
    totalFrames: spec.baseDurationFrames,
    fps: spec.fps,
  };
}

export function getPreviousCutState(
  spec: TemplateSpecV1,
  currentCutIndex: number,
) {
  const previousIndex = currentCutIndex - 1;

  if (previousIndex < 0 || previousIndex >= spec.cuts.length) {
    return null;
  }

  const cut = spec.cuts[previousIndex];
  const duration = Math.max(1, cut.endFrame - cut.startFrame);
  const localFrame = duration - 1;

  const safeDuration = Math.max(2, duration);

  const motion = getMotionState(
    cut.motion,
    localFrame,
    safeDuration,
  );

  const transition = getTransitionState(
    cut,
    localFrame,
    duration,
    spec.defaultFlashColor,
  );

  return {
    cut,
    cutIndex: previousIndex,
    localFrame,
    duration,
    safeDuration,
    slotIndex: cut.slotIndex,
    motion,
    transition,
  };
}
