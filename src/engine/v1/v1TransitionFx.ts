import {
  BlendMode,
  ClipOp,
  FontSlant,
  PaintStyle,
  Skia,
  TextAlign,
  TextDirection,
  TileMode,
  type SkImage,
} from "@shopify/react-native-skia";
import {
  buildColorFilterMatrix,
  clamp,
  drawCoverImage,
  drawRadialWash,
  drawScreenFlash,
  drawTextParagraph,
  easeInCubic,
  easeInOutCubic,
  easeInOutQuad,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutExp,
  getImageAt,
  interpolateRange,
  lerp,
  remotionSpring,
  safeSkColor,
  type SkiaCanvas,
} from "./v1SkiaPrimitives";
import {
  getSkiaFontProvider,
  WEB_FONT_PRESETS,
  type WebFontPreset,
} from "../skiaFonts";

export type SceneTransitionPreset =
  | "optical-dissolve"
  | "droplet-reveal"
  | "brush-sweep"
  | "whip-pan"
  | "diagonal-feather"
  | "wave-whip"
  | "double-exposure"
  | "horizontal-blur-snap"
  | "vertical-blur-snap"
  | "thumb-diagonal";

export type SpeedRampStyle =
  | "flash-zoom"
  | "vertical-streak"
  | "tilted-whip"
  | "defocus-zoom"
  | "exposure-whip"
  | "vignette-punch";

function drawRoundedPath(
  canvas: SkiaCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: [number, number, number, number],
  fillColor: string,
  opacity = 1,
  strokeWidth = 0,
  strokeColor = "#FFFFFF",
) {
  const [tl, tr, br, bl] = radii;
  const path = Skia.Path.MakeFromSVGString(
    `M ${x + tl} ${y} L ${x + w - tr} ${y} Q ${x + w} ${y} ${x + w} ${y + tr} L ${x + w} ${y + h - br} Q ${x + w} ${y + h} ${x + w - br} ${y + h} L ${x + bl} ${y + h} Q ${x} ${y + h} ${x} ${y + h - bl} L ${x} ${y + tl} Q ${x} ${y} ${x + tl} ${y} Z`,
  );
  if (!path) return;
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  fill.setColor(safeSkColor(fillColor));
  fill.setAlphaf(clamp(opacity, 0, 1));
  canvas.drawPath(path, fill);
  fill.dispose();
  if (strokeWidth > 0) {
    const stroke = Skia.Paint();
    stroke.setAntiAlias(true);
    stroke.setStyle(PaintStyle.Stroke);
    stroke.setStrokeWidth(strokeWidth);
    stroke.setColor(safeSkColor(strokeColor));
    stroke.setAlphaf(clamp(opacity, 0, 1));
    canvas.drawPath(path, stroke);
    stroke.dispose();
  }
  path.dispose();
}

export function drawLinearGradientBox(
  canvas: SkiaCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  startPt: { x: number; y: number },
  endPt: { x: number; y: number },
  colors: string[],
  positions: number[],
  opacity = 1,
  blendMode?: BlendMode,
) {
  if (opacity <= 0.004 || w <= 0 || h <= 0) return;
  const shader = Skia.Shader.MakeLinearGradient(
    startPt,
    endPt,
    colors.map((c) => safeSkColor(c)),
    positions,
    TileMode.Clamp,
  );
  const paint = Skia.Paint();
  paint.setShader(shader);
  paint.setAlphaf(clamp(opacity, 0, 1));
  if (blendMode !== undefined) paint.setBlendMode(blendMode);
  canvas.drawRect(Skia.XYWHRect(x, y, w, h), paint);
  paint.dispose();
  shader.dispose();
}

export function drawContinuousWarmWash(
  canvas: SkiaCanvas,
  w: number,
  h: number,
  variant: "gold-16" | "gold-14" | "gold-vintage" = "gold-16",
) {
  if (variant === "gold-14") {
    drawRadialWash(
      canvas,
      w * 0.8,
      h * 0.18,
      Math.hypot(w * 0.8, h * 0.82),
      [
        "rgba(253,224,71,0.14)",
        "rgba(245,158,11,0.08)",
        "rgba(0,0,0,0.25)",
      ],
      [0, 0.45, 1],
      1,
      BlendMode.Screen,
    );
    return;
  }
  if (variant === "gold-vintage") {
    drawRadialWash(
      canvas,
      w * 0.78,
      h * 0.18,
      Math.hypot(w * 0.78, h * 0.82),
      [
        "rgba(254,240,138,0.18)",
        "rgba(245,158,11,0.11)",
        "rgba(0,0,0,0.34)",
      ],
      [0, 0.42, 1],
      1,
      BlendMode.Screen,
    );
    return;
  }
  drawRadialWash(
    canvas,
    w * 0.82,
    h * 0.18,
    Math.hypot(w * 0.82, h * 0.82),
    [
      "rgba(254,240,138,0.16)",
      "rgba(245,158,11,0.09)",
      "rgba(0,0,0,0.22)",
    ],
    [0, 0.45, 1],
    1,
    BlendMode.Screen,
  );
}

/**
 * Exact Skia implementation of `SceneTransitionFX` from frontend Remotion.
 */
export function drawSceneTransitionFx(
  canvas: SkiaCanvas,
  opts: {
    fromImg: SkImage | null;
    toImg: SkImage | null;
    w: number;
    h: number;
    localFrame: number;
    durationInFrames?: number;
    preset?: SceneTransitionPreset;
    targetScale?: number;
    diagonalDirection?: "right-top" | "left-bottom";
    gyroOffsetX?: number;
    gyroOffsetY?: number;
    gyroRotateDeg?: number;
    baseMatrix?: { contrast?: number; saturate?: number; brightness?: number; sepia?: number };
    opacity?: number;
  },
) {
  const {
    fromImg,
    toImg,
    w,
    h,
    localFrame,
    durationInFrames = 15,
    preset = "optical-dissolve",
    targetScale = 1,
    diagonalDirection = "right-top",
    gyroOffsetX = 0,
    gyroOffsetY = 0,
    gyroRotateDeg = 0,
    baseMatrix,
    opacity = 1,
  } = opts;

  if (opacity <= 0.004) return;
  const scaleFactor = w / 1080;
  const isTransitioning =
    Boolean(fromImg) && localFrame >= 0 && localFrame < durationInFrames;
  const progress = clamp(localFrame / Math.max(1, durationInFrames), 0, 1);

  const hasGyro =
    gyroOffsetX !== 0 || gyroOffsetY !== 0 || gyroRotateDeg !== 0;

  canvas.save();
  try {
    if (hasGyro) {
      canvas.translate(w / 2 + gyroOffsetX * scaleFactor, h / 2 + gyroOffsetY * scaleFactor);
      if (gyroRotateDeg !== 0) canvas.rotate(gyroRotateDeg, 0, 0);
      canvas.translate(-w / 2, -h / 2);
    }

    const withBase = (extra?: {
      brightness?: number;
      contrast?: number;
      saturate?: number;
    }) => {
      if (!baseMatrix && !extra) return undefined;
      return buildColorFilterMatrix({
        contrast: (baseMatrix?.contrast ?? 1) * (extra?.contrast ?? 1),
        saturate: (baseMatrix?.saturate ?? 1) * (extra?.saturate ?? 1),
        brightness: (baseMatrix?.brightness ?? 1) * (extra?.brightness ?? 1),
        sepia: baseMatrix?.sepia ?? 0,
      });
    };

    if (preset === "thumb-diagonal") {
      const dirSign = diagonalDirection === "right-top" ? 1 : -1;
      const whipP = easeOutCubic(clamp(localFrame / 5, 0, 1));
      const holdP = clamp(localFrame / Math.max(6, durationInFrames), 0, 1);

      const whipOffsetX = lerp(-58 * dirSign, 0, whipP) * scaleFactor;
      const whipOffsetY = lerp(58 * dirSign, 0, whipP) * scaleFactor;
      const driftX = lerp(-18 * dirSign, 34 * dirSign, holdP) * scaleFactor;
      const driftY = lerp(18 * dirSign, -34 * dirSign, holdP) * scaleFactor;
      const tiltDeg = lerp(-0.6 * dirSign, 1.65 * dirSign, holdP);

      const totalX = whipOffsetX + driftX;
      const totalY = whipOffsetY + driftY;
      const outX = lerp(0, 75 * dirSign, whipP) * scaleFactor;
      const outY = lerp(0, -75 * dirSign, whipP) * scaleFactor;
      const inOpacity = fromImg ? clamp(localFrame / 3, 0, 1) : 1;
      const isBlurring = localFrame >= 0 && localFrame < 5;
      const blurAmount = isBlurring
        ? interpolateRange(localFrame, [0, 2, 5], [26, 16, 0]) * scaleFactor
        : 0;
      const safeScale = Math.max(1.14, targetScale);

      if (isBlurring && fromImg) {
        drawCoverImage(canvas, fromImg, 0, 0, w, h, {
          translateX: outX,
          translateY: outY,
          scale: safeScale,
          blurX: blurAmount,
          blurY: blurAmount * 0.85,
          opacity,
          matrix: withBase(),
        });
      }
      drawCoverImage(canvas, toImg, 0, 0, w, h, {
        translateX: totalX,
        translateY: totalY,
        rotateDeg: tiltDeg,
        scale: safeScale,
        blurX: isBlurring ? blurAmount : 0,
        blurY: isBlurring ? blurAmount * 0.85 : 0,
        opacity: inOpacity * opacity,
        matrix: withBase(),
      });
      return;
    }

    if (preset === "horizontal-blur-snap") {
      const snapFrames = 7;
      const isSnapping = localFrame >= 0 && localFrame < snapFrames;
      const snapProg = easeOutCubic(clamp(localFrame / snapFrames, 0, 1));
      const blurX = isSnapping
        ? interpolateRange(snapProg, [0, 0.35, 1], [38, 22, 0]) * scaleFactor
        : 0;
      const shiftX = (isSnapping ? lerp(42, 0, snapProg) : 0) * scaleFactor;
      const inOpacity = isSnapping ? clamp(localFrame / 3, 0, 1) : 1;

      const outTx = shiftX - 42 * scaleFactor;
      const outScale = Math.max(1.04, 1 + (Math.abs(outTx) * 2.15) / w);
      const inScale = Math.max(targetScale, 1 + (Math.abs(shiftX) * 2.15) / w);

      if (isSnapping && fromImg) {
        drawCoverImage(canvas, fromImg, 0, 0, w, h, {
          translateX: outTx,
          scale: outScale,
          blurX,
          blurY: 0,
          opacity,
          matrix: withBase(),
        });
      }
      drawCoverImage(canvas, toImg, 0, 0, w, h, {
        translateX: shiftX,
        scale: inScale,
        blurX,
        blurY: 0,
        opacity: inOpacity * opacity,
        matrix: withBase(),
      });
      return;
    }

    if (preset === "vertical-blur-snap") {
      const snapFrames = 7;
      const isSnapping = localFrame >= 0 && localFrame < snapFrames;
      const snapProg = easeOutCubic(clamp(localFrame / snapFrames, 0, 1));
      const blurY = isSnapping
        ? interpolateRange(snapProg, [0, 0.35, 1], [42, 24, 0]) * scaleFactor
        : 0;
      const shiftY = (isSnapping ? lerp(40, 0, snapProg) : 0) * scaleFactor;
      const inOpacity = isSnapping ? clamp(localFrame / 3, 0, 1) : 1;
      const outTy = shiftY - 40 * scaleFactor;
      const outScale = Math.max(1.04, 1 + (Math.abs(outTy) * 2.15) / h);
      const inScale = Math.max(targetScale, 1 + (Math.abs(shiftY) * 2.15) / h);

      if (isSnapping && fromImg) {
        drawCoverImage(canvas, fromImg, 0, 0, w, h, {
          translateY: outTy,
          scale: outScale,
          blurX: 0,
          blurY,
          opacity,
          matrix: withBase(),
        });
      }
      drawCoverImage(canvas, toImg, 0, 0, w, h, {
        translateY: shiftY,
        scale: inScale,
        blurX: 0,
        blurY,
        opacity: inOpacity * opacity,
        matrix: withBase(),
      });
      return;
    }

    if (preset === "double-exposure") {
      const inOpacity = isTransitioning
        ? interpolateRange(easeOutCubic(progress), [0, 0.75, 1], [0, 0.88, 1])
        : 1;
      const ghostOpacity = isTransitioning
        ? interpolateRange(progress, [0, 0.45, 1], [0.85, 0.48, 0])
        : 0;
      const ghostScale = isTransitioning ? lerp(1.04, 1.12, progress) : 1;
      const ghostTranslateX =
        (isTransitioning ? lerp(0, -18, progress) : 0) * scaleFactor;
      const inTranslateX =
        (isTransitioning ? lerp(16, 0, easeOutCubic(progress)) : 0) * scaleFactor;
      const inBrightness = interpolateRange(
        localFrame,
        [0, 3, 14],
        [1.28, 1.16, 1.0],
      );

      drawCoverImage(canvas, toImg, 0, 0, w, h, {
        translateX: inTranslateX,
        scale: Math.max(targetScale, 1 + (Math.abs(inTranslateX) * 2.15) / w),
        opacity: inOpacity * opacity,
        matrix: withBase({ brightness: inBrightness }),
      });

      if (isTransitioning && fromImg && ghostOpacity > 0.01) {
        drawCoverImage(canvas, fromImg, 0, 0, w, h, {
          translateX: ghostTranslateX,
          scale: ghostScale,
          blur: 3 * scaleFactor,
          opacity: ghostOpacity * opacity,
          blendMode: BlendMode.Screen,
          matrix: withBase({ brightness: 1.1 }),
        });
      }
      return;
    }

    if (preset === "droplet-reveal") {
      if (fromImg && isTransitioning) {
        drawCoverImage(canvas, fromImg, 0, 0, w, h, {
          opacity,
          matrix: withBase(),
        });
      }
      if (!isTransitioning) {
        drawCoverImage(canvas, toImg, 0, 0, w, h, {
          scale: targetScale,
          opacity,
          matrix: withBase(),
        });
        return;
      }

      const droplets = [
        { cx: 340, cy: 360, delay: 0.0, maxR: 1150 },
        { cx: 740, cy: 480, delay: 0.06, maxR: 1100 },
        { cx: 480, cy: 860, delay: 0.03, maxR: 1250 },
        { cx: 820, cy: 920, delay: 0.09, maxR: 1050 },
        { cx: 260, cy: 1320, delay: 0.05, maxR: 1150 },
        { cx: 680, cy: 1460, delay: 0.02, maxR: 1200 },
      ];
      const sy = h / 1920;
      const circleSvgParts: string[] = [];
      for (const d of droplets) {
        const p = easeOutCubic(
          clamp((progress - d.delay) / Math.max(0.01, Math.min(1, d.delay + 0.78) - d.delay), 0, 1),
        );
        const r = Math.max(0, p * d.maxR * scaleFactor);
        if (r > 0.5) {
          const cx = d.cx * scaleFactor;
          const cy = d.cy * sy;
          circleSvgParts.push(
            `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`,
          );
        }
      }
      const revealZoom = lerp(1.06, targetScale, easeOutCubic(progress));
      const clipPath = circleSvgParts.length
        ? Skia.Path.MakeFromSVGString(circleSvgParts.join(" "))
        : null;
      if (clipPath) {
        canvas.save();
        canvas.clipPath(clipPath, ClipOp.Intersect, true);
        drawCoverImage(canvas, toImg, 0, 0, w, h, {
          scale: revealZoom,
          opacity,
          matrix: withBase(),
        });
        canvas.restore();
        clipPath.dispose();
      }
      return;
    }

    if (preset === "brush-sweep") {
      if (isTransitioning && fromImg) {
        drawCoverImage(canvas, fromImg, 0, 0, w, h, {
          opacity,
          matrix: withBase(),
        });
      }
      const incomingZoom = lerp(1.08, targetScale, easeOutCubic(progress));
      const inOpacity = isTransitioning
        ? interpolateRange(easeInOutCubic(progress), [0, 0.85, 1], [0, 0.92, 1])
        : 1;
      const sweepShiftX =
        (isTransitioning ? lerp(36, 0, easeOutCubic(progress)) : 0) * scaleFactor;
      const sweepBlur =
        (isTransitioning ? interpolateRange(progress, [0, 0.4, 1], [14, 6, 0]) : 0) *
        scaleFactor;
      const sweepBright = isTransitioning
        ? interpolateRange(progress, [0, 0.25, 1], [1.35, 1.15, 1])
        : 1;

      drawCoverImage(canvas, toImg, 0, 0, w, h, {
        translateX: sweepShiftX,
        scale: Math.max(incomingZoom, 1 + (Math.abs(sweepShiftX) * 2.15) / w),
        blur: sweepBlur,
        opacity: inOpacity * opacity,
        matrix: withBase({ brightness: sweepBright }),
      });
      return;
    }

    if (preset === "wave-whip") {
      const waveFrames = 7;
      const isWaving = localFrame >= 0 && localFrame < waveFrames;
      const waveP = easeOutCubic(clamp(localFrame / waveFrames, 0, 1));
      const blurX =
        (isWaving ? interpolateRange(waveP, [0, 0.3, 1], [26, 18, 0]) : 0) *
        scaleFactor;
      const slideX = (isWaving ? lerp(42, 0, waveP) : 0) * scaleFactor;
      const dispScale = isWaving
        ? interpolateRange(waveP, [0, 0.25, 1], [65, 45, 0]) * scaleFactor
        : 0;
      const punchScale = Math.max(
        interpolateRange(localFrame, [0, 4, 14], [1.14, 1.05, targetScale]),
        isWaving ? 1.16 : targetScale,
      );

      if (isWaving && dispScale > 1 && toImg) {
        const bands = 12;
        const bandH = h / bands;
        for (let b = 0; b < bands; b++) {
          const waveOffset = Math.sin(b * 1.1 + localFrame * 1.8) * dispScale * 0.42;
          canvas.save();
          canvas.clipRect(Skia.XYWHRect(0, b * bandH, w, bandH + 1), ClipOp.Intersect, true);
          drawCoverImage(canvas, toImg, 0, 0, w, h, {
            translateX: slideX + waveOffset,
            scale: punchScale,
            blurX,
            blurY: 0,
            opacity,
            matrix: withBase(),
          });
          canvas.restore();
        }
      } else {
        drawCoverImage(canvas, toImg, 0, 0, w, h, {
          translateX: slideX,
          scale: punchScale,
          blurX,
          blurY: 0,
          opacity,
          matrix: withBase(),
        });
      }
      return;
    }

    if (preset === "whip-pan") {
      if (isTransitioning && fromImg) {
        const ep = easeInOutCubic(progress);
        const outX = lerp(0, -w, ep);
        const inX = lerp(w, 0, ep);
        const blur = interpolateRange(progress, [0, 0.5, 1], [0, 24, 0]) * scaleFactor;
        drawCoverImage(canvas, fromImg, outX, 0, w, h, {
          scale: 1.06,
          blurX: blur,
          blurY: 0,
          opacity,
          matrix: withBase(),
        });
        drawCoverImage(canvas, toImg, inX, 0, w, h, {
          scale: targetScale,
          blurX: blur,
          blurY: 0,
          opacity,
          matrix: withBase(),
        });
        return;
      }
      drawCoverImage(canvas, toImg, 0, 0, w, h, {
        scale: targetScale,
        opacity,
        matrix: withBase(),
      });
      return;
    }

    // Default: "optical-dissolve"
    const exposureBrightness = interpolateRange(
      localFrame,
      [0, 2, 8, 18],
      [1.85, 2.05, 1.25, 1.0],
    );
    const exposureContrast = interpolateRange(
      localFrame,
      [0, 3, 16],
      [0.86, 0.9, 1.0],
    );
    const exposureBlur =
      interpolateRange(localFrame, [0, 3, 12], [6, 3, 0]) * scaleFactor;
    const inOpacity = isTransitioning ? clamp(localFrame / 5, 0, 1) : 1;

    if (isTransitioning && fromImg) {
      const outBright = interpolateRange(localFrame, [0, 5], [1.1, 1.9]);
      drawCoverImage(canvas, fromImg, 0, 0, w, h, {
        opacity,
        matrix: withBase({ brightness: outBright }),
      });
    }
    drawCoverImage(canvas, toImg, 0, 0, w, h, {
      scale: targetScale,
      blur: exposureBlur,
      opacity: inOpacity * opacity,
      matrix: withBase({
        brightness: exposureBrightness,
        contrast: exposureContrast,
      }),
    });
  } finally {
    canvas.restore();
  }
}

export function drawSpeedRampSlideFx(
  canvas: SkiaCanvas,
  opts: {
    fromImg: SkImage | null;
    toImg: SkImage | null;
    w: number;
    h: number;
    localFrame: number;
    slotDuration: number;
    stylePreset: SpeedRampStyle;
  },
) {
  const { fromImg, toImg, w, h, localFrame, slotDuration, stylePreset } = opts;
  const scaleFactor = w / 1080;
  const dur = Math.max(8, slotDuration);
  const whipFrames = Math.min(7, Math.floor(dur * 0.45));
  const dipStartFrame = Math.max(whipFrames + 1, dur - 4);
  const enterProgress = easeOutCubic(clamp(localFrame / whipFrames, 0, 1));

  const baseEnterScale =
    stylePreset === "defocus-zoom"
      ? lerp(1.26, 1.02, enterProgress)
      : stylePreset === "vignette-punch"
        ? lerp(1.22, 1.02, enterProgress)
        : lerp(1.16, 1.02, enterProgress);

  const preCutPull =
    localFrame >= dipStartFrame
      ? easeInCubic(clamp((localFrame - dipStartFrame) / Math.max(1, dur - dipStartFrame), 0, 1)) *
        0.05
      : 0;
  const totalScale = baseEnterScale + preCutPull;

  const endExposureDip =
    localFrame >= dipStartFrame
      ? lerp(
          1.0,
          0.36,
          easeInQuad(clamp((localFrame - dipStartFrame) / Math.max(1, dur - dipStartFrame), 0, 1)),
        )
      : 1.0;

  const enterBrightness =
    stylePreset === "flash-zoom" || stylePreset === "exposure-whip"
      ? interpolateRange(localFrame, [0, 2, 8], [1.95, 1.55, 1.0])
      : interpolateRange(localFrame, [0, 4], [1.25, 1.0]);

  const activeBrightness = enterBrightness * endExposureDip;

  let blurX = 0;
  let blurY = 0;
  let shiftX = 0;
  let shiftY = 0;
  let rotateDeg = 0;

  if (stylePreset === "vertical-streak") {
    blurY = interpolateRange(enterProgress, [0, 0.35, 1], [52, 28, 0]) * scaleFactor;
    shiftY = lerp(64, 0, enterProgress) * scaleFactor;
  } else if (stylePreset === "exposure-whip") {
    blurX = interpolateRange(enterProgress, [0, 0.35, 1], [48, 24, 0]) * scaleFactor;
    shiftX = lerp(56, 0, enterProgress) * scaleFactor;
  } else if (stylePreset === "tilted-whip") {
    blurX = interpolateRange(enterProgress, [0, 0.4, 1], [28, 14, 0]) * scaleFactor;
    blurY = blurX;
    rotateDeg = lerp(-5.5, 0, enterProgress);
    shiftX = lerp(-42, 0, enterProgress) * scaleFactor;
  } else if (stylePreset === "defocus-zoom") {
    blurX = interpolateRange(enterProgress, [0, 0.5, 1], [24, 12, 0]) * scaleFactor;
    blurY = blurX;
  } else {
    blurX = interpolateRange(enterProgress, [0, 0.35, 1], [18, 8, 0]) * scaleFactor;
    blurY = blurX;
  }

  if (fromImg && localFrame < 3) {
    drawCoverImage(canvas, fromImg, 0, 0, w, h, {
      translateX: -shiftX * 0.8,
      translateY: -shiftY * 0.8,
      scale: Math.max(1.08, 1 + (Math.abs(shiftX) * 1.8) / w, 1 + (Math.abs(shiftY) * 1.8) / h),
      blurX: blurX > 0.6 ? blurX : 0,
      blurY: blurY > 0.6 ? blurY : 0,
      matrix: buildColorFilterMatrix({ brightness: 0.6 }),
    });
  }

  const inOpacity = fromImg ? clamp(localFrame / 3, 0, 1) : 1;
  drawCoverImage(canvas, toImg, 0, 0, w, h, {
    translateX: shiftX,
    translateY: shiftY,
    rotateDeg,
    scale: Math.max(totalScale, 1 + (Math.abs(shiftX) * 2.15) / w, 1 + (Math.abs(shiftY) * 2.15) / h),
    blurX: blurX > 0.6 ? blurX : 0,
    blurY: blurY > 0.6 ? blurY : 0,
    opacity: inOpacity,
    matrix: buildColorFilterMatrix({ brightness: activeBrightness, contrast: 1.04 }),
  });

  const darkVignetteOpacity =
    stylePreset === "vignette-punch"
      ? interpolateRange(localFrame, [0, 5, dur], [0.75, 0.35, 0.55])
      : 0.25;
  drawRadialWash(
    canvas,
    w / 2,
    h / 2,
    Math.hypot(w, h) * 0.52,
    ["rgba(0,0,0,0)", "rgba(0,0,0,0.88)"],
    [0.52, 1],
    darkVignetteOpacity,
  );

  if (stylePreset === "flash-zoom" && localFrame < 9) {
    const whiteOp = interpolateRange(localFrame, [0, 2, 9], [0.95, 0.75, 0]);
    if (whiteOp > 0.01) {
      drawRadialWash(
        canvas,
        w / 2,
        h / 2,
        Math.hypot(w, h) * 0.5,
        ["rgba(255,255,255,0.6)", "rgba(255,255,255,0.98)"],
        [0, 0.8],
        whiteOp,
        BlendMode.Screen,
      );
    }
  }
}

export function drawGoogleSearchBentoIntro(
  canvas: SkiaCanvas,
  images: (SkImage | null)[],
  frame: number,
  w: number,
  h: number,
  totalFrames = 311,
  fps = 30,
) {
  const s = w / 1080;
  const endFadeOut = interpolateRange(frame, [totalFrames - 13, totalFrames], [1, 0]);
  if (endFadeOut <= 0.004) return;

  const bg = Skia.Paint();
  bg.setColor(safeSkColor("#1f2024"));
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), bg);
  bg.dispose();

  const dockSpring =
    frame >= 114
      ? remotionSpring(frame - 114, fps, { damping: 15, stiffness: 120, mass: 0.8 })
      : 0;
  const logoTopPx = lerp(690, 130, dockSpring) * s;
  const logoScale = lerp(1.0, 0.72, dockSpring);
  const barTopPx = lerp(860, 265, dockSpring) * s;

  // White Google wordmark centered horizontally & scaled
  canvas.save();
  canvas.translate(w / 2, logoTopPx + 63 * s);
  canvas.scale(logoScale, logoScale);
  canvas.translate(-w / 2, -(logoTopPx + 63 * s));
  drawTextParagraph(canvas, "Google", w / 2, logoTopPx, w * 0.8, 126 * s, "#FFFFFF", {
    fontWeight: 600,
    letterSpacing: -3.5 * s,
    heightMultiplier: 1.0,
  });
  canvas.restore();

  // Search Pill Bar (#303134)
  drawRoundedPath(
    canvas,
    30 * s,
    barTopPx,
    w - 60 * s,
    108 * s,
    [54 * s, 54 * s, 54 * s, 54 * s],
    "#303134",
    1,
    1.5 * s,
    "rgba(255,255,255,0.08)",
  );

  const query = "Who's the cutest person in the world?";
  const typedCount = Math.floor(interpolateRange(frame, [4, 51], [0, query.length]));
  const isTyping = frame >= 4 && frame <= 51;
  const showCursor = isTyping || Math.floor(frame / 12) % 2 === 0;
  const visibleQuery = query.slice(0, typedCount);

  drawTextParagraph(
    canvas,
    visibleQuery,
    72 * s,
    barTopPx + 33 * s,
    w - 250 * s,
    34 * s,
    "#e8eaed",
    { align: "left", fontWeight: 400, letterSpacing: -0.2 * s },
  );

  if (showCursor) {
    const cursorX = Math.min(w - 190 * s, 72 * s + visibleQuery.length * 16.2 * s + 3 * s);
    const cp = Skia.Paint();
    cp.setColor(safeSkColor("#8ab4f8"));
    canvas.drawRRect(
      Skia.RRectXY(Skia.XYWHRect(cursorX, barTopPx + 33 * s, 3.5 * s, 42 * s), 2 * s, 2 * s),
      cp,
    );
    cp.dispose();
  }

  // Google Mic (colored 4-part icon) & Lens icons on right of pill
  const micCx = w - 134 * s;
  const iconCy = barTopPx + 54 * s;
  const iconPaint = Skia.Paint();
  iconPaint.setAntiAlias(true);
  iconPaint.setColor(safeSkColor("#4285F4"));
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(micCx - 5 * s, iconCy - 14 * s, 10 * s, 18 * s), 5 * s, 5 * s), iconPaint);
  iconPaint.setColor(safeSkColor("#34A853"));
  canvas.drawRect(Skia.XYWHRect(micCx - 2 * s, iconCy + 8 * s, 4 * s, 7 * s), iconPaint);
  iconPaint.setColor(safeSkColor("#FBBC05"));
  canvas.drawArc(Skia.XYWHRect(micCx - 11 * s, iconCy - 4 * s, 22 * s, 16 * s), 90, 90, false, iconPaint);
  iconPaint.setColor(safeSkColor("#EA4335"));
  canvas.drawArc(Skia.XYWHRect(micCx - 11 * s, iconCy - 4 * s, 22 * s, 16 * s), 0, 90, false, iconPaint);

  const lensCx = w - 78 * s;
  iconPaint.setStyle(PaintStyle.Stroke);
  iconPaint.setStrokeWidth(3.2 * s);
  iconPaint.setColor(safeSkColor("#FBBC05"));
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(lensCx - 13 * s, iconCy - 11 * s, 26 * s, 22 * s), 6 * s, 6 * s), iconPaint);
  iconPaint.setStyle(PaintStyle.Fill);
  iconPaint.setColor(safeSkColor("#4285F4"));
  canvas.drawCircle(lensCx, iconCy, 5 * s, iconPaint);
  iconPaint.setColor(safeSkColor("#EA4335"));
  canvas.drawCircle(lensCx + 8 * s, iconCy + 7 * s, 2.5 * s, iconPaint);
  iconPaint.dispose();

  // Tabs row (frame >= 117)
  const tabsOpacity = interpolateRange(frame, [117, 126], [0, 1]);
  if (tabsOpacity > 0.01) {
    const tabsY = (405 + lerp(28, 0, dockSpring)) * s;
    const tabs = ["All", "Images", "Short Videos", "Videos", "Shopping", "News"];
    let tx = 46 * s;
    tabs.forEach((label, idx) => {
      const tw = label.length * 16.5 * s + 10 * s;
      drawTextParagraph(
        canvas,
        label,
        tx,
        tabsY,
        tw + 20 * s,
        29 * s,
        idx === 0 ? "#ffffff" : "#9aa0a6",
        { align: "left", fontWeight: idx === 0 ? 600 : 500, opacity: tabsOpacity },
      );
      if (idx === 0) {
        const up = Skia.Paint();
        up.setColor(safeSkColor("#e8eaed"));
        up.setAlphaf(tabsOpacity);
        canvas.drawRRect(
          Skia.RRectXY(Skia.XYWHRect(tx, tabsY + 46 * s, tw * 0.72, 5 * s), 4 * s, 4 * s),
          up,
        );
        up.dispose();
      }
      tx += tw + 34 * s;
    });
    const lineP = Skia.Paint();
    lineP.setColor(safeSkColor("rgba(255,255,255,0.12)"));
    lineP.setAlphaf(tabsOpacity);
    canvas.drawRect(Skia.XYWHRect(36 * s, tabsY + 50 * s, w - 36 * s, 1.5 * s), lineP);
    lineP.dispose();
  }

  // Exact Bento Cards (Wave 1: 0..2 @ [125,152,179], Wave 2: 3..5 @ [216,240,264])
  const bentoSlots = [
    { x: 20, y: 510, w: 512, h: 1355, radii: [28, 8, 8, 28] as [number, number, number, number] },
    { x: 548, y: 510, w: 512, h: 669, radii: [8, 28, 8, 8] as [number, number, number, number] },
    { x: 548, y: 1196, w: 512, h: 669, radii: [8, 8, 28, 8] as [number, number, number, number] },
  ];

  const drawWave = (startFrames: number[], baseSlot: number, groupOpacity: number, groupScale: number) => {
    if (groupOpacity <= 0.005) return;
    startFrames.forEach((sf, idx) => {
      if (frame < sf) return;
      const lf = frame - sf;
      const pop = remotionSpring(lf, fps, { damping: 14, stiffness: 125, mass: 0.75 });
      const op = clamp(lf / 10, 0, 1) * groupOpacity;
      const ty = lerp(44, 0, pop) * s;
      const sc = lerp(0.88, 1.0, pop) * groupScale;
      const blurPx = lerp(12, 0, easeOutCubic(clamp(lf / 12, 0, 1))) * s;
      const imgSc = lerp(1.08, 1.0, clamp(lf / 95, 0, 1));
      const goldFlash = lf < 18 ? interpolateRange(lf, [0, 4, 18], [0, 0.65, 0]) : 0;

      const slot = bentoSlots[idx];
      const bx = slot.x * s;
      const by = slot.y * s + ty;
      const bw = slot.w * s;
      const bh = slot.h * s;
      const scaledRadii: [number, number, number, number] = [
        slot.radii[0] * s,
        slot.radii[1] * s,
        slot.radii[2] * s,
        slot.radii[3] * s,
      ];

      canvas.save();
      canvas.translate(bx + bw / 2, by + bh / 2);
      canvas.scale(sc, sc);
      canvas.translate(-(bx + bw / 2), -(by + bh / 2));

      drawRoundedPath(canvas, bx, by, bw, bh, scaledRadii, "#28292e", op, 1.5 * s, "rgba(255,255,255,0.14)");
      drawCoverImage(canvas, getImageAt(images, baseSlot + idx), bx, by, bw, bh, {
        radii: scaledRadii,
        scale: imgSc,
        blur: blurPx,
        opacity: op,
      });

      if (goldFlash > 0.01) {
        const path = Skia.Path.MakeFromSVGString(
          `M ${bx + scaledRadii[0]} ${by} L ${bx + bw - scaledRadii[1]} ${by} Q ${bx + bw} ${by} ${bx + bw} ${by + scaledRadii[1]} L ${bx + bw} ${by + bh - scaledRadii[2]} Q ${bx + bw} ${by + bh} ${bx + bw - scaledRadii[2]} ${by + bh} L ${bx + scaledRadii[3]} ${by + bh} Q ${bx} ${by + bh} ${bx} ${by + bh - scaledRadii[3]} L ${bx} ${by + scaledRadii[0]} Q ${bx} ${by} ${bx + scaledRadii[0]} ${by} Z`,
        );
        if (path) {
          canvas.save();
          canvas.clipPath(path, ClipOp.Intersect, true);
          drawLinearGradientBox(
            canvas,
            bx,
            by,
            bw,
            bh,
            { x: bx, y: by },
            { x: bx + bw, y: by + bh },
            ["rgba(254,240,138,0.7)", "rgba(245,158,11,0.28)", "rgba(245,158,11,0)"],
            [0, 0.5, 1],
            goldFlash * op,
            BlendMode.Screen,
          );
          canvas.restore();
          path.dispose();
        }
      }
      canvas.restore();
    });
  };

  const wave1FadeOp = interpolateRange(frame, [204, 215], [1, 0], easeInOutCubic);
  const wave1FadeScale = interpolateRange(frame, [204, 215], [1, 0.95], easeInOutCubic);
  drawWave([125, 152, 179], 0, wave1FadeOp, wave1FadeScale);
  drawWave([216, 240, 264], 3, 1, 1);

  // Ambient top-right warm glow
  drawRadialWash(
    canvas,
    w * 0.75,
    h * 0.22,
    Math.hypot(w, h) * 0.55,
    ["rgba(254,240,138,0.12)", "rgba(245,158,11,0.06)", "rgba(0,0,0,0)"],
    [0, 0.48, 1],
    1,
    BlendMode.Screen,
  );

  if (endFadeOut < 0.999) {
    drawScreenFlash(canvas, w, h, "#000000", 1 - endFadeOut);
  }
}

export function drawThumbBeatIntro(
  canvas: SkiaCanvas,
  frame: number,
  w: number,
  h: number,
) {
  if (frame < 0 || frame >= 122) return;
  const s = w / 1080;
  const markers = [3, 17, 32, 46, 63, 75, 94, 105];
  const getAngleAt = (t: number) => {
    let angle = -42;
    for (let i = 0; i < markers.length; i++) {
      const startF = markers[i];
      if (t >= startF) {
        const raw = clamp((t - startF) / 5.5, 0, 1);
        // smooth cubic-bezier(0.22, 1, 0.36, 1) approx
        const p = 1 - Math.pow(1 - raw, 3);
        angle += (i % 2 === 0 ? 42 : -42) * p;
      }
    }
    return angle;
  };
  const getCurvePt = (u: number) => {
    const inv = 1 - u;
    return {
      x: (inv * inv * 340 + 2 * inv * u * 510 + u * u * 760) * s,
      y: (inv * inv * 1360 + 2 * inv * u * 1120 + u * u * 1020) * (h / 1920),
    };
  };

  const currentAngle = getAngleAt(frame);
  const vel = currentAngle - getAngleAt(frame - 1);
  const speedMag = Math.min(1, Math.abs(vel) / 9);
  const normPos = clamp((currentAngle + 42) / 42, 0, 1);
  const exitOp = interpolateRange(frame, [117, 122], [1, 0]);
  const textBeatScale = 1 + speedMag * 0.025;

  // Text block at (92, 410)
  canvas.save();
  canvas.translate(92 * s, 410 * (h / 1920));
  canvas.scale(textBeatScale, textBeatScale);
  drawTextParagraph(canvas, "MOVE YOUR", 0, 0, w * 0.8, 48 * s, "#FFFFFF", {
    align: "left",
    fontWeight: 400,
    letterSpacing: 4 * s,
    opacity: exitOp,
  });
  drawTextParagraph(canvas, "THUMB", 0, 56 * s, w * 0.8, 118 * s, "#FFFFFF", {
    align: "left",
    fontWeight: 900,
    letterSpacing: 2 * s,
    opacity: exitOp,
  });
  drawTextParagraph(canvas, "to the beat", 510 * s, 182 * s, w * 0.6, 40 * s, "rgba(255,255,255,0.92)", {
    align: "right",
    fontWeight: 400,
    letterSpacing: 1 * s,
    opacity: exitOp,
  });
  canvas.restore();

  // Dashed Quadratic Bezier curve M 340 1360 Q 510 1120 760 1020
  const trackPath = Skia.Path.MakeFromSVGString(
    `M ${340 * s} ${1360 * (h / 1920)} Q ${510 * s} ${1120 * (h / 1920)} ${760 * s} ${1020 * (h / 1920)}`,
  );
  if (trackPath) {
    const tp = Skia.Paint();
    tp.setAntiAlias(true);
    tp.setStyle(PaintStyle.Stroke);
    tp.setStrokeWidth(6 * s);
    tp.setColor(safeSkColor("rgba(255,255,255,0.28)"));
    tp.setAlphaf(exitOp);
    const pe = Skia.PathEffect.MakeDash([16 * s, 16 * s], 0);
    if (pe) tp.setPathEffect(pe);
    canvas.drawPath(trackPath, tp);
    pe?.dispose?.();
    tp.dispose();
    trackPath.dispose();
  }

  // Start & end node rings + pulse rings
  const startPt = getCurvePt(0);
  const endPt = getCurvePt(1);
  const nodePaint = Skia.Paint();
  nodePaint.setAntiAlias(true);
  nodePaint.setStyle(PaintStyle.Stroke);
  nodePaint.setStrokeWidth(4 * s);
  nodePaint.setColor(safeSkColor(normPos < 0.2 ? "#FFFFFF" : "rgba(255,255,255,0.3)"));
  nodePaint.setAlphaf(exitOp);
  canvas.drawCircle(startPt.x, startPt.y, 52 * s, nodePaint);

  nodePaint.setColor(safeSkColor(normPos > 0.8 ? "#FFFFFF" : "rgba(255,255,255,0.3)"));
  canvas.drawCircle(endPt.x, endPt.y, 52 * s, nodePaint);

  if (normPos < 0.2) {
    nodePaint.setStrokeWidth(2.5 * s);
    nodePaint.setColor(safeSkColor("rgba(255,255,255,0.35)"));
    canvas.drawCircle(startPt.x, startPt.y, lerp(72, 110, normPos / 0.2) * s, nodePaint);
  }
  if (normPos > 0.8) {
    nodePaint.setStrokeWidth(2.5 * s);
    nodePaint.setColor(safeSkColor("rgba(255,255,255,0.35)"));
    canvas.drawCircle(endPt.x, endPt.y, lerp(110, 72, (normPos - 0.8) / 0.2) * s, nodePaint);
  }
  nodePaint.dispose();

  // Motion smear ghost trail
  if (speedMag > 0.05) {
    const offsets = [0.45, 0.95, 1.55, 2.25];
    const opacities = [0.42, 0.28, 0.16, 0.08];
    const gp = Skia.Paint();
    gp.setAntiAlias(true);
    let mf: ReturnType<typeof Skia.ImageFilter.MakeBlur> | null = null;
    if (speedMag * 10 > 0.5) {
      mf = Skia.ImageFilter.MakeBlur(speedMag * 14 * s, speedMag * 7 * s, TileMode.Decal, null);
      gp.setImageFilter(mf);
    }
    offsets.forEach((off, idx) => {
      const pt = getCurvePt(clamp((getAngleAt(frame - off) + 42) / 42, 0, 1));
      gp.setColor(safeSkColor("#FFFFFF"));
      gp.setAlphaf(opacities[idx] * speedMag * exitOp);
      canvas.drawCircle(pt.x, pt.y, (82 - idx * 12) * s, gp);
    });
    gp.dispose();
    mf?.dispose?.();
  }

  // Active Thumb Puck + arcs
  const pt = getCurvePt(normPos);
  const puckScale = 1 + speedMag * 0.08;
  canvas.save();
  canvas.translate(pt.x, pt.y);
  canvas.scale(puckScale * s, puckScale * s);
  const glow = Skia.Paint();
  glow.setAntiAlias(true);
  glow.setColor(safeSkColor("rgba(255,255,255,0.4)"));
  glow.setAlphaf(exitOp);
  canvas.drawCircle(0, 0, 92, glow);
  glow.setColor(safeSkColor("#FFFFFF"));
  const ds = Skia.ImageFilter.MakeDropShadow(0, 0, 18, 18, safeSkColor("rgba(255,255,255,0.65)"), null);
  glow.setImageFilter(ds);
  canvas.drawCircle(0, 0, 86, glow);
  glow.dispose();
  ds.dispose?.();

  const arcPath = Skia.Path.MakeFromSVGString(
    "M -28 -10 A 28 28 0 0 1 28 -10 M -42 6 A 42 42 0 0 1 42 6 M -14 22 A 18 18 0 0 1 14 22",
  );
  if (arcPath) {
    const ap = Skia.Paint();
    ap.setAntiAlias(true);
    ap.setStyle(PaintStyle.Stroke);
    ap.setStrokeWidth(5.5);
    ap.setColor(safeSkColor("#09090b"));
    ap.setAlphaf(exitOp);
    canvas.drawPath(arcPath, ap);
    ap.dispose();
    arcPath.dispose();
  }
  canvas.restore();
}

export function drawPixelResolutionIntro(
  canvas: SkiaCanvas,
  img: SkImage | null,
  frame: number,
  w: number,
  h: number,
) {
  if (frame < 0 || frame >= 150) return;
  const s = w / 1080;
  const OPTIONS = ["144p", "240p", "720p", "1080p"];
  let stage = 0;
  let stageLocal = frame;
  if (frame >= 95) {
    stage = 2;
    stageLocal = frame - 95;
  } else if (frame >= 45) {
    stage = 1;
    stageLocal = frame - 45;
  }

  const downscale = stage === 0 ? 45 / 1080 : stage === 1 ? 90 / 1080 : 216 / 1080;
  const fallbackBlur = (stage === 0 ? 18 : stage === 1 ? 9 : 3) * s;

  drawCoverImage(canvas, img, 0, 0, w, h, { scale: 1.06, blur: fallbackBlur * 0.5 });
  drawCoverImage(canvas, img, 0, 0, w, h, { scale: 1.02, pixelateDownscale: downscale });

  // 1080p HD horizontal clip wipe (frame >= 136)
  if (frame >= 136) {
    const wipeP = easeInOutCubic(clamp((frame - 136) / 14, 0, 1));
    const wipeXPct = lerp(-15, 115, wipeP);
    const clipW = Math.max(0, (wipeXPct / 100) * w);
    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, 0, clipW, h), ClipOp.Intersect, true);
    drawCoverImage(canvas, img, 0, 0, w, h, { scale: 1.02 });
    canvas.restore();

    const beamX = (wipeXPct / 100) * w;
    drawLinearGradientBox(
      canvas,
      beamX - 70 * s,
      0,
      140 * s,
      h,
      { x: beamX - 70 * s, y: 0 },
      { x: beamX + 70 * s, y: 0 },
      [
        "rgba(255,255,255,0)",
        "rgba(254,240,138,0.65)",
        "rgba(255,255,255,0.98)",
        "rgba(254,240,138,0.65)",
        "rgba(255,255,255,0)",
      ],
      [0, 0.3, 0.5, 0.7, 1],
      1,
      BlendMode.Screen,
    );
  }

  // Dropdown + Animated Mouse Cursor UI
  const uiOpacity = interpolateRange(frame, [135, 143], [1, 0]);
  if (uiOpacity > 0.01) {
    const isMenuOpen = stageLocal >= 12 && stageLocal < 40;
    const isClickingBtn = stageLocal >= 10 && stageLocal <= 14;
    const isClickingOpt = stageLocal >= 35 && stageLocal <= 40;
    const hoveredIdx = isMenuOpen && stageLocal >= 24 ? Math.min(3, stage + 1) : stage;

    const btnX = 125 * s;
    const btnY = 765 * (h / 1920);
    const btnW = 245 * s;
    const btnH = 78 * s;

    canvas.save();
    if (isClickingBtn) {
      canvas.translate(btnX + btnW / 2, btnY + btnH / 2);
      canvas.scale(0.97, 0.97);
      canvas.translate(-(btnX + btnW / 2), -(btnY + btnH / 2));
    }
    drawRoundedPath(
      canvas,
      btnX,
      btnY,
      btnW,
      btnH,
      [4 * s, 4 * s, 4 * s, 4 * s],
      "rgba(226,228,233,0.94)",
      uiOpacity,
      1.5 * s,
      "rgba(255,255,255,0.6)",
    );
    drawTextParagraph(canvas, OPTIONS[stage], btnX + 24 * s, btnY + 18 * s, btnW - 60 * s, 38 * s, "#1e2028", {
      align: "left",
      fontWeight: 500,
      opacity: uiOpacity,
    });
    // Chevron
    const cp = Skia.Paint();
    cp.setAntiAlias(true);
    cp.setStyle(PaintStyle.Stroke);
    cp.setStrokeWidth(2.8 * s);
    cp.setColor(safeSkColor("#2e313d"));
    cp.setAlphaf(uiOpacity);
    const cx = btnX + btnW - 36 * s;
    const cy = btnY + btnH / 2;
    const chev = Skia.Path.MakeFromSVGString(
      isMenuOpen
        ? `M ${cx - 8 * s} ${cy + 4 * s} L ${cx} ${cy - 4 * s} L ${cx + 8 * s} ${cy + 4 * s}`
        : `M ${cx - 8 * s} ${cy - 4 * s} L ${cx} ${cy + 4 * s} L ${cx + 8 * s} ${cy - 4 * s}`,
    );
    if (chev) {
      canvas.drawPath(chev, cp);
      chev.dispose();
    }
    cp.dispose();
    canvas.restore();

    if (isMenuOpen) {
      const menuY = btnY + btnH + 6 * s;
      drawRoundedPath(
        canvas,
        btnX,
        menuY,
        btnW,
        OPTIONS.length * 76 * s,
        [4 * s, 4 * s, 4 * s, 4 * s],
        "rgba(226,228,233,0.96)",
        uiOpacity,
        1.5 * s,
        "rgba(255,255,255,0.5)",
      );
      OPTIONS.forEach((opt, i) => {
        const oy = menuY + i * 76 * s;
        if (i === hoveredIdx) {
          drawRoundedPath(canvas, btnX, oy, btnW, 76 * s, [2 * s, 2 * s, 2 * s, 2 * s], "#283054", uiOpacity);
        }
        drawTextParagraph(
          canvas,
          opt,
          btnX + 24 * s,
          oy + 17 * s,
          btnW - 36 * s,
          38 * s,
          i === hoveredIdx ? "#ffffff" : "#1e2028",
          { align: "left", fontWeight: 500, opacity: uiOpacity },
        );
      });
    }

    // Animated Cursor Arrow
    const startX = stage === 0 ? 430 : 255;
    const startY = stage === 0 ? 1050 : 890 + stage * 76;
    const optionRowY = 890 + (stage + 1) * 76;
    let cursorX = 245;
    let cursorY = 805;
    if (stageLocal < 11) {
      const p = easeOutCubic(clamp(stageLocal / 11, 0, 1));
      cursorX = lerp(startX, 245, p);
      cursorY = lerp(startY, 805, p);
    } else if (stageLocal >= 16 && stageLocal < 33) {
      const p = easeInOutCubic(clamp((stageLocal - 16) / 17, 0, 1));
      cursorX = lerp(245, 257, p);
      cursorY = lerp(805, optionRowY, p);
    } else if (stageLocal >= 33) {
      cursorX = 257;
      cursorY = optionRowY;
    }
    const cursorScale = (isClickingBtn || isClickingOpt ? 0.84 : 1.0) * s * 2.2;
    const ptr = Skia.Path.MakeFromSVGString("M 0 0 L 0 24 L 6 18 L 11 28 L 15 26 L 10 16 L 18 16 Z");
    if (ptr) {
      canvas.save();
      canvas.translate(cursorX * s, cursorY * (h / 1920));
      canvas.scale(cursorScale, cursorScale);
      const pf = Skia.Paint();
      pf.setAntiAlias(true);
      pf.setColor(safeSkColor("#FFFFFF"));
      pf.setAlphaf(uiOpacity);
      canvas.drawPath(ptr, pf);
      pf.setStyle(PaintStyle.Stroke);
      pf.setStrokeWidth(1.6);
      pf.setColor(safeSkColor("#111111"));
      canvas.drawPath(ptr, pf);
      pf.dispose();
      canvas.restore();
      ptr.dispose();
    }
  }
}

export function drawGridColorRevealIntro(
  canvas: SkiaCanvas,
  images: (SkImage | null)[],
  frame: number,
  w: number,
  h: number,
  endFrame = 162,
  fps = 30,
) {
  if (frame < 0 || frame >= endFrame) return;
  const s = w / 1080;
  const breakoutScale =
    frame >= endFrame - 8
      ? lerp(1, 1.18, easeInCubic(clamp((frame - (endFrame - 8)) / 8, 0, 1)))
      : 1;
  const breakoutOpacity = interpolateRange(frame, [endFrame - 5, endFrame], [1, 0]);
  if (breakoutOpacity <= 0.004) return;

  const pad = 14 * s;
  const gap = 12 * s;
  const cellW = (w - 2 * pad - 2 * gap) / 3;
  const cellH = (h - 2 * pad - 2 * gap) / 3;
  const radius = 24 * s;

  canvas.save();
  canvas.translate(w / 2, h / 2);
  canvas.scale(breakoutScale, breakoutScale);
  canvas.translate(-w / 2, -h / 2);

  for (let i = 0; i < 9; i++) {
    const r = Math.floor(i / 3);
    const c = i % 3;
    const x = pad + c * (cellW + gap);
    const y = pad + r * (cellH + gap);
    const appearF = i * 9;
    if (frame < appearF) continue;

    const localAppear = frame - appearF;
    const pop = remotionSpring(localAppear, fps, { damping: 14, stiffness: 190, mass: 0.6 });
    const tileScale = lerp(0.86, 1.0, pop);
    const tileOp = clamp(localAppear / 4, 0, 1) * breakoutOpacity;

    const colorStart = 81 + i * 9;
    const colorP = easeOutCubic(clamp((frame - colorStart) / 10, 0, 1));
    const gray = 1 - colorP;
    const contrast = lerp(1.12, 1.03, colorP);
    const saturate = lerp(0, 1.15, colorP);
    const colorPop =
      frame >= colorStart && frame < colorStart + 12
        ? interpolateRange(frame - colorStart, [0, 4, 12], [1, 1.035, 1])
        : 1;
    const goldFlash =
      frame >= colorStart && frame < colorStart + 14
        ? interpolateRange(frame - colorStart, [0, 3, 14], [0, 0.55, 0])
        : 0;

    canvas.save();
    canvas.translate(x + cellW / 2, y + cellH / 2);
    canvas.scale(tileScale * colorPop, tileScale * colorPop);
    canvas.translate(-(x + cellW / 2), -(y + cellH / 2));

    drawRoundedPath(
      canvas,
      x,
      y,
      cellW,
      cellH,
      [radius, radius, radius, radius],
      "#111111",
      tileOp,
      1.5 * s,
      colorP > 0.5 ? "rgba(254,240,138,0.28)" : "rgba(255,255,255,0.12)",
    );
    drawCoverImage(canvas, getImageAt(images, i), x, y, cellW, cellH, {
      radius,
      opacity: tileOp,
      matrix: buildColorFilterMatrix({ grayscale: gray, contrast, saturate }),
    });
    if (goldFlash > 0.01) {
      canvas.save();
      canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(x, y, cellW, cellH), radius, radius), ClipOp.Intersect, true);
      drawRadialWash(
        canvas,
        x + cellW / 2,
        y + cellH / 2,
        Math.hypot(cellW, cellH) * 0.5,
        ["rgba(254,240,138,0.85)", "rgba(245,158,11,0.35)", "rgba(245,158,11,0)"],
        [0, 0.6, 1],
        goldFlash * tileOp,
        BlendMode.Screen,
      );
      canvas.restore();
    }
    canvas.restore();
  }
  canvas.restore();
}

export function drawSilentModeIntro(
  canvas: SkiaCanvas,
  frame: number,
  w: number,
  h: number,
  fps = 30,
) {
  if (frame < 0 || frame >= 60) return;
  const s = w / 1080;
  const stepIndex = Math.min(3, Math.floor(frame / 15));
  const stepLocal = frame - stepIndex * 15;
  const op = interpolateRange(stepLocal, [0, 5, 12, 15], [0.25, 1, 1, 0.85]);
  const pop = remotionSpring(stepLocal, fps, { damping: 14, stiffness: 160, mass: 0.6 });
  const sc = lerp(0.9, 1.0, pop);

  canvas.save();
  canvas.translate(w / 2, h / 2);
  canvas.scale(sc, sc);

  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setStyle(PaintStyle.Stroke);
  p.setColor(safeSkColor("#FFFFFF"));
  p.setAlphaf(op);

  if (stepIndex === 0) {
    // Wi-Fi Off icon (230px scale ~ *10 from 24x24 viewBox)
    const u = 9.5 * s;
    p.setStrokeWidth(1.9 * u);
    const arcs = [
      `M ${-10 * u} ${-3 * u} A ${14 * u} ${14 * u} 0 0 1 ${10 * u} ${-3 * u}`,
      `M ${-7 * u} ${1 * u} A ${10 * u} ${10 * u} 0 0 1 ${7 * u} ${1 * u}`,
      `M ${-4 * u} ${5 * u} A ${6 * u} ${6 * u} 0 0 1 ${4 * u} ${5 * u}`,
    ];
    arcs.forEach((d) => {
      const path = Skia.Path.MakeFromSVGString(d);
      if (path) {
        canvas.drawPath(path, p);
        path.dispose();
      }
    });
    const fillP = Skia.Paint();
    fillP.setColor(safeSkColor("#FFFFFF"));
    fillP.setAlphaf(op);
    canvas.drawCircle(0, 8.5 * u, 1.2 * u, fillP);
    fillP.dispose();
    p.setStrokeWidth(2.1 * u);
    canvas.drawLine(-10 * u, -10 * u, 10 * u, 10 * u, p);
  } else if (stepIndex === 1) {
    // Circle border + Volume off
    p.setStrokeWidth(7 * s);
    canvas.drawCircle(0, 0, 120 * s, p);
    const u = 5.5 * s;
    p.setStrokeWidth(2.2 * u);
    const speaker = Skia.Path.MakeFromSVGString(
      `M ${-8 * u} ${-3 * u} L ${-4 * u} ${-3 * u} L ${1 * u} ${-7 * u} L ${1 * u} ${7 * u} L ${-4 * u} ${3 * u} L ${-8 * u} ${3 * u} Z`,
    );
    if (speaker) {
      canvas.drawPath(speaker, p);
      speaker.dispose();
    }
    canvas.drawLine(-9 * u, -9 * u, 9 * u, 9 * u, p);
  } else if (stepIndex === 2) {
    // Bell-off + "Silent"
    const u = 8 * s;
    canvas.save();
    canvas.translate(0, -34 * s);
    p.setStrokeWidth(1.9 * u);
    const bell = Skia.Path.MakeFromSVGString(
      `M ${-6 * u} ${3 * u} C ${-6 * u} ${-4 * u} ${6 * u} ${-4 * u} ${6 * u} ${3 * u} L ${8 * u} ${6 * u} L ${-8 * u} ${6 * u} Z`,
    );
    if (bell) {
      canvas.drawPath(bell, p);
      bell.dispose();
    }
    canvas.drawArc(Skia.XYWHRect(-2.5 * u, 6 * u, 5 * u, 4 * u), 0, 180, false, p);
    p.setStrokeWidth(2.3 * u);
    canvas.drawLine(-9 * u, -9 * u, 9 * u, 9 * u, p);
    canvas.restore();
    drawTextParagraph(canvas, "Silent", 0, 82 * s, 400 * s, 48 * s, "#FFFFFF", {
      fontWeight: 500,
      opacity: op,
    });
  } else {
    // Step 3: "Airplane Mode" + Toggle Pill [On] + white plane in dark knob
    drawTextParagraph(
      canvas,
      "Airplane Mode",
      0,
      -128 * s,
      460 * s,
      34 * s,
      "rgba(255,255,255,0.9)",
      { fontWeight: 500, opacity: op },
    );
    drawRoundedPath(
      canvas,
      -170 * s,
      -52 * s,
      340 * s,
      150 * s,
      [75 * s, 75 * s, 75 * s, 75 * s],
      "#FFFFFF",
      op,
    );
    drawTextParagraph(canvas, "On", -124 * s, -4 * s, 140 * s, 52 * s, "#09090b", {
      align: "left",
      fontWeight: 700,
      opacity: op,
    });
    const knob = Skia.Paint();
    knob.setAntiAlias(true);
    knob.setColor(safeSkColor("#141414"));
    knob.setAlphaf(op);
    canvas.drawCircle(93 * s, 23 * s, 57 * s, knob);
    knob.setColor(safeSkColor("#FFFFFF"));
    const plane = Skia.Path.MakeFromSVGString(
      "M 0 -24 L 5 -6 L 24 4 L 24 10 L 5 4 L 5 18 L 12 23 L 12 27 L 0 24 L -12 27 L -12 23 L -5 18 L -5 4 L -24 10 L -24 4 L -5 -6 Z",
    );
    if (plane) {
      canvas.save();
      canvas.translate(93 * s, 23 * s);
      canvas.rotate(45, 0, 0);
      canvas.scale(s * 1.1, s * 1.1);
      canvas.drawPath(plane, knob);
      canvas.restore();
      plane.dispose();
    }
    knob.dispose();
  }
  p.dispose();
  canvas.restore();
}

export function drawRadialTunnelIntro(
  canvas: SkiaCanvas,
  img: SkImage | null,
  frame: number,
  w: number,
  h: number,
  grayscale = true,
) {
  if (frame < 0 || frame >= 60) return;
  const s = w / 1080;
  const zoomScale = lerp(1.0, 1.08, clamp(frame / 60, 0, 1));
  const floatX = (Math.sin(frame * 0.09) * 10 + Math.cos(frame * 0.18) * 3) * s;
  const floatY = (Math.cos(frame * 0.075) * 8 + Math.sin(frame * 0.16) * 2.5) * s;
  const tiltDeg = Math.sin(frame * 0.06) * 0.6;
  const snapBrightness = interpolateRange(frame, [12, 16, 25, 34], [1.0, 1.26, 1.1, 1.0]);

  drawCoverImage(canvas, img, 0, 0, w, h, {
    translateX: floatX,
    translateY: floatY,
    rotateDeg: tiltDeg,
    scale: zoomScale,
    matrix: buildColorFilterMatrix({
      grayscale: grayscale ? 1 : 0,
      contrast: grayscale ? 1.08 : 1.0,
      brightness: snapBrightness,
    }),
  });
  drawRadialWash(
    canvas,
    w / 2,
    h * 0.46,
    Math.hypot(w, h) * 0.54,
    ["rgba(0,0,0,0)", "rgba(0,0,0,0.72)"],
    [0.48, 1],
    1,
  );
}

export function drawLayeredCollageIntro(
  canvas: SkiaCanvas,
  images: (SkImage | null)[],
  frame: number,
  w: number,
  h: number,
  startFrames = [0, 39, 81, 120, 186],
  endFrame = 266,
  fps = 30,
) {
  if (frame < 0 || frame >= endFrame) return;
  const s = w / 1080;
  const exitOp = interpolateRange(frame, [endFrame - 24, endFrame - 6], [1, 0]);
  const exitSc = lerp(
    1,
    1.06,
    easeInOutQuad(clamp((frame - (endFrame - 26)) / 26, 0, 1)),
  );
  if (exitOp <= 0.004) return;

  const cards = [
    { top: 0.0, left: 0.0, cw: 0.65, ch: 0.51, rot: -1.2 },
    { top: 0.05, left: 0.44, cw: 0.56, ch: 0.49, rot: 1.4 },
    { top: 0.21, left: 0.04, cw: 0.6, ch: 0.49, rot: -0.8 },
    { top: 0.46, left: 0.42, cw: 0.56, ch: 0.47, rot: 1.1 },
    { top: 0.55, left: 0.0, cw: 0.54, ch: 0.45, rot: -1.0 },
  ];

  canvas.save();
  canvas.translate(w / 2, h / 2);
  canvas.scale(exitSc, exitSc);
  canvas.translate(-w / 2, -h / 2);

  cards.forEach((c, idx) => {
    const startF = startFrames[idx] ?? idx * 35;
    if (frame < startF) return;
    const lf = frame - startF;
    const spr = remotionSpring(lf, fps, { damping: 16, stiffness: 110, mass: 0.85 });
    const op = clamp(lf / 12, 0, 1) * exitOp;
    const blur = lerp(12, 0, easeOutCubic(clamp(lf / 14, 0, 1))) * s;
    const brightness = interpolateRange(lf, [0, 4, 16], [1.45, 1.25, 1.0]);
    const ty = lerp(36, 0, spr) * s;
    const sc = lerp(0.88, 1.0, spr);
    const floatY = Math.sin(lf * 0.08 + idx * 1.7) * 4.5 * s;
    const floatX = Math.cos(lf * 0.07 + idx * 2.1) * 3.5 * s;
    const innerScale = lerp(1.08, 1.01, clamp(lf / 180, 0, 1));

    const bx = c.left * w + floatX;
    const by = c.top * h + ty + floatY;
    const bw = c.cw * w;
    const bh = c.ch * h;

    canvas.save();
    canvas.translate(bx + bw / 2, by + bh / 2);
    canvas.rotate(c.rot, 0, 0);
    canvas.scale(sc, sc);
    canvas.translate(-(bx + bw / 2), -(by + bh / 2));

    drawRoundedPath(
      canvas,
      bx,
      by,
      bw,
      bh,
      [18 * s, 18 * s, 18 * s, 18 * s],
      "#111111",
      op,
      1.5 * s,
      "rgba(254,240,138,0.25)",
    );
    drawCoverImage(canvas, getImageAt(images, idx), bx, by, bw, bh, {
      radius: 18 * s,
      scale: innerScale,
      blur,
      opacity: op,
      matrix: buildColorFilterMatrix({ brightness }),
    });
    canvas.restore();
  });

  canvas.restore();
}

export function drawStaggeredSliceBuild(
  canvas: SkiaCanvas,
  img: SkImage | null,
  frame: number,
  w: number,
  h: number,
  sliceStartFrames: number[],
) {
  const s = w / 1080;
  const numSlices = sliceStartFrames.length;
  const sliceH = h / Math.max(1, numSlices);
  sliceStartFrames.forEach((startF, idx) => {
    if (frame < startF) return;
    const lf = frame - startF;
    const blurX = lerp(36, 0, easeOutCubic(clamp(lf / 9, 0, 1))) * s;
    const tx = lerp(45, 0, easeOutCubic(clamp(lf / 8, 0, 1))) * s;
    const op = clamp(lf / 4, 0, 1);

    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, idx * sliceH, w, sliceH + 1), ClipOp.Intersect, true);
    drawCoverImage(canvas, img, 0, 0, w, h, {
      translateX: tx,
      blurX: blurX > 0.5 ? blurX : 0,
      blurY: 0,
      opacity: op,
    });
    canvas.restore();
  });
}

export function drawFilmStripBurnTransitionExact(
  canvas: SkiaCanvas,
  fromImg: SkImage | null,
  toImg: SkImage | null,
  frame: number,
  w: number,
  h: number,
  startFrame = 193,
  durationInFrames = 12,
) {
  const lf = frame - startFrame;
  if (lf < 0 || lf >= durationInFrames) return false;
  const s = w / 1080;
  const isFirstHalf = lf < 5;
  const topBurnOp = isFirstHalf ? interpolateRange(lf, [0, 2, 4], [0.48, 0.88, 0.98]) : 0;
  const botBurnOp = !isFirstHalf ? interpolateRange(lf, [5, 6, 9, 11], [0.98, 0.88, 0.42, 0]) : 0;
  const vBlur = interpolateRange(lf, [0, 2, 4, 5, 8, 11], [0, 8, 32, 28, 6, 0]) * s;
  const slipY = isFirstHalf
    ? lerp(0, 68, easeInCubic(clamp(lf / 4, 0, 1))) * s
    : lerp(-64, 0, easeOutCubic(clamp((lf - 5) / 6, 0, 1))) * s;
  const splitY = h * (isFirstHalf ? 0.42 : 0.38);
  const seamGlowOp = interpolateRange(lf, [0, 3, 6, 11], [0.5, 1, 0.95, 0]);

  drawCoverImage(canvas, isFirstHalf ? fromImg : toImg, 0, 0, w, h, {
    translateY: slipY,
    scale: 1.08,
    blurX: 0,
    blurY: vBlur > 1 ? vBlur : 0,
  });

  if (topBurnOp > 0.01) {
    drawLinearGradientBox(
      canvas,
      0,
      0,
      w,
      splitY,
      { x: 0, y: 0 },
      { x: 0, y: splitY },
      ["rgba(255,251,235,0.98)", "rgba(254,243,199,0.95)", "rgba(251,191,36,0.82)"],
      [0, 0.68, 1],
      topBurnOp,
    );
  }
  if (botBurnOp > 0.01) {
    drawLinearGradientBox(
      canvas,
      0,
      splitY,
      w,
      h - splitY,
      { x: 0, y: splitY },
      { x: 0, y: h },
      ["rgba(251,191,36,0.85)", "rgba(254,243,199,0.96)", "rgba(255,251,235,0.98)"],
      [0, 0.28, 1],
      botBurnOp,
    );
  }
  if (seamGlowOp > 0.01) {
    drawLinearGradientBox(
      canvas,
      0,
      splitY - 7 * s,
      w,
      14 * s,
      { x: 0, y: splitY },
      { x: w, y: splitY },
      ["rgba(245,158,11,0.8)", "rgba(255,255,255,0.98)", "rgba(245,158,11,0.8)"],
      [0, 0.5, 1],
      seamGlowOp,
      BlendMode.Screen,
    );
  }
  return true;
}

export function drawVintageFilmOverlayExact(
  canvas: SkiaCanvas,
  frame: number,
  w: number,
  h: number,
) {
  const s = w / 1080;
  const sy = h / 1920;

  // Permanent warm tint/vignette
  drawContinuousWarmWash(canvas, w, h, "gold-vintage");

  // Dust burst f48..62
  if (frame >= 48 && frame <= 62) {
    const dustOp = interpolateRange(frame, [48, 55, 62], [0, 0.88, 0]);
    if (dustOp > 0.01) {
      const p = Skia.Path.MakeFromSVGString(
        `M ${140 * s} ${520 * sy} Q ${260 * s} ${440 * sy} ${310 * s} ${610 * sy}`,
      );
      const p2 = Skia.Path.MakeFromSVGString(
        `M ${720 * s} ${1180 * sy} Q ${830 * s} ${1260 * sy} ${790 * s} ${1390 * sy}`,
      );
      const lp = Skia.Paint();
      lp.setAntiAlias(true);
      lp.setStyle(PaintStyle.Stroke);
      lp.setBlendMode(BlendMode.Screen);
      lp.setStrokeWidth(3.5 * s);
      lp.setColor(safeSkColor("rgba(255,255,255,0.85)"));
      lp.setAlphaf(dustOp);
      if (p) { canvas.drawPath(p, lp); p.dispose(); }
      lp.setStrokeWidth(3 * s);
      lp.setColor(safeSkColor("rgba(254,240,138,0.8)"));
      lp.setAlphaf(dustOp);
      if (p2) { canvas.drawPath(p2, lp); p2.dispose(); }
      lp.setStyle(PaintStyle.Fill);
      const dots = [
        [220 + ((frame * 43) % 580), 380 + ((frame * 67) % 920), 6, "rgba(255,255,255,0.9)"],
        [340 + ((frame * 79) % 520), 520 + ((frame * 37) % 880), 4.5, "rgba(254,240,138,0.85)"],
        [180 + ((frame * 53) % 690), 740 + ((frame * 29) % 720), 5, "rgba(255,255,255,0.75)"],
      ] as const;
      dots.forEach(([dx, dy, dr, dc]) => {
        lp.setColor(safeSkColor(dc));
        lp.setAlphaf(dustOp);
        canvas.drawCircle(dx * s, dy * sy, dr * s, lp);
      });
      lp.dispose();
    }
  }

  // Cut 1 burn f58..76
  if (frame >= 58 && frame <= 76) {
    const op = interpolateRange(frame, [58, 61, 68, 76], [0, 0.92, 0.48, 0]);
    drawRadialWash(
      canvas,
      w * 0.38,
      h * 0.42,
      Math.hypot(w, h) * 0.6,
      [
        "rgba(255,255,255,0.98)",
        "rgba(224,242,254,0.85)",
        "rgba(251,191,36,0.72)",
        "rgba(245,158,11,0.35)",
      ],
      [0, 0.28, 0.64, 1],
      op,
      BlendMode.Screen,
    );
  }

  // Cut 2 leak f146..168
  if (frame >= 146 && frame <= 168) {
    const op = interpolateRange(frame, [146, 151, 160, 168], [0, 0.85, 0.45, 0]);
    drawLinearGradientBox(
      canvas,
      0,
      0,
      w,
      h,
      { x: 0, y: 0 },
      { x: w, y: h * 0.7 },
      [
        "rgba(254,240,138,0.92)",
        "rgba(251,146,60,0.78)",
        "rgba(225,29,72,0.32)",
        "rgba(225,29,72,0)",
      ],
      [0, 0.45, 0.8, 1],
      op,
      BlendMode.Screen,
    );
  }

  // Cut 3 flash f208..224
  if (frame >= 208 && frame <= 224) {
    const op = interpolateRange(frame, [208, 211, 217, 224], [0, 0.95, 0.4, 0]);
    drawRadialWash(
      canvas,
      w * 0.5,
      h * 0.5,
      Math.hypot(w, h) * 0.6,
      [
        "rgba(255,255,255,0.98)",
        "rgba(254,240,138,0.85)",
        "rgba(245,158,11,0.45)",
      ],
      [0, 0.55, 1],
      op,
      BlendMode.Screen,
    );
  }

  // Vertical scratches f216..295
  if (frame >= 216 && frame <= 295) {
    const op = interpolateRange(frame, [216, 225, 282, 295], [0, 0.72, 0.65, 0]);
    if (op > 0.01) {
      const s1X = (340 + Math.sin(frame * 0.45) * 48 + ((frame * 17) % 24)) * s;
      const s2X = (680 + Math.cos(frame * 0.38) * 35 - ((frame * 13) % 19)) * s;
      const sp = Skia.Paint();
      sp.setAntiAlias(true);
      sp.setStyle(PaintStyle.Stroke);
      sp.setBlendMode(BlendMode.Screen);
      sp.setColor(safeSkColor("rgba(255,255,255,0.82)"));
      sp.setStrokeWidth(2.4 * s);
      sp.setAlphaf(op);
      const pe1 = Skia.PathEffect.MakeDash([680 * sy, 90 * sy, 420 * sy, 140 * sy], (frame * 55 * sy) % (1200 * sy));
      if (pe1) sp.setPathEffect(pe1);
      canvas.drawLine(s1X, 0, s1X + 4 * s, h, sp);
      pe1?.dispose?.();

      if (frame % 3 !== 0) {
        sp.setColor(safeSkColor("rgba(254,240,138,0.58)"));
        sp.setStrokeWidth(1.6 * s);
        sp.setAlphaf(op);
        const pe2 = Skia.PathEffect.MakeDash([480 * sy, 240 * sy], -((frame * 70 * sy) % (1000 * sy)));
        if (pe2) sp.setPathEffect(pe2);
        canvas.drawLine(s2X, 0, s2X - 3 * s, h, sp);
        pe2?.dispose?.();
      }
      if (frame % 4 === 0) {
        sp.setPathEffect(null);
        sp.setStyle(PaintStyle.Fill);
        sp.setColor(safeSkColor("rgba(255,255,255,0.8)"));
        sp.setAlphaf(op);
        canvas.drawCircle(s1X + 45 * s, (420 + ((frame * 83) % 980)) * sy, 4.5 * s, sp);
      }
      sp.dispose();
    }
  }
}

export function drawCenterBoxFlashReveal(
  canvas: SkiaCanvas,
  backdropImg: SkImage | null,
  revealImg: SkImage | null,
  w: number,
  h: number,
  localFrame: number,
) {
  const s = w / 1080;
  if (localFrame < 15) {
    drawCoverImage(canvas, backdropImg, 0, 0, w, h, {
      scale: 1.04,
      blur: 2 * s,
      matrix: buildColorFilterMatrix({ brightness: 0.72 }),
    });
    const boxScale = lerp(0.42, 0.78, easeOutCubic(clamp(localFrame / 15, 0, 1)));
    const bw = w * boxScale;
    const bh = h * boxScale;
    const bx = (w - bw) / 2;
    const by = (h - bh) / 2;
    drawRoundedPath(
      canvas,
      bx,
      by,
      bw,
      bh,
      [20 * s, 20 * s, 20 * s, 20 * s],
      "#000000",
      1,
      2 * s,
      "rgba(255,255,255,0.35)",
    );
    drawCoverImage(canvas, revealImg, bx, by, bw, bh, { radius: 20 * s });
  } else {
    const fullScale = lerp(1.08, 1.01, easeOutCubic(clamp((localFrame - 15) / 29, 0, 1)));
    drawCoverImage(canvas, revealImg, 0, 0, w, h, { scale: fullScale });
  }

  if (localFrame >= 13 && localFrame <= 25) {
    const op = interpolateRange(localFrame, [13, 16, 25], [0, 0.92, 0]);
    drawRadialWash(
      canvas,
      w / 2,
      h / 2,
      Math.hypot(w, h) * 0.55,
      ["rgba(255,255,255,0.98)", "rgba(254,243,199,0.92)", "rgba(251,191,36,0.65)"],
      [0, 0.6, 1],
      op,
      BlendMode.Screen,
    );
  }
}

export function drawDualToneQuote(
  canvas: SkiaCanvas,
  text: string,
  highlightWord: string,
  w: number,
  h: number,
  fontSize = 46,
  topOffset = 285,
  color = "rgba(255,255,255,0.94)",
  highlightColor = "#E5A93C",
) {
  const s = w / 1080;
  const targetClean = highlightWord.toLowerCase().replace(/[^a-z]/gi, "");
  const builder = Skia.ParagraphBuilder.Make(
    {
      textAlign: TextAlign.Center,
      textDirection: TextDirection.LTR,
    },
    getSkiaFontProvider(),
  );
  const basePaint = Skia.Paint();
  basePaint.setAntiAlias(true);
  basePaint.setColor(safeSkColor(color));
  const ds = Skia.ImageFilter.MakeDropShadow(0, 2 * s, 8 * s, 8 * s, safeSkColor("rgba(0,0,0,0.85)"), null);
  basePaint.setImageFilter(ds);

  const hiPaint = Skia.Paint();
  hiPaint.setAntiAlias(true);
  hiPaint.setColor(safeSkColor(highlightColor));
  hiPaint.setImageFilter(ds);

  const pushToken = (tok: string, isHi: boolean) => {
    builder.pushStyle(
      {
        fontFamilies: [...WEB_FONT_PRESETS["dm-sans"]],
        fontSize: fontSize * s,
        fontStyle: { weight: isHi ? 600 : 400, slant: FontSlant.Upright },
        letterSpacing: 0.3 * s,
      },
      isHi ? hiPaint : basePaint,
    );
    builder.addText(tok);
    builder.pop();
  };

  pushToken("“ ", false);
  const words = text.trim().split(/\s+/).filter(Boolean);
  words.forEach((rawWord, idx) => {
    const starred = rawWord.startsWith("*") && rawWord.endsWith("*");
    const clean = starred ? rawWord.slice(1, -1) : rawWord;
    const isHi =
      starred ||
      (Boolean(targetClean) && clean.toLowerCase().replace(/[^a-z]/gi, "") === targetClean);
    pushToken(idx < words.length - 1 ? `${clean} ` : clean, isHi);
  });
  pushToken(" “", false);

  const para = builder.build();
  para.layout(w * 0.88);
  para.paint(canvas, w * 0.06, topOffset * (h / 1920));
  para.dispose();
  ds.dispose?.();
  basePaint.dispose();
  hiPaint.dispose();
}

export function drawLyricSerifItalic(
  canvas: SkiaCanvas,
  text: string,
  localFrame: number,
  durationInFrames: number,
  w: number,
  h: number,
  fontSize = 62,
  bottomOffset = 225,
  fps = 30,
  fontPreset: WebFontPreset = "cormorant-italic",
) {
  const s = w / 1080;
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length || localFrame < 0 || localFrame > durationInFrames) return;
  const exitOp = interpolateRange(
    localFrame,
    [Math.max(1, durationInFrames - 14), durationInFrames],
    [1, 0],
  );
  if (exitOp <= 0.01) return;

  const avgWordPx = fontSize * s * 0.56;
  const gap = fontSize * 0.24 * s;
  const totalW = words.reduce((acc, wd, i) => acc + wd.length * avgWordPx + (i > 0 ? gap : 0), 0);
  let cursorX = w / 2 - Math.min(w * 0.84, totalW) / 2;
  const baseY = h - (bottomOffset + fontSize * 1.2) * (h / 1920);

  words.forEach((wd, idx) => {
    const delay = idx * 3;
    const wf = localFrame - delay;
    if (wf < 0) return;
    const spr = remotionSpring(wf, fps, { damping: 16, stiffness: 100, mass: 0.8 });
    const wOp = clamp(wf / 10, 0, 1) * exitOp;
    const wBlur = interpolateRange(wf, [0, 9], [8, 0]) * s;
    const ty = lerp(14, 0, spr) * s;
    const wWidth = Math.max(fontSize * s, wd.length * avgWordPx * 1.15);
    drawTextParagraph(canvas, wd, cursorX, baseY + ty, wWidth, fontSize * s, "rgba(255,255,255,0.94)", {
      align: "left",
      serif: true,
      italic: true,
      fontPreset,
      fontWeight: 400,
      opacity: wOp,
      blur: wBlur,
      shadowColor: "rgba(0,0,0,0.55)",
      shadowBlur: 12 * s,
      shadowDy: 2 * s,
    });
    cursorX += wd.length * avgWordPx + gap;
  });
}

type BelieveGlitchToken = { text: string; color: "white" | "red" };
const BELIEVE_GLITCH_CARDS: {
  startFrame: number;
  endFrame: number;
  line1: BelieveGlitchToken[];
  line2?: BelieveGlitchToken[];
  fontSize: number;
}[] = [
  { startFrame: 0, endFrame: 8, line1: [{ text: "YOU", color: "white" }], fontSize: 132 },
  { startFrame: 8, endFrame: 20, line1: [{ text: "YOU TELL", color: "white" }], line2: [{ text: "THEM", color: "red" }], fontSize: 124 },
  { startFrame: 39, endFrame: 48, line1: [{ text: "I", color: "white" }, { text: "BELIEVED", color: "red" }], fontSize: 118 },
  { startFrame: 48, endFrame: 69, line1: [{ text: "I", color: "white" }, { text: "BELIEVED", color: "red" }], line2: [{ text: "IN", color: "red" }, { text: "MYSELF", color: "white" }], fontSize: 116 },
  { startFrame: 69, endFrame: 99, line1: [{ text: "WHEN", color: "white" }, { text: "NOBODY", color: "red" }], line2: [{ text: "ELSE", color: "white" }, { text: "DID", color: "red" }], fontSize: 112 },
  { startFrame: 123, endFrame: 131, line1: [{ text: "KEEP", color: "white" }], fontSize: 128 },
  { startFrame: 131, endFrame: 144, line1: [{ text: "KEEP", color: "white" }, { text: "PUSHING", color: "red" }], fontSize: 114 },
  { startFrame: 164, endFrame: 173, line1: [{ text: "KEEP", color: "white" }], fontSize: 128 },
  { startFrame: 173, endFrame: 188, line1: [{ text: "KEEP", color: "white" }, { text: "WINNING", color: "red" }], fontSize: 114 },
  { startFrame: 209, endFrame: 230, line1: [{ text: "AND", color: "white" }], line2: [{ text: "REMEMBER", color: "red" }], fontSize: 118 },
  { startFrame: 230, endFrame: 248, line1: [{ text: "IT'S", color: "white" }, { text: "ALWAYS", color: "red" }], fontSize: 118 },
  { startFrame: 248, endFrame: 274, line1: [{ text: "THE", color: "white" }, { text: "UNDERDOGS", color: "red" }], fontSize: 106 },
  { startFrame: 274, endFrame: 294, line1: [{ text: "WHO", color: "white" }, { text: "END UP", color: "red" }], fontSize: 118 },
  { startFrame: 294, endFrame: 309, line1: [{ text: "RUNNING", color: "red" }], fontSize: 126 },
  { startFrame: 309, endFrame: 325, line1: [{ text: "THE", color: "white" }, { text: "GAME", color: "red" }], fontSize: 126 },
];

export function drawUnderdogGlitchText(
  canvas: SkiaCanvas,
  frame: number,
  w: number,
  h: number,
  fps = 30,
): boolean {
  const card = BELIEVE_GLITCH_CARDS.find((c) => frame >= c.startFrame && frame < c.endFrame);
  if (!card) return false;
  const s = w / 1080;
  const localF = frame - card.startFrame;
  const dur = card.endFrame - card.startFrame;
  const isGlitching = localF < 4 || localF >= dur - 2;
  const glitchInt = isGlitching ? (localF < 4 ? clamp(1 - localF / 4, 0, 1) : 0.85) : 0;
  const pop = remotionSpring(localF, fps, { damping: 14, stiffness: 220, mass: 0.55 });
  const baseScale = lerp(0.92, 1.0, pop);
  const fs = card.fontSize * s;

  const drawRow = (tokens: BelieveGlitchToken[], y: number, offsetX: number) => {
    const provider = getSkiaFontProvider();
    const builder = Skia.ParagraphBuilder.Make(
      {
        textAlign: TextAlign.Center,
        textDirection: TextDirection.LTR,
      },
      provider,
    );
    const paints: ReturnType<typeof Skia.Paint>[] = [];
    tokens.forEach((tok, idx) => {
      const p = Skia.Paint();
      p.setAntiAlias(true);
      p.setColor(safeSkColor(tok.color === "white" ? "#FFFFFF" : "#D91414"));
      paints.push(p);
      builder.pushStyle(
        {
          fontFamilies: [...WEB_FONT_PRESETS.anton],
          fontSize: fs,
          fontStyle: { weight: 900, slant: FontSlant.Upright },
          letterSpacing: -1.5 * s,
        },
        p,
      );
      builder.addText(idx < tokens.length - 1 ? `${tok.text} ` : tok.text);
      builder.pop();
    });
    const para = builder.build();
    para.layout(w * 0.94);

    const redBuilder = Skia.ParagraphBuilder.Make(
      {
        textAlign: TextAlign.Center,
        textDirection: TextDirection.LTR,
      },
      provider,
    );
    const redP = Skia.Paint();
    redP.setColor(safeSkColor("#FF2A00"));
    redP.setAlphaf(0.8);
    redBuilder.pushStyle({ fontFamilies: [...WEB_FONT_PRESETS.anton], fontSize: fs, fontStyle: { weight: 900 }, letterSpacing: -1.5 * s }, redP);
    redBuilder.addText(tokens.map((t) => t.text).join(" "));
    const redPara = redBuilder.build();
    redPara.layout(w * 0.94);
    canvas.save();
    canvas.translate(w / 2 + offsetX + 4.5 * s, y);
    canvas.scale(baseScale, baseScale);
    redPara.paint(canvas, -w * 0.47, 0);
    canvas.restore();

    const cyanBuilder = Skia.ParagraphBuilder.Make(
      {
        textAlign: TextAlign.Center,
        textDirection: TextDirection.LTR,
      },
      provider,
    );
    const cP = Skia.Paint();
    cP.setColor(safeSkColor("#00E5FF"));
    cP.setAlphaf(0.8);
    cyanBuilder.pushStyle({ fontFamilies: [...WEB_FONT_PRESETS.anton], fontSize: fs, fontStyle: { weight: 900 }, letterSpacing: -1.5 * s }, cP);
    cyanBuilder.addText(tokens.map((t) => t.text).join(" "));
    const cyanPara = cyanBuilder.build();
    cyanPara.layout(w * 0.94);
    canvas.save();
    canvas.translate(w / 2 + offsetX - 4.5 * s, y);
    canvas.scale(baseScale, baseScale);
    cyanPara.paint(canvas, -w * 0.47, 0);
    canvas.restore();

    canvas.save();
    canvas.translate(w / 2 + offsetX, y);
    canvas.scale(baseScale, baseScale);
    para.paint(canvas, -w * 0.47, 0);
    canvas.restore();

    para.dispose();
    redPara.dispose();
    cyanPara.dispose();
    redP.dispose();
    cP.dispose();
    paints.forEach((pt) => pt.dispose());
  };

  const renderFull = (offsetX: number) => {
    const startY = card.line2 ? h * 0.43 : h * 0.465;
    drawRow(card.line1, startY, offsetX);
    if (card.line2) {
      drawRow(card.line2, startY + fs * 1.02, offsetX);
    }
  };

  if (!isGlitching) {
    renderFull(0);
  } else {
    const topShift = ((frame * 19) % 2 === 0 ? 1 : -1) * 32 * glitchInt * s;
    const midShift = ((frame * 13) % 2 === 0 ? -1 : 1) * 26 * glitchInt * s;
    const botShift = ((frame * 29) % 2 === 0 ? 1 : -1) * 22 * glitchInt * s;

    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, 0, w, h * 0.46), ClipOp.Intersect, true);
    renderFull(topShift);
    canvas.restore();

    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, h * 0.46, w, h * 0.07), ClipOp.Intersect, true);
    renderFull(midShift);
    canvas.restore();

    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, h * 0.53, w, h * 0.47), ClipOp.Intersect, true);
    renderFull(botShift);
    canvas.restore();

    drawLinearGradientBox(
      canvas,
      w * 0.12,
      h * 0.475,
      w * 0.76,
      5 * s,
      { x: w * 0.12, y: 0 },
      { x: w * 0.88, y: 0 },
      ["rgba(0,0,0,0)", "#00E5FF", "#FFFFFF", "#FF2A00", "rgba(0,0,0,0)"],
      [0, 0.25, 0.5, 0.8, 1],
      0.85,
    );
    drawLinearGradientBox(
      canvas,
      w * 0.18,
      h * 0.525,
      w * 0.64,
      4 * s,
      { x: w * 0.18, y: 0 },
      { x: w * 0.82, y: 0 },
      ["rgba(0,0,0,0)", "#D91414", "#00E5FF", "rgba(0,0,0,0)"],
      [0, 0.35, 0.75, 1],
      0.75,
    );
  }

  // Scanlines + Dark vignette
  const scan = Skia.Paint();
  scan.setColor(safeSkColor("rgba(0,0,0,0.42)"));
  for (let y = 0; y < h; y += 5 * s) {
    canvas.drawRect(Skia.XYWHRect(0, y, w, 2 * s), scan);
  }
  scan.dispose();

  drawRadialWash(
    canvas,
    w / 2,
    h / 2,
    Math.hypot(w, h) * 0.54,
    ["rgba(0,0,0,0)", "rgba(0,0,0,0.88)"],
    [0.45, 1],
    1,
  );
  return true;
}
