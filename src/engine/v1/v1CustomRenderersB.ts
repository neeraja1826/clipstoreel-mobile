import {
  BlendMode,
  ClipOp,
  Skia,
  type SkImage,
} from "@shopify/react-native-skia";
import type { CustomV1DrawContext } from "./v1CustomRenderers";
import {
  buildColorFilterMatrix,
  clamp,
  drawCoverImage,
  drawCutLightFx,
  drawInkShockwave,
  drawRadialWash,
  drawScreenFlash,
  drawTextParagraph,
  easeInOutCubic,
  easeOutCubic,
  easeOutExp,
  getImageAt,
  interpolateRange,
  lerp,
  safeSkColor,
  type SkiaCanvas,
} from "./v1SkiaPrimitives";
import {
  drawContinuousWarmWash,
  drawDualToneQuote,
  drawFilmStripBurnTransitionExact,
  drawGoogleSearchBentoIntro,
  drawGridColorRevealIntro,
  drawLayeredCollageIntro,
  drawLyricSerifItalic,
  drawPixelResolutionIntro,
  drawRadialTunnelIntro,
  drawSceneTransitionFx,
  drawSilentModeIntro,
  drawSpeedRampSlideFx,
  drawStaggeredSliceBuild,
  drawThumbBeatIntro,
  drawVintageFilmOverlayExact,
  type SceneTransitionPreset,
  type SpeedRampStyle,
} from "./v1TransitionFx";

const clearBg = (canvas: SkiaCanvas, w: number, h: number, color: string) => {
  const p = Skia.Paint();
  p.setColor(safeSkColor(color, "#000000"));
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), p);
  p.dispose();
};

// 16. speed-ramp-edit
function drawSpeedRampEdit(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images } = ctx;
  const w = ctx.spec.width;
  const h = ctx.spec.height;
  clearBg(canvas, w, h, "#000000");

  if (frame >= 540) return;

  if (frame < 180) {
    const op = clamp(frame / 12, 0, 1);
    const sc =
      frame < 173
        ? lerp(1.0, 1.045, frame / 173)
        : lerp(1.045, 0.96, Math.pow((frame - 173) / 7, 3));
    drawCoverImage(canvas, getImageAt(images, 0), 0, 0, w, h, { opacity: op, scale: sc });
    if (frame >= 174) {
      const preFlash = interpolateRange(frame, [174, 179], [0, 0.92]);
      drawRadialWash(
        canvas,
        w / 2,
        h / 2,
        Math.hypot(w, h) * 0.55,
        ["rgba(255,255,255,0.45)", "rgba(255,255,255,0.98)"],
        [0, 0.85],
        preFlash,
        BlendMode.Screen,
      );
    }
    return;
  }

  const cuts: {
    start: number;
    end: number;
    slot: number;
    style: SpeedRampStyle;
    light: "golden-sunlight" | "film-burn";
    int: number;
  }[] = [
    { start: 180, end: 204, slot: 0, style: "flash-zoom", light: "golden-sunlight", int: 0.9 },
    { start: 204, end: 215, slot: 1, style: "vertical-streak", light: "golden-sunlight", int: 0.65 },
    { start: 215, end: 225, slot: 2, style: "tilted-whip", light: "film-burn", int: 0.7 },
    { start: 225, end: 249, slot: 3, style: "defocus-zoom", light: "golden-sunlight", int: 0.75 },
    { start: 249, end: 270, slot: 4, style: "exposure-whip", light: "golden-sunlight", int: 0.85 },
    { start: 270, end: 294, slot: 5, style: "vertical-streak", light: "film-burn", int: 0.8 },
    { start: 294, end: 315, slot: 6, style: "vignette-punch", light: "golden-sunlight", int: 0.7 },
    { start: 315, end: 339, slot: 7, style: "vertical-streak", light: "golden-sunlight", int: 0.8 },
    { start: 339, end: 360, slot: 8, style: "vignette-punch", light: "film-burn", int: 0.75 },
    { start: 360, end: 384, slot: 0, style: "exposure-whip", light: "golden-sunlight", int: 0.9 },
    { start: 384, end: 395, slot: 1, style: "vertical-streak", light: "golden-sunlight", int: 0.65 },
    { start: 395, end: 405, slot: 2, style: "tilted-whip", light: "film-burn", int: 0.7 },
    { start: 405, end: 429, slot: 3, style: "defocus-zoom", light: "golden-sunlight", int: 0.75 },
    { start: 429, end: 450, slot: 4, style: "exposure-whip", light: "golden-sunlight", int: 0.85 },
    { start: 450, end: 474, slot: 5, style: "vertical-streak", light: "film-burn", int: 0.8 },
    { start: 474, end: 495, slot: 6, style: "vignette-punch", light: "golden-sunlight", int: 0.7 },
    { start: 495, end: 519, slot: 7, style: "vertical-streak", light: "golden-sunlight", int: 0.8 },
    { start: 519, end: 540, slot: 8, style: "vignette-punch", light: "film-burn", int: 0.85 },
  ];
  const idx = Math.max(0, cuts.findIndex((c) => frame >= c.start && frame < c.end));
  const active = cuts[idx];
  const prevSlot = idx === 0 ? 0 : cuts[idx - 1].slot;
  const lf = frame - active.start;
  const dur = active.end - active.start;

  drawSpeedRampSlideFx(canvas, {
    fromImg: idx === 0 ? null : getImageAt(images, prevSlot),
    toImg: getImageAt(images, active.slot),
    w,
    h,
    localFrame: lf,
    slotDuration: dur,
    stylePreset: active.style,
  });
  drawCutLightFx(canvas, w, h, active.light, lf, 14, active.int);
  drawContinuousWarmWash(canvas, w, h, "gold-16");

  if (frame >= 532) {
    drawScreenFlash(canvas, w, h, "#000000", clamp((frame - 532) / 8, 0, 1));
  }
}

// 17. cheap-thrills
function drawCheapThrills(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images } = ctx;
  const w = ctx.spec.width;
  const h = ctx.spec.height;
  clearBg(canvas, w, h, "#000000");

  if (frame >= 344) return;
  if (frame < 54) {
    drawCoverImage(canvas, getImageAt(images, 0), 0, 0, w, h, {
      opacity: clamp(frame / 33, 0, 1),
      scale: lerp(1.0, 1.06, frame / 54),
    });
    return;
  }

  if (
    drawFilmStripBurnTransitionExact(
      canvas,
      getImageAt(images, 7),
      getImageAt(images, 1),
      frame,
      w,
      h,
      193,
      12,
    )
  ) {
    drawContinuousWarmWash(canvas, w, h, "gold-16");
    return;
  }

  const slides: {
    start: number;
    end: number;
    slot: number;
    tx: SceneTransitionPreset;
    light: "golden-sunlight" | "film-burn";
    int: number;
  }[] = [
    { start: 54, end: 75, slot: 1, tx: "optical-dissolve", light: "golden-sunlight", int: 0.75 },
    { start: 75, end: 96, slot: 2, tx: "horizontal-blur-snap", light: "golden-sunlight", int: 0.65 },
    { start: 96, end: 117, slot: 3, tx: "optical-dissolve", light: "film-burn", int: 0.7 },
    { start: 117, end: 137, slot: 4, tx: "vertical-blur-snap", light: "golden-sunlight", int: 0.65 },
    { start: 137, end: 158, slot: 5, tx: "horizontal-blur-snap", light: "golden-sunlight", int: 0.65 },
    { start: 158, end: 177, slot: 6, tx: "optical-dissolve", light: "film-burn", int: 0.7 },
    { start: 177, end: 198, slot: 7, tx: "horizontal-blur-snap", light: "golden-sunlight", int: 0.65 },
    { start: 198, end: 219, slot: 1, tx: "optical-dissolve", light: "film-burn", int: 0.85 },
    { start: 219, end: 240, slot: 2, tx: "horizontal-blur-snap", light: "golden-sunlight", int: 0.65 },
    { start: 240, end: 260, slot: 3, tx: "vertical-blur-snap", light: "golden-sunlight", int: 0.65 },
    { start: 260, end: 281, slot: 4, tx: "optical-dissolve", light: "film-burn", int: 0.75 },
    { start: 281, end: 302, slot: 5, tx: "horizontal-blur-snap", light: "golden-sunlight", int: 0.65 },
    { start: 302, end: 321, slot: 6, tx: "vertical-blur-snap", light: "golden-sunlight", int: 0.65 },
    { start: 321, end: 344, slot: 7, tx: "optical-dissolve", light: "film-burn", int: 0.75 },
  ];
  const idx = Math.max(0, slides.findIndex((s) => frame >= s.start && frame < s.end));
  const active = slides[idx];
  const prevSlot = idx === 0 ? 0 : slides[idx - 1].slot;
  const lf = frame - active.start;
  const dur = Math.max(1, active.end - active.start);

  drawSceneTransitionFx(canvas, {
    fromImg: getImageAt(images, prevSlot),
    toImg: getImageAt(images, active.slot),
    w,
    h,
    localFrame: lf,
    durationInFrames: 7,
    preset: active.tx,
    targetScale: lerp(1.06, 1.01, lf / dur),
  });
  drawCutLightFx(canvas, w, h, active.light, lf, 11, active.int);
  drawContinuousWarmWash(canvas, w, h, "gold-16");
}

// 18. cutest-person
function drawCutestPerson(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, spec } = ctx;
  clearBg(canvas, spec.width, spec.height, "#1f2024");
  drawGoogleSearchBentoIntro(canvas, images, frame, spec.width, spec.height, 311, spec.fps);
}

// 19. chellama
function drawChellama(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images } = ctx;
  const w = ctx.spec.width;
  const h = ctx.spec.height;
  clearBg(canvas, w, h, "#000000");

  if (frame < 60) {
    drawRadialTunnelIntro(canvas, getImageAt(images, 0), frame, w, h, true);
    return;
  }

  const slides: {
    start: number;
    end: number;
    slot: number;
    tx: SceneTransitionPreset;
    light: "golden-sunlight" | "film-burn";
    int: number;
  }[] = [
    { start: 60, end: 150, slot: 1, tx: "wave-whip", light: "golden-sunlight", int: 0.9 },
    { start: 150, end: 240, slot: 2, tx: "optical-dissolve", light: "film-burn", int: 0.85 },
    { start: 240, end: 330, slot: 3, tx: "wave-whip", light: "golden-sunlight", int: 0.9 },
    { start: 330, end: 442, slot: 4, tx: "optical-dissolve", light: "film-burn", int: 0.9 },
  ];
  const idx = Math.max(0, slides.findIndex((s) => frame >= s.start && frame < s.end));
  const active = slides[idx];
  const prevSlot = idx === 0 ? 0 : slides[idx - 1].slot;
  const lf = frame - active.start;
  const dur = Math.max(1, active.end - active.start);
  const phase = idx * 1.9 + 0.6;

  drawSceneTransitionFx(canvas, {
    fromImg: getImageAt(images, prevSlot),
    toImg: getImageAt(images, active.slot),
    w,
    h,
    localFrame: lf,
    durationInFrames: 12,
    preset: active.tx,
    targetScale: lerp(1.09, 1.01, lf / dur),
    gyroOffsetX: Math.sin(lf * 0.1 + phase) * 8,
    gyroOffsetY: Math.cos(lf * 0.08 + phase) * 6,
    gyroRotateDeg: Math.sin(lf * 0.07 + phase) * 0.55,
  });
  drawCutLightFx(canvas, w, h, active.light, lf, 18, active.int);
  drawContinuousWarmWash(canvas, w, h, "gold-16");

  // Iris Close f405..442
  if (frame >= 405) {
    const radPct = interpolateRange(frame, [405, 428], [115, 0], easeInOutCubic);
    const maxR = Math.hypot(w, h) * 0.55;
    const outerR = Math.max(1, (radPct / 100) * maxR);
    const innerRatio = Math.max(0, (radPct - 18) / Math.max(0.01, radPct));
    drawRadialWash(
      canvas,
      w / 2,
      h / 2,
      outerR,
      ["rgba(0,0,0,0)", "#000000"],
      [innerRatio, 1],
      1,
    );
    const outer = Skia.Path.MakeFromSVGString(
      `M 0 0 H ${w} V ${h} H 0 Z M ${w / 2 + outerR} ${h / 2} A ${outerR} ${outerR} 0 1 0 ${w / 2 - outerR} ${h / 2} A ${outerR} ${outerR} 0 1 0 ${w / 2 + outerR} ${h / 2} Z`,
    );
    if (outer) {
      const p = Skia.Paint();
      p.setColor(safeSkColor("#000000"));
      canvas.drawPath(outer, p);
      p.dispose();
      outer.dispose();
    }
  }
}

// 20. jaalakaari
function drawJaalakaari(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images } = ctx;
  const w = ctx.spec.width;
  const h = ctx.spec.height;
  clearBg(canvas, w, h, "#000000");

  const op =
    interpolateRange(frame, [0, 10], [0, 1]) *
    interpolateRange(frame, [568, 593], [1, 0]);
  if (op <= 0.004) return;

  const slides: {
    start: number;
    end: number;
    slot: number;
    tx: SceneTransitionPreset;
    light: "golden-sunlight" | "film-burn";
    int: number;
  }[] = [
    { start: 0, end: 120, slot: 0, tx: "optical-dissolve", light: "golden-sunlight", int: 0.55 },
    { start: 120, end: 180, slot: 1, tx: "optical-dissolve", light: "golden-sunlight", int: 0.7 },
    { start: 180, end: 270, slot: 2, tx: "horizontal-blur-snap", light: "golden-sunlight", int: 0.65 },
    { start: 270, end: 360, slot: 3, tx: "optical-dissolve", light: "film-burn", int: 0.85 },
    { start: 360, end: 450, slot: 4, tx: "optical-dissolve", light: "golden-sunlight", int: 0.85 },
    { start: 450, end: 593, slot: 5, tx: "vertical-blur-snap", light: "golden-sunlight", int: 0.7 },
  ];
  const idx = Math.max(0, slides.findIndex((s) => frame >= s.start && frame < s.end));
  const active = slides[idx];
  const lf = frame - active.start;
  const dur = active.end - active.start;

  drawSceneTransitionFx(canvas, {
    fromImg: idx === 0 ? null : getImageAt(images, slides[idx - 1].slot),
    toImg: getImageAt(images, active.slot),
    w,
    h,
    localFrame: lf,
    durationInFrames: 12,
    preset: active.tx,
    targetScale: lerp(1.0, 1.05, lf / dur),
    opacity: op,
  });
  drawCutLightFx(canvas, w, h, active.light, lf, 18, active.int * op);
  drawContinuousWarmWash(canvas, w, h, "gold-16");

  if (idx === 2 || idx === 3) {
    const preGlow = interpolateRange(frame, [active.end - 6, active.end], [0, 0.5]);
    drawScreenFlash(canvas, w, h, "#FBBF24", preGlow * op, true);
  }
}

// 21. dance-monkey
function drawDanceMonkey(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images } = ctx;
  const w = spec.width;
  const h = spec.height;
  clearBg(canvas, w, h, "#000000");

  if (frame < 162) {
    drawGridColorRevealIntro(canvas, images, frame, w, h, 162, spec.fps);
    return;
  }

  const endFadeOut = interpolateRange(frame, [375, 385], [1, 0]);
  if (endFadeOut <= 0.004) return;

  const beatStarts = Array.from({ length: 24 }, (_, i) => 162 + i * 9);
  let idx = 0;
  for (let i = 0; i < beatStarts.length; i++) {
    if (frame >= beatStarts[i]) idx = i;
  }
  const start = beatStarts[idx];
  const end = idx < beatStarts.length - 1 ? beatStarts[idx + 1] : 385;
  const lf = frame - start;
  const dur = end - start;

  drawSceneTransitionFx(canvas, {
    fromImg: idx === 0 ? null : getImageAt(images, (idx - 1) % 9),
    toImg: getImageAt(images, idx % 9),
    w,
    h,
    localFrame: lf,
    durationInFrames: dur,
    preset: "thumb-diagonal",
    diagonalDirection: idx % 2 === 0 ? "right-top" : "left-bottom",
    targetScale: 1.15,
    opacity: endFadeOut,
  });
  drawCutLightFx(
    canvas,
    w,
    h,
    idx % 4 === 2 ? "film-burn" : "golden-sunlight",
    lf,
    9,
    (idx === 0 ? 0.9 : 0.65) * endFadeOut,
  );
  drawContinuousWarmWash(canvas, w, h, "gold-16");
}

// 22. shape-of-you
function drawShapeOfYou(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, spec } = ctx;
  const w = spec.width;
  const h = spec.height;
  clearBg(canvas, w, h, "#000000");

  if (frame < 122) {
    drawThumbBeatIntro(canvas, frame, w, h);
    return;
  }

  const endFadeOut = interpolateRange(frame, [446, 453], [1, 0]);
  if (endFadeOut <= 0.004) return;

  const beatStarts = [
    122, 135, 150, 165, 180, 195, 210, 225, 240, 255, 270, 285, 300, 315, 330,
    345, 360, 375, 390, 405, 420, 435,
  ];
  let idx = 0;
  for (let i = 0; i < beatStarts.length; i++) {
    if (frame >= beatStarts[i]) idx = i;
  }
  const start = beatStarts[idx];
  const end = idx < beatStarts.length - 1 ? beatStarts[idx + 1] : 459;
  const lf = frame - start;
  const dur = end - start;

  drawSceneTransitionFx(canvas, {
    fromImg: idx === 0 ? null : getImageAt(images, idx - 1),
    toImg: getImageAt(images, idx),
    w,
    h,
    localFrame: lf,
    durationInFrames: dur,
    preset: "thumb-diagonal",
    diagonalDirection: idx % 2 === 0 ? "right-top" : "left-bottom",
    targetScale: 1.15,
    opacity: endFadeOut,
  });
  drawCutLightFx(
    canvas,
    w,
    h,
    idx % 4 === 2 ? "film-burn" : "golden-sunlight",
    lf,
    10,
    (idx === 0 ? 0.9 : 0.65) * endFadeOut,
  );
  drawContinuousWarmWash(canvas, w, h, "gold-16");
}

// 23. pixels
function drawPixels(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images } = ctx;
  const w = spec.width;
  const h = spec.height;
  clearBg(canvas, w, h, "#000000");

  if (frame < 150) {
    drawPixelResolutionIntro(canvas, getImageAt(images, 0), frame, w, h);
    return;
  }

  const endFadeOut = interpolateRange(frame, [425, 447], [1, 0]);
  if (endFadeOut <= 0.004) return;

  const slides: {
    start: number;
    end: number;
    slot: number;
    tx: SceneTransitionPreset;
    light: "golden-sunlight" | "film-burn";
    int: number;
  }[] = [
    { start: 150, end: 183, slot: 0, tx: "optical-dissolve", light: "golden-sunlight", int: 0.9 },
    { start: 183, end: 220, slot: 1, tx: "horizontal-blur-snap", light: "golden-sunlight", int: 0.75 },
    { start: 220, end: 253, slot: 2, tx: "double-exposure", light: "film-burn", int: 0.8 },
    { start: 253, end: 290, slot: 3, tx: "vertical-blur-snap", light: "golden-sunlight", int: 0.75 },
    { start: 290, end: 340, slot: 4, tx: "optical-dissolve", light: "film-burn", int: 0.85 },
    { start: 340, end: 447, slot: 5, tx: "horizontal-blur-snap", light: "golden-sunlight", int: 0.85 },
  ];
  const idx = Math.max(0, slides.findIndex((s) => frame >= s.start && frame < s.end));
  const active = slides[idx];
  const lf = frame - active.start;
  const dur = active.end - active.start;
  const phase = idx * 2.05 + 0.5;

  drawSceneTransitionFx(canvas, {
    fromImg: idx === 0 ? null : getImageAt(images, slides[idx - 1].slot),
    toImg: getImageAt(images, active.slot),
    w,
    h,
    localFrame: lf,
    durationInFrames: 11,
    preset: active.tx,
    targetScale: lerp(1.02, 1.07, lf / dur),
    gyroOffsetX: Math.sin(lf * 0.13 + phase) * 9,
    gyroOffsetY: Math.cos(lf * 0.11 + phase) * 7,
    gyroRotateDeg: Math.sin(lf * 0.09 + phase) * 0.65,
    opacity: endFadeOut,
  });
  drawCutLightFx(canvas, w, h, active.light, lf, 16, active.int * endFadeOut);
  drawContinuousWarmWash(canvas, w, h, "gold-16");

  if (idx < 5) {
    const preGlow = interpolateRange(frame, [active.end - 5, active.end], [0, 0.5]);
    drawScreenFlash(canvas, w, h, "#FBBF24", preGlow * endFadeOut, true);
  }
}

// 24. vazhithunaiye
function drawVazhithunaiye(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images } = ctx;
  const w = spec.width;
  const h = spec.height;
  clearBg(canvas, w, h, "#000000");

  if (frame < 266) {
    drawLayeredCollageIntro(canvas, images, frame, w, h, [0, 39, 81, 120, 186], 266, spec.fps);
    return;
  }

  const endFadeOut = interpolateRange(frame, [502, 519], [1, 0]);
  if (endFadeOut <= 0.004) return;

  const slides: {
    start: number;
    end: number;
    slot: number;
    tx: SceneTransitionPreset;
    light: "golden-sunlight" | "film-burn";
    int: number;
  }[] = [
    { start: 266, end: 327, slot: 0, tx: "optical-dissolve", light: "golden-sunlight", int: 0.85 },
    { start: 327, end: 384, slot: 1, tx: "double-exposure", light: "film-burn", int: 0.8 },
    { start: 384, end: 425, slot: 2, tx: "optical-dissolve", light: "golden-sunlight", int: 0.75 },
    { start: 425, end: 470, slot: 3, tx: "horizontal-blur-snap", light: "film-burn", int: 0.95 },
    { start: 470, end: 519, slot: 4, tx: "optical-dissolve", light: "golden-sunlight", int: 0.9 },
  ];
  const idx = Math.max(0, slides.findIndex((s) => frame >= s.start && frame < s.end));
  const active = slides[idx];
  const lf = frame - active.start;
  const dur = active.end - active.start;
  const phase = idx * 1.9 + 0.6;

  drawSceneTransitionFx(canvas, {
    fromImg: idx === 0 ? null : getImageAt(images, slides[idx - 1].slot),
    toImg: getImageAt(images, active.slot),
    w,
    h,
    localFrame: lf,
    durationInFrames: 12,
    preset: active.tx,
    targetScale: lerp(1.02, 1.07, lf / dur),
    gyroOffsetX: Math.sin(lf * 0.13 + phase) * 9,
    gyroOffsetY: Math.cos(lf * 0.11 + phase) * 7,
    gyroRotateDeg: Math.sin(lf * 0.09 + phase) * 0.65,
    opacity: endFadeOut,
  });
  drawCutLightFx(canvas, w, h, active.light, lf, 18, active.int * endFadeOut);
  drawContinuousWarmWash(canvas, w, h, "gold-16");

  if (idx < 4) {
    const preGlow = interpolateRange(frame, [active.end - 6, active.end], [0, 0.55]);
    drawScreenFlash(canvas, w, h, "#FBBF24", preGlow * endFadeOut, true);
  }
}

// 25. neeti-mullai
function drawNeetiMullai(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, spec } = ctx;
  const { width: w, height: h } = spec;
  const s = w / 1080;
  clearBg(canvas, w, h, "#000000");

  const endFadeOut = interpolateRange(frame, [290, 305], [1, 0]);
  if (endFadeOut <= 0.004) return;

  const slots = [
    { start: 0, end: 60, tail: 10, media: 0, z0: 1.0, z1: 1.07, light: "golden-sunlight" as const, int: 0.65 },
    { start: 60, end: 150, tail: 10, media: 1, z0: 1.07, z1: 1.01, light: "film-burn" as const, int: 0.9 },
    { start: 150, end: 210, tail: 10, media: 2, z0: 1.0, z1: 1.07, light: "golden-sunlight" as const, int: 0.85 },
    { start: 210, end: 305, tail: 0, media: 3, z0: 1.06, z1: 1.0, light: "golden-sunlight" as const, int: 0.9 },
  ];

  slots.forEach((slot, idx) => {
    if (frame < slot.start || frame >= slot.end + slot.tail) return;
    const lf = frame - slot.start;
    const dur = slot.end - slot.start;
    const sc = lerp(slot.z0, slot.z1, clamp(lf / dur, 0, 1));
    const floatX = Math.sin(lf * 0.08 + idx * 1.5) * 6 * s;
    const floatY = Math.cos(lf * 0.07 + idx * 1.5) * 5 * s;
    const enterOp = clamp(lf / (idx === 0 ? 8 : 10), 0, 1);
    const bright = interpolateRange(lf, [0, 3, 14], [1.45, 1.25, 1.02]);

    drawCoverImage(canvas, getImageAt(images, slot.media), 0, 0, w, h, {
      translateX: floatX,
      translateY: floatY,
      scale: sc,
      opacity: enterOp * endFadeOut,
      matrix: buildColorFilterMatrix({ brightness: bright, contrast: 1.04, saturate: 1.08 }),
    });
    drawCutLightFx(canvas, w, h, slot.light, lf, 16, slot.int * endFadeOut);
  });

  drawVintageFilmOverlayExact(canvas, frame, w, h);
  if (endFadeOut < 0.999) {
    drawScreenFlash(canvas, w, h, "#000000", 1 - endFadeOut);
  }
}

// 26. lik
function drawLik(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images } = ctx;
  const w = spec.width;
  const h = spec.height;
  clearBg(canvas, w, h, "#000000");

  if (frame < 60) {
    drawSilentModeIntro(canvas, frame, w, h, spec.fps);
    return;
  }

  const endFadeOut = interpolateRange(frame, [330, 345], [1, 0]);
  if (endFadeOut <= 0.004) return;

  const slideStarts = [60, 90, 120, 150, 180, 210, 240, 270, 300];
  let idx = 0;
  for (let i = 0; i < slideStarts.length; i++) {
    if (frame >= slideStarts[i]) idx = i;
  }
  const start = slideStarts[idx];
  const end = idx < slideStarts.length - 1 ? slideStarts[idx + 1] : 345;
  const lf = frame - start;
  const dur = end - start;
  const phase = idx * 1.85 + 0.4;

  drawSceneTransitionFx(canvas, {
    fromImg: idx === 0 ? null : getImageAt(images, idx - 1),
    toImg: getImageAt(images, idx),
    w,
    h,
    localFrame: lf,
    durationInFrames: 12,
    preset: idx === 0 ? "optical-dissolve" : "double-exposure",
    targetScale: lerp(1.07, 1.02, lf / dur),
    gyroOffsetX: Math.sin(lf * 0.14 + phase) * 9,
    gyroOffsetY: Math.cos(lf * 0.12 + phase) * 7,
    gyroRotateDeg: Math.sin(lf * 0.1 + phase) * 0.65,
    opacity: endFadeOut,
  });
  drawCutLightFx(canvas, w, h, "golden-sunlight", lf, 16, (idx === 4 ? 0.95 : 0.55) * endFadeOut);
  drawContinuousWarmWash(canvas, w, h, "gold-14");
}

// 27. marvel-rush
function drawMarvelRush(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, fixedMediaImages } = ctx;
  const { width: w, height: h } = ctx.spec;
  const s = w / 1080;
  clearBg(canvas, w, h, "#000000");

  if (frame < 159) {
    const fixed =
      fixedMediaImages?.["defaults/marvel-rush/intro.mp4"] ??
      fixedMediaImages?.["/defaults/marvel-rush/intro.mp4"] ??
      getImageAt(images, 0);
    drawCoverImage(canvas, fixed, 0, 0, w, h);
    return;
  }

  const cuts: {
    start: number;
    end: number;
    slot: number;
    motion: "punch-in" | "punch-out" | "pan-left" | "shake" | "slow-zoom-out" | "slow-zoom-in";
    entry: "cut" | "whip-up" | "whip-left" | "glitch" | "zoom-burst";
    flash?: number;
  }[] = [
    { start: 159, end: 169, slot: 0, motion: "punch-in", entry: "cut", flash: 0.78 },
    { start: 169, end: 183, slot: 1, motion: "punch-out", entry: "cut" },
    { start: 183, end: 198, slot: 2, motion: "punch-in", entry: "whip-up" },
    { start: 198, end: 213, slot: 3, motion: "pan-left", entry: "cut" },
    { start: 213, end: 224, slot: 4, motion: "punch-in", entry: "cut", flash: 0.7 },
    { start: 224, end: 239, slot: 5, motion: "shake", entry: "cut" },
    { start: 239, end: 254, slot: 6, motion: "punch-out", entry: "cut" },
    { start: 254, end: 264, slot: 7, motion: "punch-in", entry: "glitch" },
    { start: 264, end: 279, slot: 8, motion: "punch-in", entry: "cut", flash: 0.72 },
    { start: 279, end: 294, slot: 9, motion: "slow-zoom-out", entry: "cut" },
    { start: 294, end: 309, slot: 10, motion: "punch-in", entry: "whip-left" },
    { start: 309, end: 319, slot: 11, motion: "punch-out", entry: "cut", flash: 0.68 },
    { start: 319, end: 334, slot: 12, motion: "punch-in", entry: "cut" },
    { start: 334, end: 344, slot: 13, motion: "punch-out", entry: "glitch" },
    { start: 344, end: 359, slot: 14, motion: "shake", entry: "cut", flash: 0.78 },
    { start: 359, end: 394, slot: 15, motion: "slow-zoom-in", entry: "zoom-burst", flash: 0.85 },
  ];
  const active = cuts.find((c) => frame >= c.start && frame < c.end) ?? cuts[cuts.length - 1];
  const lf = frame - active.start;
  const dur = active.end - active.start;

  let sc = 1.0;
  let tx = 0;
  let ty = 0;
  let blur = 0;
  let skewX = 0;

  if (active.motion === "punch-in") {
    sc = interpolateRange(lf, [0, 4, dur], [1.14, 1.04, 1.0], easeOutCubic);
  } else if (active.motion === "punch-out") {
    sc = interpolateRange(lf, [0, 4, dur], [1.0, 1.06, 1.11], easeOutCubic);
  } else if (active.motion === "pan-left") {
    sc = 1.1;
    tx = (lerp(3.5, -3.5, lf / dur) / 100) * w;
  } else if (active.motion === "shake") {
    const decay = clamp(1 - lf / 8, 0, 1);
    tx = Math.sin(lf * 2.8) * 16 * decay * s;
    ty = Math.cos(lf * 3.2) * 12 * decay * s;
    sc = 1.07 + decay * 0.05;
  } else if (active.motion === "slow-zoom-out") {
    sc = lerp(1.1, 1.0, lf / dur);
  } else {
    sc = lerp(1.0, 1.1, lf / dur);
  }

  const tDur = clamp(Math.floor(dur * 0.45), 3, 6);
  if (lf < tDur) {
    const p = clamp(lf / tDur, 0, 1);
    if (active.entry === "whip-up") {
      ty += lerp(0.26 * h, 0, easeOutCubic(p));
      blur = lerp(9, 0, p) * s;
    } else if (active.entry === "whip-left") {
      tx += lerp(0.26 * w, 0, easeOutCubic(p));
      blur = lerp(9, 0, p) * s;
    } else if (active.entry === "zoom-burst") {
      sc *= lerp(1.3, 1.0, easeOutExp(p));
      blur = lerp(8, 0, p) * s;
    }
  }
  if (active.entry === "glitch" && lf < 4) {
    const gx = (lf % 2 === 0 ? 14 : -14) * s;
    tx += gx;
    skewX = gx * 0.25;
  }

  drawCoverImage(canvas, getImageAt(images, active.slot), 0, 0, w, h, {
    scale: sc,
    translateX: tx,
    translateY: ty,
    blur,
    skewXDeg: skewX,
  });
  if (active.flash) {
    const flashOp = interpolateRange(lf, [0, 1, 5], [active.flash, active.flash * 0.7, 0]);
    drawScreenFlash(canvas, w, h, "#FFFFFF", flashOp, true);
  }
}

// 27b. vacchindiamma
function drawVacchindiamma(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, fixedMediaImages } = ctx;
  const { width: w, height: h } = ctx.spec;
  const s = w / 1080;
  clearBg(canvas, w, h, "#000000");

  const COLLAGE_END = 264;
  if (frame < COLLAGE_END) {
    const halfW = w * 0.5;
    const halfH = h * 0.5;
    const quads = [
      { start: 0, slot: 0, x: 0, y: 0 },
      { start: 30, slot: 1, x: halfW, y: 0 },
      { start: 60, slot: 2, x: 0, y: halfH },
      { start: 90, slot: 3, x: halfW, y: halfH },
    ];
    for (const q of quads) {
      if (frame < q.start) continue;
      const lf = frame - q.start;
      const opacity = clamp(lf / 10, 0, 1);
      const drift = lerp(1.06, 1.0, clamp(lf / (COLLAGE_END - q.start), 0, 1));
      drawCoverImage(canvas, getImageAt(images, q.slot), q.x, q.y, halfW, halfH, {
        opacity,
        scale: drift,
      });
    }

    const flower =
      fixedMediaImages?.["flower.png"] ?? fixedMediaImages?.["/flower.png"];
    if (flower) {
      const fSize = 250 * s;
      const fSpring = easeOutCubic(clamp(frame / 14, 0, 1));
      const fBreath = 1 + Math.sin(frame * 0.08) * 0.025;
      const fRot = Math.sin(frame * 0.05) * 3.5;
      drawCoverImage(
        canvas,
        flower,
        (w - fSize) * 0.5,
        (h - fSize) * 0.5,
        fSize,
        fSize,
        {
          scale: fSpring * fBreath,
          rotateDeg: fRot,
        },
      );
    }

    if (frame >= COLLAGE_END - 9) {
      const preDropFlash = interpolateRange(
        frame,
        [COLLAGE_END - 9, COLLAGE_END],
        [0, 0.85],
      );
      drawScreenFlash(canvas, w, h, "#FB923C", preDropFlash, true);
    }
    return;
  }

  const slides = [
    { start: 264, end: 297, slot: 4 },
    { start: 297, end: 330, slot: 5 },
    { start: 330, end: 369, slot: 6 },
    { start: 369, end: 507, slot: 7 },
  ];
  let idx = 0;
  for (let i = slides.length - 1; i >= 0; i--) {
    if (frame >= slides[i].start) {
      idx = i;
      break;
    }
  }
  const active = slides[idx];
  const lf = frame - active.start;
  const dur = active.end - active.start;
  const phase = idx * 2.1 + 0.5;
  const floatX = Math.sin(lf * 0.12 + phase) * 10 * s;
  const floatY = Math.cos(lf * 0.1 + phase) * 8 * s;
  const rotZ = Math.sin(lf * 0.09 + phase) * 0.7;
  const slideScale = lerp(1.08, 1.03, clamp(lf / dur, 0, 1));
  const endFadeOut =
    frame >= 490 ? interpolateRange(frame, [490, 507], [1, 0]) : 1;

  if (lf < 14) {
    const prevSlot = idx === 0 ? 3 : slides[idx - 1].slot;
    const dissolve = clamp(lf / 14, 0, 1);
    drawCoverImage(canvas, getImageAt(images, prevSlot), 0, 0, w, h, {
      opacity: (1 - dissolve) * endFadeOut,
    });
    drawCoverImage(canvas, getImageAt(images, active.slot), 0, 0, w, h, {
      opacity: dissolve * endFadeOut,
      scale: slideScale,
      translateX: floatX,
      translateY: floatY,
      rotateDeg: rotZ,
    });
  } else {
    drawCoverImage(canvas, getImageAt(images, active.slot), 0, 0, w, h, {
      opacity: endFadeOut,
      scale: slideScale,
      translateX: floatX,
      translateY: floatY,
      rotateDeg: rotZ,
    });
  }

  if (lf < 20) {
    const lightOp = interpolateRange(lf, [0, 3, 20], [0.55, 0.7, 0]);
    drawScreenFlash(canvas, w, h, "#F59E0B", lightOp * endFadeOut, true);
  }
  if (idx < slides.length - 1 && frame >= active.end - 5) {
    const preWarmth = interpolateRange(frame, [active.end - 5, active.end], [0, 0.6]);
    drawScreenFlash(canvas, w, h, "#FB923C", preWarmth * endFadeOut, true);
  }
}

// 28. othayadi
function drawOthayadi(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images } = ctx;
  const w = spec.width;
  const h = spec.height;
  clearBg(canvas, w, h, "#000000");

  if (frame < 144) {
    drawStaggeredSliceBuild(canvas, getImageAt(images, 0), frame, w, h, [0, 19, 40, 60, 79]);
    return;
  }

  if (frame < 180) {
    const lf = frame - 144;
    drawSceneTransitionFx(canvas, {
      fromImg: getImageAt(images, 0),
      toImg: getImageAt(images, 1),
      w,
      h,
      localFrame: lf,
      durationInFrames: 18,
      preset: "brush-sweep",
      targetScale: lerp(1.06, 1.0, lf / 36),
    });
    drawInkShockwave(canvas, w, h, lf / 36);
    drawCutLightFx(canvas, w, h, "golden-sunlight", lf, 20, 0.9);
    drawContinuousWarmWash(canvas, w, h, "gold-16");
    return;
  }

  const endFadeOut = interpolateRange(frame, [636, 647], [1, 0]);
  if (endFadeOut <= 0.004) return;

  const cutIdx = spec.cuts.findIndex((c) => frame >= c.startFrame && frame < c.endFrame);
  const cut = cutIdx >= 0 ? spec.cuts[cutIdx] : spec.cuts[spec.cuts.length - 1];
  const prevCut = cutIdx > 0 ? spec.cuts[cutIdx - 1] : null;
  if (cut) {
    const lf = frame - cut.startFrame;
    const dur = Math.max(1, cut.endFrame - cut.startFrame);
    drawSceneTransitionFx(canvas, {
      fromImg: prevCut ? getImageAt(images, prevCut.slotIndex) : null,
      toImg: getImageAt(images, cut.slotIndex),
      w,
      h,
      localFrame: lf,
      durationInFrames: 8,
      preset: String(cut.transitionIn) === "wave-whip" || cutIdx % 3 === 0 ? "wave-whip" : "optical-dissolve",
      targetScale: lerp(1.07, 1.01, clamp(lf / dur, 0, 1)),
      opacity: endFadeOut,
    });
    drawCutLightFx(canvas, w, h, cut.lightFx ?? "golden-sunlight", lf, 14, (cut.lightFxIntensity ?? 0.65) * endFadeOut);
    drawContinuousWarmWash(canvas, w, h, "gold-16");
  }
}

// 29. hindi-ishq-hai
function drawHindiIshqHai(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, spec } = ctx;
  const w = spec.width;
  const h = spec.height;
  const s = w / 1080;
  clearBg(canvas, w, h, "#000000");

  if (frame < 78) {
    const op =
      interpolateRange(frame, [0, 14], [0, 1]) *
      interpolateRange(frame, [64, 78], [1, 0]);
    if (op > 0.01) {
      drawTextParagraph(canvas, "“ Describe", w * 0.28, h * 0.43, w * 0.4, 44 * s, "#FFFFFF", { fontPreset: "dm-sans", fontWeight: 400, opacity: op });
      drawTextParagraph(canvas, "Her", w * 0.52, h * 0.395, w * 0.3, 94 * s, "#E5A93C", { fontPreset: "great-vibes", serif: true, italic: true, opacity: op, shadowColor: "rgba(229,169,60,0.35)", shadowBlur: 18 * s });
      drawTextParagraph(canvas, "In Many", w * 0.75, h * 0.43, w * 0.4, 44 * s, "#FFFFFF", { fontPreset: "dm-sans", fontWeight: 400, opacity: op });
      drawTextParagraph(canvas, "Languages “", w / 2, h * 0.505, w * 0.85, 44 * s, "#FFFFFF", { fontPreset: "dm-sans", fontWeight: 400, opacity: op });
    }
    return;
  }

  const slides = [
    { start: 78, end: 117, slot: 0, text: "Hindi *Ishq* Hain" },
    { start: 117, end: 153, slot: 1, text: "Tamilu *Kadal* Le" },
    { start: 153, end: 231, slot: 2, text: "Telugu *Premava* Helu" },
    { start: 231, end: 273, slot: 3, text: "English *Love* You Na" },
    { start: 273, end: 309, slot: 4, text: "Kerala *Premama*" },
    { start: 309, end: 378, slot: 5, text: "Kannada *Preethiya* Helu" },
  ];
  const slideIdx = slides.findIndex((x) => frame >= x.start && frame < x.end);
  if (slideIdx >= 0) {
    const sl = slides[slideIdx];
    const lf = frame - sl.start;
    const dur = sl.end - sl.start;
    const fadeIn = clamp(lf / 11, 0, 1);
    const fadeOut = clamp((dur - lf) / 11, 0, 1);
    const op = fadeIn * fadeOut;

    const phase = slideIdx * 2.35 + 0.7;
    const floatX = (Math.sin(lf * 0.14 + phase) * 15 + Math.cos(lf * 0.27 + phase * 1.4) * 6) * s;
    const floatY = (Math.cos(lf * 0.11 + phase * 1.2) * 13 + Math.sin(lf * 0.23 + phase) * 5) * (h / 1920);
    const rotZ = Math.sin(lf * 0.12 + phase * 0.9) * 1.15 + Math.cos(lf * 0.25 + phase) * 0.35;
    const breathScale = 1.09 + Math.sin(lf * 0.08 + phase) * 0.015;
    const barH = h * 0.12;

    drawCoverImage(canvas, getImageAt(images, sl.slot), 0, barH, w, h - 2 * barH, {
      opacity: op,
      translateX: floatX,
      translateY: floatY,
      rotateDeg: rotZ,
      scale: breathScale,
    });

    const qOp = Skia.Paint();
    qOp.setAlphaf(op);
    canvas.saveLayer(qOp);
    drawDualToneQuote(canvas, sl.text, "", w, h, 44, 285, "#FFFFFF", "#E5A93C");
    canvas.restore();
    qOp.dispose();
  }
}

// 30. aise-kyun-trend
function drawAiseKyunTrend(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, spec } = ctx;
  const w = spec.width;
  const h = spec.height;
  const s = w / 1080;
  clearBg(canvas, w, h, "#050505");

  if (frame < 68) {
    const quads = [
      { delay: 0, slot: 0, x: 0, y: 0, label: "Aise" },
      { delay: 15, slot: 1, x: w / 2, y: 0, label: "Kaise" },
      { delay: 30, slot: 2, x: 0, y: h / 2, label: "Waise" },
      { delay: 45, slot: 3, x: w / 2, y: h / 2, label: "Jaise" },
    ];
    for (const q of quads) {
      if (frame < q.delay) continue;
      const lf = frame - q.delay;
      const blur = interpolateRange(lf, [0, 8], [7, 0]) * s;
      const op = interpolateRange(lf, [0, 7], [0, 0.92]);
      const p = clamp(lf / 12, 0, 1);
      drawCoverImage(canvas, getImageAt(images, q.slot), q.x, q.y, w / 2, h / 2, {
        opacity: p,
        scale: lerp(1.05, 1.0, p),
      });
      drawRadialWash(canvas, q.x + w * 0.25, q.y + h * 0.25, w * 0.35, ["rgba(0,0,0,0.45)", "rgba(0,0,0,0)"], [0, 1], op);
      drawTextParagraph(canvas, q.label, q.x + w / 4, q.y + h / 4 - 28 * s, w * 0.45, 58 * s, "#FFFFFF", {
        serif: true,
        italic: true,
        fontWeight: 400,
        opacity: op,
        shadowBlur: (12 + blur) * s,
      });
    }
    return;
  }

  const endFadeOut = interpolateRange(frame, [326, 348], [1, 0]);
  if (endFadeOut <= 0.004) return;

  const cuts: {
    start: number;
    end: number;
    slot: number;
    tx: SceneTransitionPreset;
    lyric: string;
  }[] = [
    { start: 67, end: 135, slot: 4, tx: "droplet-reveal", lyric: "Kaise bataaye ?" },
    { start: 135, end: 206, slot: 5, tx: "optical-dissolve", lyric: "Kyun tujhko chahe ?" },
    { start: 206, end: 284, slot: 6, tx: "optical-dissolve", lyric: "Yaara batana paaye" },
    { start: 284, end: 348, slot: 7, tx: "optical-dissolve", lyric: "" },
  ];
  const idx = Math.max(0, cuts.findIndex((c) => frame >= c.start && frame < c.end));
  const c = cuts[idx];
  const lf = frame - c.start;

  drawSceneTransitionFx(canvas, {
    fromImg: idx === 0 ? getImageAt(images, 3) : getImageAt(images, cuts[idx - 1].slot),
    toImg: getImageAt(images, c.slot),
    w,
    h,
    localFrame: lf,
    durationInFrames: 16,
    preset: c.tx,
    targetScale: lerp(1.05, 1.0, clamp(lf / 75, 0, 1)),
    opacity: endFadeOut,
  });

  if (idx > 0) {
    drawCutLightFx(canvas, w, h, "golden-sunlight", lf, 18, endFadeOut);
  }
  drawContinuousWarmWash(canvas, w, h, "gold-16");

  if (idx < 3) {
    const preGlow = interpolateRange(frame, [c.end - 6, c.end], [0, 0.55]);
    drawScreenFlash(canvas, w, h, "#FB923C", preGlow * endFadeOut, true);
  }
  if (frame >= 66 && frame <= 116) {
    drawInkShockwave(canvas, w, h, (frame - 66) / 50);
  }
  if (c.lyric && lf <= 65) {
    drawLyricSerifItalic(canvas, c.lyric, lf, 65, w, h, 62, 225, spec.fps);
  }
}

export const CUSTOM_V1_RENDERERS_B: Record<
  string,
  (canvas: SkiaCanvas, ctx: CustomV1DrawContext) => void
> = {
  "speed-ramp-edit": drawSpeedRampEdit,
  "cheap-thrills": drawCheapThrills,
  "cutest-person": drawCutestPerson,
  chellama: drawChellama,
  jaalakaari: drawJaalakaari,
  "dance-monkey": drawDanceMonkey,
  "shape-of-you": drawShapeOfYou,
  pixels: drawPixels,
  vazhithunaiye: drawVazhithunaiye,
  "neeti-mullai": drawNeetiMullai,
  lik: drawLik,
  "marvel-rush": drawMarvelRush,
  vacchindiamma: drawVacchindiamma,
  othayadi: drawOthayadi,
  "hindi-ishq-hai": drawHindiIshqHai,
  "aise-kyun-trend": drawAiseKyunTrend,
};
