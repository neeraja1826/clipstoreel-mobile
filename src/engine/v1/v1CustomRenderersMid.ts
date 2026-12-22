import {
  BlendMode,
  ClipOp,
  PaintStyle,
  Skia,
  TileMode,
  type SkImage,
} from "@shopify/react-native-skia";
import type { TemplateSpecV1 } from "../templateSpec";
import {
  buildColorFilterMatrix,
  clamp,
  drawCoverImage,
  drawCutLightFx,
  drawDiagonalBeamWipe,
  drawRadialWash,
  drawScreenFlash,
  drawSparkleOrBokehParticles,
  drawTextParagraph,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  getImageAt,
  interpolateRange,
  lerp,
  safeSkColor,
  type SkiaCanvas,
} from "./v1SkiaPrimitives";
import {
  drawCenterBoxFlashReveal,
  drawContinuousWarmWash,
  drawLinearGradientBox,
  drawSceneTransitionFx,
  drawUnderdogGlitchText,
} from "./v1TransitionFx";

export type CustomV1DrawContext = {
  spec: TemplateSpecV1;
  frame: number;
  images: (SkImage | null)[];
  fixedMediaImages?: Record<string, SkImage | null>;
  textValues: Record<string, string>;
};

const clearBg = (canvas: SkiaCanvas, w: number, h: number, color: string) => {
  const p = Skia.Paint();
  p.setColor(safeSkColor(color, "#000000"));
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), p);
  p.dispose();
};

const fillBorderRect = (
  canvas: SkiaCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  color: string,
  strokeWidth = 0,
  strokeColor = "#FFFFFF",
  opacity = 1,
) => {
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  fill.setColor(safeSkColor(color));
  fill.setAlphaf(clamp(opacity, 0, 1));
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), radius, radius), fill);
  fill.dispose();
  if (strokeWidth > 0) {
    const stroke = Skia.Paint();
    stroke.setAntiAlias(true);
    stroke.setStyle(PaintStyle.Stroke);
    stroke.setStrokeWidth(strokeWidth);
    stroke.setColor(safeSkColor(strokeColor));
    stroke.setAlphaf(clamp(opacity, 0, 1));
    canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), radius, radius), stroke);
    stroke.dispose();
  }
};

function drawSepiaHalftoneBackdrop(
  canvas: SkiaCanvas,
  img: SkImage | null,
  w: number,
  h: number,
  scale: number,
) {
  const s = w / 1080;
  drawCoverImage(canvas, img, 0, 0, w, h, {
    scale,
    matrix: buildColorFilterMatrix({ sepia: 0.75, contrast: 1.45, brightness: 0.72 }),
  });
  const dotP = Skia.Paint();
  dotP.setColor(safeSkColor("rgba(20,14,8,0.55)"));
  dotP.setAlphaf(0.55);
  const step = 16 * s;
  const r = 2.4 * s;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      canvas.drawCircle(x, y, r, dotP);
    }
  }
  dotP.dispose();
}

// 9. spellbound
export function drawSpellbound(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, textValues } = ctx;
  const { width: w, height: h } = ctx.spec;
  const s = w / 1080;
  clearBg(canvas, w, h, "#040608");

  const filterMat = buildColorFilterMatrix({ contrast: 1.08, saturate: 0.86, sepia: 0.14 });
  const cuts = [
    { start: 0, end: 123, slot: 0, s0: 1.0, s1: 1.08, px0: 0, px1: 0 },
    { start: 123, end: 159, slot: 1, s0: 1.02, s1: 1.09, px0: 0, px1: 0 },
    { start: 159, end: 201, slot: 2, s0: 1.04, s1: 1.0, px0: -1.4, px1: 1.4 },
    { start: 201, end: 234, slot: 3, s0: 1.08, s1: 1.01, px0: 0, px1: 0 },
    { start: 234, end: 265, slot: 4, s0: 1.0, s1: 1.06, px0: 0, px1: 0 },
    { start: 265, end: 309, slot: 5, s0: 1.01, s1: 1.08, px0: 0, px1: 0 },
    { start: 309, end: 339, slot: 6, s0: 1.04, s1: 1.1, px0: 1.2, px1: -1.2 },
    { start: 339, end: 369, slot: 7, s0: 1.08, s1: 1.0, px0: 0, px1: 0 },
    { start: 369, end: 414, slot: 8, s0: 1.0, s1: 1.07, px0: -1.0, px1: 1.0 },
    { start: 414, end: 444, slot: 9, s0: 1.02, s1: 1.09, px0: 0, px1: 0 },
    { start: 444, end: 474, slot: 10, s0: 1.08, s1: 1.01, px0: 0, px1: 0 },
    { start: 474, end: 504, slot: 11, s0: 1.0, s1: 1.07, px0: 1.2, px1: -1.2 },
    { start: 504, end: 570, slot: 12, s0: 1.0, s1: 1.07, px0: 0, px1: 0 },
  ];

  if (frame >= 265 && frame < 281) {
    // Vertical Film-Roll Push Wipe (Slot 4 -> Slot 5) with glowing horizontal gold seam
    const p = easeInOutCubic(clamp((frame - 265) / 16, 0, 1));
    drawCoverImage(canvas, getImageAt(images, 4), 0, -p * h, w, h, { matrix: filterMat, scale: 1.06 });
    drawCoverImage(canvas, getImageAt(images, 5), 0, (1 - p) * h, w, h, { matrix: filterMat, scale: 1.02 });
    const seamY = (1 - p) * h;
    drawLinearGradientBox(
      canvas,
      0,
      seamY - 10 * s,
      w,
      20 * s,
      { x: 0, y: seamY },
      { x: w, y: seamY },
      ["rgba(245,158,11,0.5)", "rgba(254,243,199,0.98)", "rgba(245,158,11,0.5)"],
      [0, 0.5, 1],
      0.95,
      BlendMode.Screen,
    );
  } else {
    const active = cuts.find((c) => frame >= c.start && frame < c.end) ?? cuts[cuts.length - 1];
    const dur = Math.max(1, active.end - active.start);
    const lf = frame - active.start;
    const t = clamp(lf / dur, 0, 1);
    drawCoverImage(canvas, getImageAt(images, active.slot), 0, 0, w, h, {
      matrix: filterMat,
      scale: lerp(active.s0, active.s1, t),
      translateX: (lerp(active.px0, active.px1, t) / 100) * w,
    });
  }

  // Persistent moody dark-academia vignette
  drawRadialWash(
    canvas,
    w / 2,
    h / 2,
    Math.hypot(w, h) * 0.56,
    ["rgba(15,35,45,0.06)", "rgba(4,10,16,0.62)"],
    [0.36, 1],
    1,
  );

  // Ambient amber dust fading out f544..566
  if (frame < 566) {
    canvas.save();
    if (frame >= 544) {
      const p = Skia.Paint();
      p.setAlphaf(clamp((566 - frame) / 22, 0, 1));
      canvas.saveLayer(p);
      drawSparkleOrBokehParticles(canvas, w, h, frame, "magic-dust");
      canvas.restore();
      p.dispose();
    } else {
      drawSparkleOrBokehParticles(canvas, w, h, frame, "magic-dust");
    }
    canvas.restore();
  }

  // Golden film-burn flash f113..134
  if (frame >= 113 && frame <= 134) {
    const op = interpolateRange(frame, [113, 123, 134], [0, 0.96, 0]);
    drawRadialWash(
      canvas,
      w * 0.55,
      h * 0.48,
      Math.hypot(w, h) * 0.55,
      ["rgba(255,251,235,0.95)", "rgba(251,191,36,0.75)", "rgba(245,158,11,0)"],
      [0, 0.45, 1],
      op,
      BlendMode.Screen,
    );
  }

  // Center Misty Serif Title Lockup f0..123
  if (frame < 123) {
    const lockOp = frame >= 106 ? clamp((120 - frame) / 14, 0, 1) : 1;
    if (lockOp > 0.01) {
      const topOp = interpolateRange(frame, [4, 24], [0, 0.96]) * lockOp;
      const topTy = interpolateRange(frame, [4, 26], [14, 0]) * s;
      const mainWord = (textValues.mainWord ?? "Adventure").trim();
      const mainFs = (mainWord.length > 16 ? 68 : mainWord.length > 12 ? 82 : mainWord.length > 9 ? 92 : 104) * s;
      const mainOp = interpolateRange(frame, [8, 34], [0, 1]) * lockOp;
      const mainScale = interpolateRange(frame, [8, 42], [1.08, 1.0]);
      const mainBlur = interpolateRange(frame, [8, 34], [14, 0]) * s;

      drawTextParagraph(canvas, textValues.topWord ?? "The", w / 2, h * 0.375 + topTy, w * 0.8, 44 * s, "#F8FAFC", {
        serif: true,
        italic: true,
        opacity: topOp,
      });

      canvas.save();
      canvas.translate(w / 2, h * 0.465);
      canvas.scale(mainScale, mainScale);
      canvas.translate(-w / 2, -(h * 0.465));
      drawTextParagraph(canvas, mainWord, w / 2, h * 0.425, w * 0.92, mainFs, "#FFFFFF", {
        serif: true,
        fontWeight: 700,
        opacity: mainOp,
        blur: mainBlur,
        shadowColor: "rgba(245,158,11,0.45)",
        shadowBlur: 22 * s,
      });
      canvas.restore();

      const subLine = (textValues.subLine ?? "WILL BEGIN").trim().toUpperCase();
      const subOp = interpolateRange(frame, [26, 48], [0, 0.95]) * lockOp;
      const subTrack = interpolateRange(frame, [26, 52], [0.42, 0.24]) * 28 * s;
      if (subLine && subOp > 0.01) {
        drawTextParagraph(canvas, subLine, w / 2, h * 0.545, w * 0.7, 28 * s, "#F5D08A", {
          serif: true,
          fontWeight: 600,
          letterSpacing: subTrack,
          opacity: subOp,
        });
        const lp = Skia.Paint();
        lp.setColor(safeSkColor("#F5C66E"));
        lp.setStrokeWidth(1.5 * s);
        lp.setAlphaf(subOp * 0.85);
        canvas.drawLine(w * 0.21, h * 0.556, w * 0.21 + 44 * s, h * 0.556, lp);
        canvas.drawLine(w * 0.79 - 44 * s, h * 0.556, w * 0.79, h * 0.556, lp);
        lp.dispose();
      }
    }
  }

  // Fiery parchment burn-out closing circle f546..570
  if (frame >= 546) {
    const p = clamp((frame - 546) / 24, 0, 1);
    const clearR = Math.hypot(w, h) * 0.6 * lerp(0.95, 0, easeInCubic(clamp(p / 0.88, 0, 1)));
    const shader = Skia.Shader.MakeRadialGradient(
      { x: w / 2, y: h / 2 },
      Math.max(4, clearR + 120 * s),
      ["rgba(0,0,0,0)", "rgba(245,158,11,0.9)", "rgba(120,38,8,0.92)", "rgba(4,4,6,0.98)"].map((c) => safeSkColor(c)),
      [0, 0.55, 0.8, 1],
      TileMode.Clamp,
    );
    const bp = Skia.Paint();
    bp.setShader(shader);
    canvas.drawRect(Skia.XYWHRect(0, 0, w, h), bp);
    bp.dispose();
    shader.dispose();
    if (p >= 0.72) {
      drawScreenFlash(canvas, w, h, "#040608", clamp((p - 0.72) / 0.28, 0, 1));
    }
  }
}

// 10. crave
export function drawCrave(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, textValues } = ctx;
  const { width: w, height: h } = ctx.spec;
  const s = w / 1080;
  clearBg(canvas, w, h, "#0a0806");

  const mat = buildColorFilterMatrix({ contrast: 1.09, saturate: 1.16, brightness: 1.02 });
  const bwHigh = buildColorFilterMatrix({ grayscale: 1, contrast: 1.38, brightness: 1.08 });

  if (frame >= 50 && frame < 62) {
    // Diagonal slice wipe In: Slot 0 -> Slot 1
    drawCoverImage(canvas, getImageAt(images, 0), 0, 0, w, h, { matrix: mat, scale: 1.08 });
    const prog = lerp(0, 150, easeInOutCubic((frame - 50) / 12));
    const path = Skia.Path.MakeFromSVGString(
      `M 0 0 L ${(prog / 100) * w} 0 L ${((prog - 45) / 100) * w} ${h} L 0 ${h} Z`,
    );
    if (path) {
      canvas.save();
      canvas.clipPath(path, ClipOp.Intersect, true);
      drawCoverImage(canvas, getImageAt(images, 1), 0, 0, w, h, { matrix: mat });
      canvas.restore();
      path.dispose();
    }
  } else if (frame >= 351 && frame < 365) {
    // Split-panel opposing vertical slide In: Slot 5 -> Slot 6
    const p = easeOutCubic((frame - 351) / 14);
    drawCoverImage(canvas, getImageAt(images, 5), 0, 0, w, h, { matrix: mat });
    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, 0, w / 2, h), ClipOp.Intersect, true);
    drawCoverImage(canvas, getImageAt(images, 6), 0, lerp(-h, 0, p), w, h, { matrix: mat });
    canvas.restore();
    canvas.save();
    canvas.clipRect(Skia.XYWHRect(w / 2, 0, w / 2, h), ClipOp.Intersect, true);
    drawCoverImage(canvas, getImageAt(images, 6), 0, lerp(h, 0, p), w, h, { matrix: mat });
    canvas.restore();
  } else {
    const slides = [
      { start: 0, end: 62, slot: 0, s0: 1.0, s1: 1.08, px0: 0, px1: 0 },
      { start: 50, end: 117, slot: 1, s0: 1.0, s1: 1.07, px0: 0, px1: 0 },
      { start: 117, end: 174, slot: 2, s0: 1.0, s1: 1.07, px0: 0, px1: 0 },
      { start: 174, end: 246, slot: 3, s0: 1.08, s1: 1.01, px0: 0, px1: 0 },
      { start: 246, end: 294, slot: 4, s0: 1.0, s1: 1.09, px0: -1.4, px1: 1.4 },
      { start: 294, end: 365, slot: 5, s0: 1.02, s1: 1.08, px0: 0, px1: 0 },
      { start: 351, end: 423, slot: 6, s0: 1.0, s1: 1.07, px0: 1.2, px1: -1.2 },
      { start: 423, end: 477, slot: 7, s0: 1.0, s1: 1.1, px0: 0, px1: 0 },
      { start: 477, end: 540, slot: 8, s0: 1.08, s1: 1.0, px0: 0, px1: 0 },
    ];
    const active = [...slides].reverse().find((sl) => frame >= sl.start && frame < sl.end) ?? slides[0];
    const lf = frame - active.start;
    const dur = Math.max(1, active.end - active.start);
    let extraX = 0;
    let extraScale = 0;
    let extraBlur = 0;

    // Directional whip blur Out (f111..117) / In (f117..124)
    if (frame >= 111 && frame < 117) {
      const p = easeInCubic((frame - 111) / 6);
      extraX = 0.18 * w * p;
      extraScale = 0.08 * p;
      extraBlur = 10 * s * p;
    } else if (frame >= 117 && frame < 124) {
      const p = 1 - easeOutCubic((frame - 117) / 7);
      extraX = -0.18 * w * p;
      extraScale = 0.08 * p;
      extraBlur = 10 * s * p;
    } else if (frame >= 168 && frame < 174) {
      const p = easeInCubic((frame - 168) / 6);
      extraScale = 0.24 * p;
      extraBlur = 12 * s * p;
    } else if (frame >= 174 && frame < 182) {
      const p = 1 - easeOutCubic((frame - 174) / 8);
      extraScale = 0.22 * p;
      extraBlur = 10 * s * p;
    }

    drawCoverImage(canvas, getImageAt(images, active.slot), 0, 0, w, h, {
      matrix: mat,
      scale: lerp(active.s0, active.s1, lf / dur) + extraScale,
      translateX: (lerp(active.px0, active.px1, lf / dur) / 100) * w + extraX,
      blur: extraBlur,
    });
  }

  // Warm screen-blended radial burst flash f170..180
  if (frame >= 170 && frame <= 180) {
    const op = interpolateRange(frame, [170, 174, 180], [0, 0.45, 0]);
    drawRadialWash(
      canvas,
      w / 2,
      h / 2,
      Math.hypot(w, h) * 0.55,
      ["rgba(255,255,255,0.95)", "rgba(253,230,138,0.65)", "rgba(253,230,138,0)"],
      [0, 0.5, 1],
      op,
      BlendMode.Screen,
    );
  }

  // Persistent radial culinary vignette
  drawRadialWash(canvas, w / 2, h / 2, Math.hypot(w, h) * 0.55, ["rgba(0,0,0,0)", "rgba(12,8,4,0.45)"], [0.48, 1], 1);

  // Monochrome 2x2 Split-Mirror Flash f472..483
  if (frame >= 472 && frame <= 483) {
    const op = interpolateRange(frame, [472, 476, 479, 483], [0, 0.95, 0.95, 0]);
    const ps = interpolateRange(frame, [472, 477, 483], [1.14, 1.0, 1.12]);
    const img8 = getImageAt(images, 8);
    drawCoverImage(canvas, img8, 0, 0, w / 2, h / 2, { matrix: bwHigh, scale: ps, opacity: op });
    drawCoverImage(canvas, img8, w / 2, 0, w / 2, h / 2, { matrix: bwHigh, scale: ps, flipX: true, opacity: op });
    drawCoverImage(canvas, img8, 0, h / 2, w / 2, h / 2, { matrix: bwHigh, scale: ps, flipY: true, opacity: op });
    drawCoverImage(canvas, img8, w / 2, h / 2, w / 2, h / 2, { matrix: bwHigh, scale: ps, flipX: true, flipY: true, opacity: op });
  }

  // Opening Title Overlay f0..57
  if (frame < 57) {
    const fadeOut = frame >= 46 ? clamp((54 - frame) / 8, 0, 1) : 1;
    const topLine = (textValues.topLine ?? "ENJOY").trim().toUpperCase();
    const subLine = (textValues.subLine ?? "YOUR FOOD").trim().toUpperCase();
    if (topLine && fadeOut > 0.01) {
      const topFs = (topLine.length > 10 ? 92 : topLine.length > 7 ? 110 : 128) * s;
      const revealW = w * clamp((frame - 2) / 20, 0, 1);
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(0, 0, revealW, h), ClipOp.Intersect, true);
      drawTextParagraph(canvas, topLine, w / 2, h * 0.41, w * 0.92, topFs, "#FFFFFF", {
        serif: true,
        fontWeight: 700,
        letterSpacing: topFs * 0.08,
        opacity: fadeOut,
        shadowBlur: 18 * s,
      });
      canvas.restore();
    }
    if (subLine && frame >= 14 && fadeOut > 0.01) {
      const subP = clamp((frame - 14) / 14, 0, 1);
      drawTextParagraph(canvas, subLine, w / 2, h * 0.515 + lerp(16, 0, subP) * s, w * 0.88, 38 * s, "#FFF7E6", {
        fontWeight: 700,
        letterSpacing: 38 * 0.32 * s,
        opacity: subP * fadeOut,
      });
    }
  }

  if (frame >= 526) {
    drawScreenFlash(canvas, w, h, "#0a0806", clamp((frame - 526) / 14, 0, 1));
  }
}

// 11. new-era
export function drawNewEra(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, textValues } = ctx;
  const { width: w, height: h } = ctx.spec;
  const s = w / 1080;
  clearBg(canvas, w, h, "#050608");

  if (frame < 174) {
    const img0 = getImageAt(images, 0);
    const img1 = getImageAt(images, 1);
    drawCoverImage(canvas, img0, 0, 0, w, h, { scale: lerp(1.0, 1.07, clamp(frame / 170, 0, 1)) });

    // Clockwise center-anchored wedge polygon starting at (w/2, 0)
    let angleDeg = 0;
    if (frame >= 12 && frame < 48) {
      angleDeg = lerp(0, 180, easeInOutCubic((frame - 12) / 36));
    } else if (frame >= 48 && frame < 128) {
      angleDeg = 180;
    } else if (frame >= 128) {
      angleDeg = lerp(180, 360, easeInOutCubic(clamp((frame - 128) / 42, 0, 1)));
    }

    if (angleDeg > 0.5) {
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.hypot(w, h);
      const pts: string[] = [`M ${cx} ${cy}`, `L ${cx} ${cy - r}`];
      const steps = Math.max(2, Math.ceil(angleDeg / 15));
      for (let i = 1; i <= steps; i++) {
        const a = ((angleDeg * i) / steps - 90) * (Math.PI / 180);
        pts.push(`L ${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}`);
      }
      pts.push("Z");
      const wedge = Skia.Path.MakeFromSVGString(pts.join(" "));
      if (wedge) {
        canvas.save();
        canvas.clipPath(wedge, ClipOp.Intersect, true);
        drawCoverImage(canvas, img1, 0, 0, w, h, {
          scale: lerp(1.0, 1.08, clamp((frame - 12) / 162, 0, 1)),
        });
        canvas.restore();
        wedge.dispose();
      }
    }

    // Radial beam lines during sweep
    const beamOp = interpolateRange(frame, [12, 20, 162, 170], [0, 0.92, 0.92, 0]);
    if (beamOp > 0.01 && angleDeg < 359.5) {
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.hypot(w, h);
      const a = ((angleDeg - 90) * Math.PI) / 180;
      const lp = Skia.Paint();
      lp.setAntiAlias(true);
      lp.setColor(safeSkColor("rgba(255,250,232,0.88)"));
      lp.setStrokeWidth(4.5 * s);
      lp.setAlphaf(beamOp);
      canvas.drawLine(cx, cy, cx, 0, lp);
      canvas.drawLine(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, lp);
      lp.dispose();
    }

    // Left / Right Year Text Lockups
    const leftOp = interpolateRange(frame, [2, 16, 122, 138], [0, 1, 1, 0]);
    if (leftOp > 0.01) {
      const leftMain = textValues.leftMain ?? "2026";
      drawTextParagraph(canvas, textValues.leftTop ?? "Thank you", w * 0.25, h * 0.39, w * 0.44, 38 * s, "#FFF6E5", { serif: true, italic: true, opacity: leftOp });
      drawTextParagraph(canvas, leftMain, w * 0.25, h * 0.435, w * 0.44, (leftMain.length > 5 ? 92 : 118) * s, "#FFFFFF", { fontPreset: "anton", fontWeight: 900, opacity: leftOp });
      drawTextParagraph(canvas, (textValues.leftSub ?? "MEMORIES").toUpperCase(), w * 0.25, h * 0.53, w * 0.44, 20 * s, "#F8FAFC", { letterSpacing: 4.8 * s, fontWeight: 800, opacity: leftOp });
    }
    const rightOp = interpolateRange(frame, [22, 38, 134, 150], [0, 1, 1, 0]);
    if (rightOp > 0.01) {
      const rightMain = textValues.rightMain ?? "2027";
      drawTextParagraph(canvas, textValues.rightTop ?? "Welcome", w * 0.75, h * 0.39, w * 0.44, 38 * s, "#FFF6E5", { serif: true, italic: true, opacity: rightOp });
      drawTextParagraph(canvas, rightMain, w * 0.75, h * 0.435, w * 0.44, (rightMain.length > 5 ? 92 : 118) * s, "#FFFFFF", { fontPreset: "anton", fontWeight: 900, opacity: rightOp });
      drawTextParagraph(canvas, (textValues.rightSub ?? "NEW YEAR").toUpperCase(), w * 0.75, h * 0.53, w * 0.44, 20 * s, "#FDE68A", { letterSpacing: 4.8 * s, fontWeight: 800, opacity: rightOp });
    }
    return;
  }

  if (frame < 219) {
    const lf = frame - 174;
    drawCoverImage(canvas, getImageAt(images, 1), 0, 0, w, h, { scale: lerp(1.08, 1.12, lf / 45) });
    const img2 = getImageAt(images, 2);
    const sc2 = lerp(1.0, 1.07, lf / 45);
    const bands = [
      { top: 0, bh: h * 0.335, delay: 0 },
      { top: h * 0.332, bh: h * 0.336, delay: 9 },
      { top: h * 0.665, bh: h * 0.335, delay: 18 },
    ];
    for (const b of bands) {
      const p = easeOutCubic(clamp((lf - b.delay) / 14, 0, 1));
      if (p > 0.005) {
        canvas.save();
        canvas.clipRect(Skia.XYWHRect(0, b.top, w * p, b.bh), ClipOp.Intersect, true);
        drawCoverImage(canvas, img2, 0, 0, w, h, { scale: sc2 });
        canvas.restore();
      }
    }
    return;
  }

  if (frame < 285) {
    const lf = frame - 219;
    drawCoverImage(canvas, getImageAt(images, 2), 0, 0, w, h, { scale: lerp(1.07, 1.11, lf / 66) });
    if (lf >= 2) {
      const app = easeOutBack(clamp((lf - 2) / 14, 0, 1), 1.2);
      const appearScale = lerp(0.25, 0.56, app);
      const rot = interpolateRange(lf, [8, 30, 38, 52], [45, 0, 22, 0], easeInOutCubic);
      const expandScale = lf >= 28 ? lerp(1, 3.4, easeInOutCubic(clamp((lf - 28) / 24, 0, 1))) : 1;
      const boxSize = 980 * s * appearScale * expandScale;
      const bx = (w - boxSize) / 2;
      const by = (h - boxSize) / 2;
      const rad = lf < 48 ? 20 * s : 0;

      canvas.save();
      canvas.translate(w / 2, h / 2);
      canvas.rotate(rot, 0, 0);
      canvas.translate(-w / 2, -h / 2);
      if (lf < 48) {
        fillBorderRect(canvas, bx, by, boxSize, boxSize, rad, "#050608", 3 * s, "rgba(255,250,235,0.65)");
      }
      canvas.save();
      if (rad > 0) {
        canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(bx, by, boxSize, boxSize), rad, rad), ClipOp.Intersect, true);
      } else {
        canvas.clipRect(Skia.XYWHRect(bx, by, boxSize, boxSize), ClipOp.Intersect, true);
      }
      drawCoverImage(canvas, getImageAt(images, 3), 0, 0, w, h, {
        rotateDeg: -rot,
        scale: lf >= 48 ? 1.04 : 1.45 * appearScale * expandScale,
      });
      canvas.restore();
      canvas.restore();
    }
    return;
  }

  if (frame < 360) {
    const lf = frame - 285;
    if (lf < 39) {
      drawSepiaHalftoneBackdrop(canvas, getImageAt(images, 3), w, h, 1.11);
      const img4 = getImageAt(images, 4);
      const quads = [
        { x: 0, y: 0, sF: 4 },
        { x: w / 2, y: 0, sF: 11 },
        { x: 0, y: h / 2, sF: 18 },
        { x: w / 2, y: h / 2, sF: 25 },
      ];
      for (const q of quads) {
        if (lf < q.sF) continue;
        const p = clamp((lf - q.sF) / 14, 0, 1);
        drawCoverImage(canvas, img4, q.x, q.y, w / 2, h / 2, {
          scale: lerp(0.78, 1.0, easeOutCubic(p)),
          opacity: Math.min(1, p * 2.2),
        });
      }
    } else {
      drawCoverImage(canvas, getImageAt(images, 4), 0, 0, w, h, { scale: lerp(1.0, 1.07, clamp((lf - 39) / 36, 0, 1)) });
    }
    return;
  }

  if (frame < 450) {
    const lf = frame - 360;
    const expandP = easeInOutCubic(clamp((lf - 48) / 22, 0, 1));
    if (expandP >= 0.99) {
      drawCoverImage(canvas, getImageAt(images, 5), 0, 0, w, h, { scale: lerp(1.0, 1.07, clamp((lf - 70) / 20, 0, 1)) });
      return;
    }
    drawSepiaHalftoneBackdrop(canvas, getImageAt(images, 4), w, h, 1.07);
    const img5 = getImageAt(images, 5);
    const circles = [
      { topRatio: 0.23, sF: 6 },
      { topRatio: 0.5, sF: 16 },
      { topRatio: 0.77, sF: 26 },
    ];
    for (const c of circles) {
      if (lf < c.sF) continue;
      const app = easeOutBack(clamp((lf - c.sF) / 16, 0, 1), 1.2);
      const r = lerp(168, 1400, expandP) * s * app;
      const cx = w / 2;
      const cy = lerp(c.topRatio, 0.5, expandP) * h;
      const path = Skia.Path.MakeFromSVGString(
        `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`,
      );
      if (path) {
        canvas.save();
        canvas.clipPath(path, ClipOp.Intersect, true);
        drawCoverImage(canvas, img5, 0, 0, w, h, { scale: 1.03 });
        canvas.restore();
        path.dispose();
      }
    }
    return;
  }

  // Phase 6: 6 rapid finale cuts f450..546 + warm light-burn
  const lf = frame - 450;
  const finIdx = Math.min(5, Math.floor(lf / 16));
  const finLocal = lf - finIdx * 16;
  const scales: [number, number][] = [[1.0, 1.07], [1.07, 1.01], [1.0, 1.08], [1.08, 1.01], [1.0, 1.08], [1.02, 1.1]];
  drawCoverImage(canvas, getImageAt(images, 6 + finIdx), 0, 0, w, h, {
    scale: lerp(scales[finIdx][0], scales[finIdx][1], finLocal / 16),
  });
  if (lf >= 80) {
    const burnOp = interpolateRange(lf, [80, 90, 96], [0, 0.95, 0.65]);
    drawRadialWash(
      canvas,
      w * 0.5,
      h * 0.45,
      Math.hypot(w, h) * 0.6,
      ["rgba(255,251,235,0.95)", "rgba(251,191,36,0.75)", "rgba(249,115,22,0)"],
      [0, 0.45, 1],
      burnOp,
      BlendMode.Screen,
    );
  }
}

// 12. spaces
export function drawSpaces(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, textValues } = ctx;
  const { width: w, height: h } = ctx.spec;
  const s = w / 1080;
  const sy = h / 1920;
  clearBg(canvas, w, h, "#141210");

  if (frame < 111) {
    const snapP = clamp((frame - 96) / 14, 0, 1);
    drawCoverImage(canvas, getImageAt(images, 0), 0, 0, w, h, {
      blur: lerp(16, 0, snapP) * s,
      scale: lerp(1.13, 1.03, snapP),
      matrix: buildColorFilterMatrix({ brightness: lerp(0.72, 1.0, snapP) }),
    });

    // Architectural SVG Line Art (arch + striped circle + datum line)
    const artOp = interpolateRange(frame, [4, 18, 94, 106], [0, 0.9, 0.9, 0]);
    if (artOp > 0.01) {
      const lp = Skia.Paint();
      lp.setAntiAlias(true);
      lp.setStyle(PaintStyle.Stroke);
      lp.setColor(safeSkColor("rgba(255,255,255,0.68)"));
      lp.setStrokeWidth(3 * s);
      lp.setAlphaf(artOp);
      const arch = Skia.Path.MakeFromSVGString(
        `M ${118 * s} ${880 * sy} L ${118 * s} ${420 * sy} A ${210 * s} ${210 * sy} 0 0 1 ${538 * s} ${420 * sy} L ${538 * s} ${640 * sy}`,
      );
      if (arch) { canvas.drawPath(arch, lp); arch.dispose(); }
      canvas.drawLine(88 * s, 1560 * sy, 660 * s, 1560 * sy, lp);

      // Bottom-right striped circle
      const cx = 855 * s;
      const cy = 1410 * sy;
      const cr = 112 * s;
      const circ = Skia.Path.MakeFromSVGString(
        `M ${cx - cr} ${cy} A ${cr} ${cr} 0 1 0 ${cx + cr} ${cy} A ${cr} ${cr} 0 1 0 ${cx - cr} ${cy} Z`,
      );
      if (circ) {
        canvas.save();
        canvas.clipPath(circ, ClipOp.Intersect, true);
        lp.setStrokeWidth(4 * s);
        lp.setColor(safeSkColor("rgba(255,255,255,0.72)"));
        lp.setAlphaf(artOp);
        for (let d = -cr * 2; d <= cr * 2; d += 18 * s) {
          canvas.drawLine(cx - cr + d, cy + cr, cx + cr + d, cy - cr, lp);
        }
        canvas.restore();
        circ.dispose();
      }
      lp.dispose();
    }

    // 2 White-Framed Polaroid Cards
    if (frame >= 8) {
      const enter = easeOutBack(clamp((frame - 8) / 14, 0, 1), 1.25);
      const exitX = frame >= 94 ? lerp(0, -540, clamp((frame - 94) / 12, 0, 1)) : 0;
      const x = (84 + lerp(-140, 0, enter) + exitX) * s;
      const y = h - (300 + 620) * sy;
      fillBorderRect(canvas, x, y, 470 * s, 620 * sy, 0, "#FFFFFF");
      drawCoverImage(canvas, getImageAt(images, 1), x + 16 * s, y + 16 * sy, 438 * s, 588 * sy);
    }
    if (frame >= 26) {
      const enter = easeOutBack(clamp((frame - 26) / 14, 0, 1), 1.25);
      const exitX = frame >= 94 ? lerp(0, 540, clamp((frame - 94) / 12, 0, 1)) : 0;
      const x = w - (84 + 480) * s + (lerp(140, 0, enter) + exitX) * s;
      const y = 250 * sy;
      fillBorderRect(canvas, x, y, 480 * s, 640 * sy, 0, "#FFFFFF");
      drawCoverImage(canvas, getImageAt(images, 2), x + 16 * s, y + 16 * sy, 448 * s, 608 * sy);
    }

    // Title Lockup f52..104
    const tOp = interpolateRange(frame, [52, 64, 92, 104], [0, 1, 1, 0]);
    if (tOp > 0.01) {
      const barTx = lerp(-80, 0, easeOutCubic(clamp((frame - 52) / 14, 0, 1))) * s;
      fillBorderRect(canvas, barTx, h * 0.44, w - 170 * s, 128 * sy, 0, "rgba(20,18,15,0.78)", 1.5 * s, "rgba(255,255,255,0.35)", tOp);
      drawTextParagraph(canvas, (textValues.heroWord1 ?? "INTERIOR").toUpperCase(), (w - 170 * s) / 2 + barTx, h * 0.458, w - 220 * s, 72 * s, "#FFFFFF", {
        fontWeight: 800,
        letterSpacing: 16 * s,
        opacity: tOp,
      });

      const vTy = lerp(70, 0, easeOutCubic(clamp((frame - 58) / 14, 0, 1))) * sy;
      const vWord = (textValues.heroWord2 ?? "DESIGN").toUpperCase();
      fillBorderRect(canvas, w - 134 * s, h * 0.36 + vTy, 86 * s, vWord.length * 46 * sy + 40 * sy, 0, "rgba(235,224,206,0.92)", 0, "#FFFFFF", tOp);
      for (let i = 0; i < vWord.length; i++) {
        drawTextParagraph(canvas, vWord[i], w - 91 * s, h * 0.375 + vTy + i * 44 * sy, 70 * s, 38 * s, "#1C1917", {
          fontWeight: 900,
          opacity: tOp,
        });
      }
    }
    return;
  }

  // Phase 2: 8-Slot Interior Tour
  const grade = buildColorFilterMatrix({ contrast: 1.05, saturate: 1.04 });
  if (frame >= 174 && frame < 188) {
    // 10-point jagged Paper-Rip Tear Wipe (Slot 1 -> Slot 2)
    drawCoverImage(canvas, getImageAt(images, 1), 0, 0, w, h, { matrix: grade, scale: 1.07 });
    const p = clamp((frame - 174) / 14, 0, 1);
    const leadPct = p * 124;
    const teeth = [0, -7, 4, -9, 3, -8, 5, -7, 4, -5];
    const ys = [0, 10, 20, 32, 44, 56, 68, 80, 90, 100];
    const paperPts = ys.map((yp, i) => `L ${((leadPct + teeth[i] + 3.5) / 100) * w} ${(yp / 100) * h}`);
    const paperPath = Skia.Path.MakeFromSVGString(`M 0 0 ${paperPts.join(" ")} L 0 ${h} Z`);
    if (paperPath) {
      const pp = Skia.Paint();
      pp.setColor(safeSkColor("#F6F1E9"));
      canvas.drawPath(paperPath, pp);
      pp.dispose();
      paperPath.dispose();
    }
    const imgPts = ys.map((yp, i) => `L ${((leadPct + teeth[i]) / 100) * w} ${(yp / 100) * h}`);
    const imgPath = Skia.Path.MakeFromSVGString(`M 0 0 ${imgPts.join(" ")} L 0 ${h} Z`);
    if (imgPath) {
      canvas.save();
      canvas.clipPath(imgPath, ClipOp.Intersect, true);
      drawCoverImage(canvas, getImageAt(images, 2), 0, 0, w, h, { matrix: grade, scale: lerp(1.02, 1.09, 0.2) });
      canvas.restore();
      imgPath.dispose();
    }
  } else {
    const cuts = [
      { start: 111, end: 132, slot: 0, s0: 1.03, s1: 1.06, px0: 0, px1: 0 },
      { start: 132, end: 174, slot: 1, s0: 1.0, s1: 1.07, px0: 0, px1: 0 },
      { start: 188, end: 234, slot: 2, s0: 1.02, s1: 1.09, px0: 0, px1: 0 },
      { start: 234, end: 288, slot: 3, s0: 1.07, s1: 1.01, px0: -1.2, px1: 1.2 },
      { start: 288, end: 339, slot: 4, s0: 1.0, s1: 1.07, px0: 1.4, px1: -1.4 },
      { start: 339, end: 396, slot: 5, s0: 1.01, s1: 1.08, px0: 0, px1: 0 },
      { start: 396, end: 453, slot: 6, s0: 1.07, s1: 1.0, px0: -1.0, px1: 1.0 },
      { start: 453, end: 516, slot: 7, s0: 1.0, s1: 1.06, px0: 0, px1: 0 },
    ];
    const active = cuts.find((c) => frame >= c.start && frame < c.end) ?? cuts[cuts.length - 1];
    const t = clamp((frame - active.start) / Math.max(1, active.end - active.start), 0, 1);
    drawCoverImage(canvas, getImageAt(images, active.slot), 0, 0, w, h, {
      matrix: grade,
      scale: lerp(active.s0, active.s1, t),
      translateX: (lerp(active.px0, active.px1, t) / 100) * w,
    });
  }

  // Light leak f280..298
  if (frame >= 280 && frame <= 298) {
    const op = interpolateRange(frame, [280, 288, 298], [0, 0.88, 0]);
    drawRadialWash(canvas, w * 0.7, h * 0.42, Math.hypot(w, h) * 0.55, ["rgba(255,248,220,0.95)", "rgba(251,191,36,0.65)", "rgba(251,191,36,0)"], [0, 0.45, 1], op, BlendMode.Screen);
  }

  // Persistent Architectural Frame & Badge
  const frameOp = interpolateRange(frame, [110, 120, 504, 515], [0, 1, 1, 0]);
  if (frameOp > 0.01) {
    const fp = Skia.Paint();
    fp.setStyle(PaintStyle.Stroke);
    fp.setStrokeWidth(2.5 * s);
    fp.setColor(safeSkColor("rgba(255,255,255,0.82)"));
    fp.setAlphaf(frameOp);
    canvas.drawRect(Skia.XYWHRect(38 * s, 38 * sy, w - 76 * s, h - 76 * sy), fp);
    fp.dispose();

    const badge = (textValues.badgeLabel ?? "OUR PROJECTS").trim();
    if (badge) {
      fillBorderRect(canvas, w - 390 * s, h - 122 * sy, 326 * s, 56 * sy, 0, "rgba(235,224,206,0.88)", 0, "#FFF", frameOp);
      drawTextParagraph(canvas, badge.toUpperCase(), w - 227 * s, h - 107 * sy, 300 * s, 22 * s, "#1C1917", {
        fontWeight: 800,
        letterSpacing: 4.5 * s,
        opacity: frameOp,
      });
    }
  }

  // Ending Contact CTA f465..514
  if (frame >= 465 && frame < 514) {
    const ctaOp = interpolateRange(frame, [465, 478, 502, 514], [0, 1, 1, 0]);
    const ctaTy = interpolateRange(frame, [465, 478], [22, 0]) * sy;
    const heading = (textValues.ctaHeading ?? "Contact Us").trim();
    const contact = (textValues.ctaContact ?? "+91 98765 43210").trim();
    if ((heading || contact) && ctaOp > 0.01) {
      fillBorderRect(canvas, w * 0.12, h * 0.41 + ctaTy, w * 0.76, h * 0.16, 4 * s, "rgba(20,18,15,0.76)", 1.5 * s, "rgba(235,224,206,0.6)", ctaOp);
      if (heading) drawTextParagraph(canvas, heading, w / 2, h * 0.44 + ctaTy, w * 0.7, 48 * s, "#EFE6D5", { serif: true, fontWeight: 700, opacity: ctaOp });
      if (contact) drawTextParagraph(canvas, contact, w / 2, h * 0.502 + ctaTy, w * 0.7, 34 * s, "#FFFFFF", { fontWeight: 700, opacity: ctaOp });
    }
  }

  if (frame >= 502) {
    drawScreenFlash(canvas, w, h, "#0c0a09", clamp((frame - 502) / 14, 0, 1));
  }
}

// 13. wander
export function drawWander(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, textValues } = ctx;
  const { width: w, height: h } = ctx.spec;
  const s = w / 1080;
  clearBg(canvas, w, h, "#040608");

  const grade = buildColorFilterMatrix({ contrast: 1.07, saturate: 1.14 });

  if (frame < 36) {
    const insetRatio = lerp(0.46, 0, easeOutCubic(clamp(frame / 26, 0, 1)));
    const topY = h * insetRatio;
    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, topY, w, h - 2 * topY), ClipOp.Intersect, true);
    drawCoverImage(canvas, getImageAt(images, 0), 0, 0, w, h, {
      scale: lerp(1.14, 1.02, frame / 36),
      matrix: buildColorFilterMatrix({ contrast: 1.06, saturate: 1.12 }),
    });
    canvas.restore();
    return;
  }

  if (frame < 72) {
    const lf = frame - 36;
    drawCoverImage(canvas, getImageAt(images, 0), 0, 0, w, h, { matrix: grade });
    const bands = [
      { delay: 0, slot: 1, top: 0, bh: h * 0.334, word: textValues.word1 ?? "HERE", border: true },
      { delay: 11, slot: 2, top: h * 0.333, bh: h * 0.334, word: textValues.word2 ?? "WE", border: true },
      { delay: 22, slot: 3, top: h * 0.666, bh: h * 0.334, word: textValues.word3 ?? "GO", border: false },
    ];
    for (const b of bands) {
      if (lf < b.delay) continue;
      const bf = lf - b.delay;
      const op = clamp(bf / 4, 0, 1);
      drawCoverImage(canvas, getImageAt(images, b.slot), 0, b.top, w, b.bh, {
        scale: lerp(1.12, 1.02, clamp(bf / 8, 0, 1)),
        opacity: op,
        matrix: buildColorFilterMatrix({ contrast: 1.08, saturate: 1.12, brightness: 0.88 }),
      });
      if (b.border) {
        const dp = Skia.Paint();
        dp.setColor(safeSkColor("rgba(255,255,255,0.85)"));
        dp.setStrokeWidth(3 * s);
        dp.setAlphaf(op);
        canvas.drawLine(0, b.top + b.bh, w, b.top + b.bh, dp);
        dp.dispose();
      }
      const wScale = lerp(0.88, 1.0, easeOutBack(clamp(bf / 8, 0, 1), 1.3));
      const word = b.word.toUpperCase();
      const fs = (word.length > 7 ? 88 : word.length > 5 ? 106 : 126) * s;
      canvas.save();
      canvas.translate(w / 2, b.top + b.bh / 2);
      canvas.scale(wScale, wScale);
      canvas.translate(-w / 2, -(b.top + b.bh / 2));
      drawTextParagraph(canvas, word, w / 2, b.top + b.bh / 2 - fs * 0.55, w * 0.9, fs, "#FFFFFF", {
        serif: true,
        fontWeight: 700,
        letterSpacing: fs * 0.14,
        opacity: op,
        shadowBlur: 18 * s,
      });
      canvas.restore();
    }
    return;
  }

  // Phase 3: 16 Travel Cuts f72..630
  const cuts = ctx.spec.cuts;
  const active = cuts.find((c) => frame >= c.startFrame && frame < c.endFrame) ?? cuts[cuts.length - 1];
  const lf = frame - active.startFrame;
  const dur = Math.max(1, active.endFrame - active.startFrame);
  let extraX = 0;
  let extraScale = 0;
  let extraBlur = 0;
  if (frame >= 480 && frame < 486) {
    const p = easeInCubic((frame - 480) / 6);
    extraX = -0.2 * w * p;
    extraScale = 0.1 * p;
    extraBlur = 12 * s * p;
  } else if (frame >= 486 && frame < 493) {
    const p = 1 - easeOutCubic((frame - 486) / 7);
    extraX = 0.2 * w * p;
    extraScale = 0.1 * p;
    extraBlur = 12 * s * p;
  }

  const sc = active.slotIndex % 2 === 0 ? lerp(1.0, 1.08, lf / dur) : lerp(1.07, 1.0, lf / dur);
  drawCoverImage(canvas, getImageAt(images, active.slotIndex), 0, 0, w, h, {
    matrix: grade,
    scale: sc + extraScale,
    translateX: extraX,
    blur: extraBlur,
  });

  if (frame >= 334 && frame <= 352) {
    const op = interpolateRange(frame, [334, 342, 352], [0, 0.92, 0]);
    drawRadialWash(canvas, w * 0.3, h * 0.35, Math.hypot(w, h) * 0.55, ["rgba(255,251,235,0.95)", "rgba(251,191,36,0.7)", "rgba(251,191,36,0)"], [0, 0.45, 1], op, BlendMode.Screen);
  }
  drawRadialWash(canvas, w / 2, h / 2, Math.hypot(w, h) * 0.55, ["rgba(0,0,0,0)", "rgba(4,10,18,0.42)"], [0.5, 1], 1);

  if (frame >= 614) {
    drawScreenFlash(canvas, w, h, "#040608", clamp((frame - 614) / 16, 0, 1));
  }
}

// 14. new-arrival-showcase
export function drawNewArrivalShowcase(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, textValues } = ctx;
  const { width: w, height: h } = ctx.spec;
  const s = w / 1080;
  clearBg(canvas, w, h, "#000000");

  const img0 = getImageAt(images, 0);
  if (frame < 136) {
    const isExit = frame >= 126;
    const exitP = isExit ? easeInCubic(clamp((frame - 126) / 10, 0, 1)) : 0;
    const exitOp = isExit ? interpolateRange(exitP, [0, 0.4, 1], [1, 0.9, 0]) : 1;

    const drawIntroBody = (offsetX: number, opacity: number, blurExtra: number, tint?: { r: number; b: number }) => {
      canvas.save();
      canvas.translate(offsetX, 0);
      drawCoverImage(canvas, img0, 0, 0, w, h, {
        blur: 26 * s + blurExtra,
        scale: 1.22 + exitP * 0.24,
        opacity,
        matrix: buildColorFilterMatrix({ brightness: 0.78 }),
      });

      const polaroids = [
        { sF: 9, eF: 27, cw: 0.58, ch: 0.46, tx0: 1.1, tx1: -0.14, ty0: 1.15, ty1: 0.02, r0: 10, r1: -7, border: 12 },
        { sF: 27, eF: 51, cw: 0.58, ch: 0.46, tx0: 1.15, tx1: 0.16, ty0: 1.1, ty1: -0.04, r0: -8, r1: 6, border: 12 },
        { sF: 60, eF: 105, cw: 0.62, ch: 0.5, tx0: -1.18, tx1: 0.0, ty0: -1.15, ty1: 0.0, r0: -12, r1: 3.5, border: 13 },
      ];
      for (const pl of polaroids) {
        if (frame < pl.sF) continue;
        const p = easeOutCubic(clamp((frame - pl.sF) / (pl.eF - pl.sF), 0, 1));
        const pw = pl.cw * w;
        const ph = pl.ch * h;
        const px = (w - pw) / 2 + lerp(pl.tx0, pl.tx1, p) * w;
        const py = (h - ph) / 2 + lerp(pl.ty0, pl.ty1, p) * h;
        const rot = lerp(pl.r0, pl.r1, p);
        canvas.save();
        canvas.translate(px + pw / 2, py + ph / 2);
        canvas.rotate(rot, 0, 0);
        canvas.translate(-(px + pw / 2), -(py + ph / 2));
        fillBorderRect(canvas, px - pl.border * s, py - pl.border * s, pw + 2 * pl.border * s, ph + 2 * pl.border * s, 6 * s, "#FFFFFF", 0, "#FFF", opacity);
        drawCoverImage(canvas, img0, px, py, pw, ph, { radius: 4 * s, opacity, blur: blurExtra });
        canvas.restore();
      }
      if (tint && opacity > 0.01) {
        drawScreenFlash(canvas, w, h, tint.r > 0 ? "#FF2A00" : "#00E5FF", opacity * 0.6, true);
      }
      canvas.restore();
    };

    if (exitOp > 0.01) {
      drawIntroBody(0, exitOp, exitP * 18 * s);
    }
    if (isExit && exitP > 0.01) {
      drawIntroBody(-exitP * 16 * s, exitP * 0.45, exitP * 14 * s, { r: 1, b: 0 });
      drawIntroBody(exitP * 16 * s, exitP * 0.45, exitP * 14 * s, { r: 0, b: 1 });
    }

    if (frame >= 30 && frame < 130) {
      const tFade = frame >= 125 ? clamp((130 - frame) / 5, 0, 1) : 1;
      const title = (textValues.introTitle ?? "NEW ARRIVAL").trim().toUpperCase();
      const sub = (textValues.introSubtitle ?? "Luxury Collection").trim();
      const tW = w * clamp((frame - 30) / 42, 0, 1);
      const sW = w * clamp((frame - 30) / 27, 0, 1);
      if (title) {
        const fs = (title.length > 16 ? 46 : title.length > 12 ? 58 : 76) * s;
        canvas.save();
        canvas.clipRect(Skia.XYWHRect(0, 0, tW, h), ClipOp.Intersect, true);
        drawTextParagraph(canvas, title, w / 2, h * 0.09, w * 0.9, fs, "#FFFFFF", { fontWeight: 900, letterSpacing: fs * 0.1, opacity: tFade, shadowBlur: 14 * s });
        canvas.restore();
      }
      if (sub) {
        const fs = (sub.length > 24 ? 30 : sub.length > 18 ? 36 : 44) * s;
        canvas.save();
        canvas.clipRect(Skia.XYWHRect(0, 0, sW, h), ClipOp.Intersect, true);
        drawTextParagraph(canvas, sub, w / 2, h * 0.155, w * 0.88, fs, "#FEF3C7", { serif: true, italic: true, opacity: tFade });
        canvas.restore();
      }
    }
    if (frame < 130) return;
  }

  // Phase 2: Full-screen Slideshow f130..403 (lf = frame - 130)
  const lf = frame - 130;
  if (lf < 76) {
    drawCoverImage(canvas, getImageAt(images, 1), 0, 0, w, h, {
      blur: interpolateRange(lf, [4, 12], [14, 0]) * s,
      scale: lerp(1.04, 1.0, lf / 76),
      opacity: lf >= 66 ? clamp((76 - lf) / 10, 0, 1) : 1,
    });
  }
  if (lf >= 66 && lf < 144) {
    const inOp = lf < 76 ? clamp((lf - 66) / 10, 0, 1) : lf >= 138 ? clamp((144 - lf) / 6, 0, 1) : 1;
    drawCoverImage(canvas, getImageAt(images, 2), 0, 0, w, h, {
      scale: lerp(1.0, 1.035, (lf - 66) / 78),
      opacity: inOp,
    });
  }
  if (lf >= 144 && lf < 217) {
    const op = lf < 150 ? clamp((lf - 144) / 6, 0, 1) : lf >= 204 ? clamp((217 - lf) / 13, 0, 1) : 1;
    drawCoverImage(canvas, getImageAt(images, 3), 0, 0, w, h, {
      scale: lerp(1.03, 1.0, (lf - 144) / 73),
      opacity: op,
    });
  }
  if (lf >= 204) {
    const inOp = lf < 217 ? clamp((lf - 204) / 13, 0, 1) : 1;
    const endBlur = lf >= 260 ? lerp(0, 18, clamp((lf - 260) / 13, 0, 1)) * s : 0;
    drawCoverImage(canvas, getImageAt(images, 4), 0, 0, w, h, {
      scale: lerp(1.0, 1.05, clamp((lf - 204) / 69, 0, 1)),
      blur: endBlur,
      opacity: inOp,
    });
    if (lf >= 260) {
      drawScreenFlash(canvas, w, h, "#000000", lerp(0, 0.72, clamp((lf - 260) / 13, 0, 1)));
    }
  }

  const cta = (textValues.ctaText ?? "SHOP NOW!").trim().toUpperCase();
  if (cta && lf >= 146 && lf <= 260) {
    const ctaOp = lf >= 238 ? clamp((260 - lf) / 22, 0, 1) : 1;
    const revealW = w * clamp((lf - 146) / 18, 0, 1);
    const fs = (cta.length > 22 ? 34 : cta.length > 14 ? 42 : 52) * s;
    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, 0, revealW, h), ClipOp.Intersect, true);
    drawTextParagraph(canvas, cta, w * 0.93, h * 0.14, w * 0.6, fs, "#FFFFFF", {
      align: "right",
      fontWeight: 900,
      letterSpacing: fs * 0.08,
      opacity: ctaOp,
      shadowBlur: 12 * s,
    });
    canvas.restore();
  }
}

// 15. believe-yourself
export function drawBelieveYourself(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { frame, images, spec } = ctx;
  const { width: w, height: h, fps } = spec;
  clearBg(canvas, w, h, "#000000");

  if (drawUnderdogGlitchText(canvas, frame, w, h, fps)) return;

  const teasers = [
    { start: 20, end: 39, slot: 0, light: "golden-sunlight" as const, int: 0.55 },
    { start: 99, end: 123, slot: 1, light: "film-burn" as const, int: 0.65 },
    { start: 144, end: 164, slot: 2, light: "golden-sunlight" as const, int: 0.55 },
    { start: 188, end: 209, slot: 3, light: "golden-sunlight" as const, int: 0.6 },
  ];
  const teaser = teasers.find((t) => frame >= t.start && frame < t.end);
  if (teaser) {
    const lf = frame - teaser.start;
    const dur = teaser.end - teaser.start;
    drawCoverImage(canvas, getImageAt(images, teaser.slot), 0, 0, w, h, {
      scale: lerp(1.0, 1.07, lf / dur),
      opacity: clamp(lf / 4, 0, 1),
      matrix: buildColorFilterMatrix({ contrast: 1.06, saturate: 1.08 }),
    });
    drawCutLightFx(canvas, w, h, teaser.light, lf, 10, teaser.int);
    drawContinuousWarmWash(canvas, w, h, "gold-14");
    return;
  }

  // Phase 2: Exact Remotion Beat Drop & Montage (f325..593)
  const drops = [
    { start: 325, end: 353, slot: 4, prev: 3, kind: "whip-pan" as const, light: "film-burn" as const, int: 0.9 },
    { start: 353, end: 368, slot: 5, prev: 4, kind: "beam" as const, light: "golden-sunlight" as const, int: 0.8 },
    { start: 368, end: 393, slot: 6, prev: 5, kind: "optical-dissolve" as const, light: "golden-sunlight" as const, int: 0.65 },
    { start: 393, end: 408, slot: 7, prev: 6, kind: "horizontal-blur-snap" as const, light: "golden-sunlight" as const, int: 0.65 },
    { start: 408, end: 434, slot: 8, prev: 7, kind: "optical-dissolve" as const, light: "film-burn" as const, int: 0.7 },
    { start: 434, end: 459, slot: 9, prev: 8, kind: "vertical-blur-snap" as const, light: "golden-sunlight" as const, int: 0.65 },
    { start: 459, end: 503, slot: 10, prev: 9, kind: "center-box" as const, light: "golden-sunlight" as const, int: 0.75 },
    { start: 503, end: 518, slot: 8, prev: 10, kind: "horizontal-blur-snap" as const, light: "golden-sunlight" as const, int: 0.7 },
    { start: 518, end: 593, slot: 11, prev: 8, kind: "optical-dissolve" as const, light: "golden-sunlight" as const, int: 0.8 },
  ];
  const drop = drops.find((d) => frame >= d.start && frame < d.end) ?? drops[drops.length - 1];
  const lf = frame - drop.start;
  const dur = drop.end - drop.start;
  const targetScale = lerp(1.07, 1.01, lf / dur);
  const fromImg = getImageAt(images, drop.prev);
  const toImg = getImageAt(images, drop.slot);

  if (drop.kind === "beam") {
    drawDiagonalBeamWipe(canvas, fromImg, toImg, w, h, lf, 10, lerp(1.06, 1.01, lf / 15));
  } else if (drop.kind === "center-box") {
    drawCenterBoxFlashReveal(canvas, fromImg, toImg, w, h, lf);
  } else {
    drawSceneTransitionFx(canvas, {
      fromImg,
      toImg,
      w,
      h,
      localFrame: lf,
      durationInFrames: 7,
      preset: drop.kind,
      targetScale,
    });
  }

  drawCutLightFx(canvas, w, h, drop.light, lf, 12, drop.int);
  drawContinuousWarmWash(canvas, w, h, "gold-14");

  if (frame >= 558) {
    drawScreenFlash(canvas, w, h, "#000000", clamp((frame - 558) / 31, 0, 1));
  }
}
