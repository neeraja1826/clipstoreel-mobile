import {
  BlendMode,
  ClipOp,
  FontSlant,
  PaintStyle,
  Skia,
  TileMode,
} from "@shopify/react-native-skia";
import {
  buildColorFilterMatrix,
  clamp,
  drawCoverImage,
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
import { drawLinearGradientBox } from "./v1TransitionFx";
import { getSkiaFontProvider, WEB_FONT_PRESETS } from "../skiaFonts";
import {
  drawBelieveYourself,
  drawCrave,
  drawNewArrivalShowcase,
  drawNewEra,
  drawSpaces,
  drawSpellbound,
  drawWander,
  type CustomV1DrawContext,
} from "./v1CustomRenderersMid";

export type { CustomV1DrawContext };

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

// 1. flash-drop
function drawFlashDrop(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images } = ctx;
  const w = spec.width;
  const h = spec.height;
  const scaleF = w / 1080;
  clearBg(canvas, w, h, "#000000");

  const strips = [
    { left: 0.064, width: 0.106, top: 0.28, height: 0.44, pop: 51, flash: false, flip: 76, slot: 13 },
    { left: 0.196, width: 0.158, top: 0.21, height: 0.58, pop: 28, flash: true, flip: 85, slot: 5 },
    { left: 0.382, width: 0.236, top: 0.165, height: 0.665, pop: 8, flash: false, flip: 64, slot: 2 },
    { left: 0.645, width: 0.158, top: 0.21, height: 0.58, pop: 16, flash: true, flip: 81, slot: 10 },
    { left: 0.826, width: 0.106, top: 0.28, height: 0.44, pop: 40, flash: true, flip: 70, slot: 12 },
  ];
  const hero = getImageAt(images, 0);
  const bwMatrix = buildColorFilterMatrix({ grayscale: 1, contrast: 1.18, brightness: 0.96 });
  const flipMatrix = buildColorFilterMatrix({ grayscale: 0.7, brightness: 1.15 });

  if (frame < 120) {
    if (frame < 104) {
      for (const s of strips) {
        if (frame < s.pop) continue;
        const sx = s.left * w;
        const sy = s.top * h;
        const sw = s.width * w;
        const sh = s.height * h;

        if (frame < s.flip + 2) {
          if (s.flash && frame < s.pop + 3) {
            fillBorderRect(canvas, sx, sy, sw, sh, 0, "#F7F5E6");
          } else {
            const isFlipping = frame >= s.flip;
            drawCoverImage(canvas, getImageAt(images, s.slot), sx, sy, sw, sh, {
              blur: isFlipping ? 8 * scaleF : 0,
              matrix: isFlipping ? flipMatrix : undefined,
              scaleY: isFlipping ? 1.22 : 1.0,
            });
          }
        } else {
          // Phase 2A: unified B&W hero masked to flipped strips f66..104
          const bwOp = frame >= 91 ? clamp(1 - (frame - 91) / 13, 0, 1) : 1;
          drawCoverImage(canvas, hero, sx, sy, sw, sh, {
            matrix: bwMatrix,
            opacity: bwOp,
          });
        }

        // Vertical motion-blur streak overlay [flip..flip+5]
        const flipLocal = frame - s.flip;
        if (flipLocal >= 0 && flipLocal <= 5) {
          const streakOp = interpolateRange(flipLocal, [0, 2, 5], [0.25, 0.75, 0]);
          const topY = Math.max(0, (s.top - 0.06) * h);
          const streakH = Math.min(h - topY, (s.height + 0.12) * h);
          drawLinearGradientBox(
            canvas,
            sx,
            topY,
            sw,
            streakH,
            { x: sx, y: topY },
            { x: sx, y: topY + streakH },
            [
              "rgba(255,255,255,0)",
              "rgba(255,255,255,0.45)",
              "rgba(220,220,220,0.65)",
              "rgba(255,255,255,0.45)",
              "rgba(255,255,255,0)",
            ],
            [0, 0.35, 0.5, 0.65, 1],
            streakOp,
          );
        }
      }
    }

    if (frame >= 89) {
      const p = clamp((frame - 89) / 12, 0, 1);
      const topInset = lerp(h, 0, easeOutCubic(p));
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(0, topInset, w, h - topInset), ClipOp.Intersect, true);
      drawCoverImage(canvas, hero, 0, 0, w, h, { scale: lerp(1.03, 1.0, clamp((frame - 89) / 31, 0, 1)) });
      canvas.restore();
    }
    return;
  }

  if (frame >= 187 && frame < 219) {
    const lf = frame - 187;
    const first = getImageAt(images, 6);
    const second = getImageAt(images, 7);
    const whipP = easeInOutCubic(clamp((lf - 11) / 7, 0, 1));
    const whipInt = interpolateRange(lf, [11, 14.5, 18], [0, 1, 0]);
    if (lf <= 18) {
      const sc6 = interpolateRange(lf, [0, 4, 12], [1.05, 1.02, 1.0]);
      drawCoverImage(canvas, first, 0, -whipP * h, w, h, {
        blur: whipInt * 12 * scaleF,
        scaleX: sc6,
        scaleY: sc6 * (1 + whipInt * 0.14),
      });
    }
    if (lf >= 11) {
      const sc7 = interpolateRange(lf, [17, 21, 32], [1.05, 1.02, 1.0]);
      drawCoverImage(canvas, second, 0, (1 - whipP) * h, w, h, {
        blur: whipInt * 12 * scaleF,
        scaleX: sc7,
        scaleY: sc7 * (1 + whipInt * 0.14),
      });
    }
    const flashOp = interpolateRange(lf, [12, 14, 15, 17], [0, 0.85, 0.7, 0]);
    drawScreenFlash(canvas, w, h, "#F7F5E6", flashOp, true);
    return;
  }

  if (frame >= 397) return;

  const cut = spec.cuts.find((c) => frame >= c.startFrame && frame < c.endFrame);
  if (cut) {
    const lf = frame - cut.startFrame;
    const dur = Math.max(1, cut.endFrame - cut.startFrame);
    const sc = interpolateRange(lf, [0, Math.min(3, dur), dur], [1.05, 1.02, 1.0]);
    drawCoverImage(canvas, getImageAt(images, cut.slotIndex), 0, 0, w, h, { scale: sc });
  }
}

// 2. beast
function drawBeast(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images, textValues } = ctx;
  const w = spec.width;
  const h = spec.height;
  const s = w / 1080;
  clearBg(canvas, w, h, "#000000");

  const bwMatrix = buildColorFilterMatrix({ grayscale: 1, contrast: 1.14, brightness: 0.96 });
  const colorMatrix = buildColorFilterMatrix({ saturate: 1.14, contrast: 1.05 });

  if (frame < 123) {
    const isColor = frame >= 66;
    const matrix = isColor ? colorMatrix : bwMatrix;
    const punch = isColor ? interpolateRange(frame, [66, 70, 123], [1.035, 1.015, 1.0]) : 1;

    if (frame >= 6) {
      const mx = w * interpolateRange(frame, [6, 18], [1, 0], easeOutCubic);
      drawCoverImage(canvas, getImageAt(images, 0), mx, h * 0.3333, w, h * 0.334, { matrix, scale: punch });
    }
    if (frame >= 30) {
      const by = h * 0.6666 + h * 0.334 * interpolateRange(frame, [30, 38], [1, 0], easeOutCubic);
      drawCoverImage(canvas, getImageAt(images, 1), 0, by, w, h * 0.334, { matrix, scale: punch });
    }
    if (frame >= 48) {
      const ty = -h * 0.334 * interpolateRange(frame, [48, 56], [1, 0], easeOutCubic);
      drawCoverImage(canvas, getImageAt(images, 2), 0, ty, w, h * 0.334, { matrix, scale: punch });
    }
  } else if (frame < 158) {
    drawCoverImage(canvas, getImageAt(images, 3), 0, 0, w, h, {
      matrix: buildColorFilterMatrix({ saturate: 1.12, contrast: 1.04 }),
      scale: interpolateRange(frame, [123, 127, 158], [1.05, 1.025, 1.0]),
    });
  } else {
    const clips = [
      { start: 158, snap: 178, end: 198, slot: 4 },
      { start: 198, snap: 217, end: 236, slot: 5 },
      { start: 236, snap: 255, end: 275, slot: 6 },
      { start: 275, snap: 295, end: 314, slot: 7 },
      { start: 314, snap: 333, end: 353, slot: 8 },
      { start: 353, snap: 372, end: 389, slot: 9 },
      { start: 389, snap: 407, end: 425, slot: 10 },
      { start: 425, snap: 444, end: 481, slot: 11 },
    ];
    const active = clips.find((c) => frame >= c.start && frame < c.end) ?? clips[clips.length - 1];
    const isSnap = frame >= active.snap;
    const sc = isSnap
      ? interpolateRange(frame, [active.snap, active.snap + 3, active.end], [1.06, 1.03, 1.0])
      : interpolateRange(frame, [active.start, active.snap], [1.0, 1.025]);
    drawCoverImage(canvas, getImageAt(images, active.slot), 0, 0, w, h, {
      matrix: isSnap ? colorMatrix : bwMatrix,
      scale: sc,
    });
  }

  // Exact Kinetic 3-Word Title f66..158 ("Life Is / Color")
  if (frame >= 66 && frame < 158) {
    const line1 = (textValues.titleLine1 ?? "Life").trim();
    const line2 = (textValues.titleLine2 ?? "Is").trim();
    const line3 = (textValues.titleLine3 ?? "Color").trim();

    if (line1 || (line2 && frame >= 84)) {
      const builder = Skia.ParagraphBuilder.Make(
        {
          textAlign: 2 as unknown as number, // Center
          textDirection: 1 as unknown as number, // LTR
        },
        getSkiaFontProvider(),
      );
      const p1 = Skia.Paint();
      p1.setAntiAlias(true);
      p1.setColor(safeSkColor("#FFFFFF"));
      const s1 = interpolateRange(frame, [66, 70], [0.82, 1.0]);
      if (line1) {
        builder.pushStyle(
          {
            fontFamilies: [...WEB_FONT_PRESETS.georgia],
            fontSize: Math.round(w * 0.145 * s1),
            fontStyle: { weight: 700, slant: FontSlant.Upright },
            letterSpacing: -0.02 * w * 0.145,
          },
          p1,
        );
        builder.addText(line2 && frame >= 84 ? `${line1} ` : line1);
        builder.pop();
      }
      const p2 = Skia.Paint();
      p2.setAntiAlias(true);
      p2.setColor(safeSkColor("#FACC15"));
      if (line2 && frame >= 84) {
        const s2 = interpolateRange(frame, [84, 88], [0.82, 1.0]);
        builder.pushStyle(
          {
            fontFamilies: [...WEB_FONT_PRESETS["great-vibes"]],
            fontSize: Math.round(w * 0.125 * s2),
            fontStyle: { weight: 400, slant: FontSlant.Italic },
          },
          p2,
        );
        builder.addText(line2);
        builder.pop();
      }
      const para = builder.build();
      para.layout(w * 0.86);
      para.paint(canvas, w * 0.07, h * 0.405);
      para.dispose();
      p1.dispose();
      p2.dispose();
    }

    if (line3 && frame >= 105) {
      const s3 = interpolateRange(frame, [105, 109], [0.82, 1.0]);
      canvas.save();
      canvas.translate(w / 2, h * 0.52);
      canvas.scale(s3, s3);
      canvas.translate(-w / 2, -(h * 0.52));
      drawTextParagraph(canvas, line3, w / 2, h * 0.49, w * 0.86, Math.round(w * 0.135), "#FFFFFF", {
        serif: true,
        fontPreset: "georgia",
        fontWeight: 400,
        letterSpacing: w * 0.0014,
        shadowBlur: 24 * s,
      });
      canvas.restore();
    }
  }

  if (frame >= 468) {
    drawScreenFlash(canvas, w, h, "#000000", clamp((frame - 468) / 13, 0, 1));
  }
}

// 3. product-spotlight-ad
function drawProductSpotlightAd(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images } = ctx;
  const w = spec.width;
  const h = spec.height;
  const s = w / 1080;
  clearBg(canvas, w, h, "#000000");

  const bwMatrix = buildColorFilterMatrix({ grayscale: 1, contrast: 1.15 });
  const img0 = getImageAt(images, 0);
  const img1 = getImageAt(images, 1);
  const img2 = getImageAt(images, 2);
  const img3 = getImageAt(images, 3);
  const img4 = getImageAt(images, 4);

  if (frame < 156) {
    if (frame < 4) return;
    if (frame < 29) {
      const p = easeOutCubic(clamp((frame - 4) / 25, 0, 1));
      const scale = interpolateRange(p, [0, 0.55, 1], [0.55, 1.05, 3.05]);
      const rot = lerp(-18, 0, p);
      const tx = lerp(0.18 * w, 0, p);
      const ty = lerp(0.14 * h, 0, p);
      canvas.save();
      canvas.translate(w / 2 + tx, h / 2 + ty);
      canvas.rotate(rot, 0, 0);
      canvas.scale(scale, scale);
      canvas.translate(-w / 2, -h / 2);
      const gap = 12 * s;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const idx = r * 3 + c;
          const isBw = idx !== 4 && idx % 2 === 1;
          drawCoverImage(canvas, img0, (c * w) / 3 + gap / 2, (r * h) / 3 + gap / 2, w / 3 - gap, h / 3 - gap, {
            matrix: isBw ? bwMatrix : undefined,
            radius: 6 * s,
          });
        }
      }
      canvas.restore();
      return;
    }
    if (frame < 84) {
      drawCoverImage(canvas, img0, 0, 0, w, h, { scale: lerp(1.0, 1.07, (frame - 29) / 55) });
      return;
    }
    if (frame < 90) {
      drawCoverImage(canvas, img0, 0, 0, w, h, { matrix: bwMatrix });
      const lineW = w * clamp((frame - 84) / 5, 0, 1);
      fillBorderRect(canvas, (w - lineW) / 2, h / 2 - 2 * s, lineW, 4 * s, 0, "#FFFFFF");
      return;
    }
    if (frame < 135) {
      clearBg(canvas, w, h, "#FFFFFF");
      const splitOpen = easeOutCubic(clamp((frame - 90) / 5, 0, 1));
      const expandP = easeInOutCubic(clamp((frame - 123) / 11, 0, 1));
      const bandH = h * 0.3 * splitOpen * (1 - expandP);
      const driftScale = lerp(1.06, 1.12, clamp((frame - 90) / 33, 0, 1));
      const motionBlur = interpolateRange(frame, [90, 92, 95], [0, 6, 0]) * s;

      drawCoverImage(canvas, img0, 0, 0, w, h, { scale: expandP > 0 ? lerp(driftScale, 1.02, expandP) : driftScale });
      if (bandH > 2) {
        drawCoverImage(canvas, img0, 0, 0, w, bandH, { matrix: bwMatrix, scale: driftScale, blur: motionBlur });
        drawCoverImage(canvas, img0, 0, h - bandH, w, bandH, { matrix: bwMatrix, scale: driftScale, blur: motionBlur });
        fillBorderRect(canvas, 0, bandH - 4 * s, w, 4 * s, 0, "#FFFFFF");
        fillBorderRect(canvas, 0, h - bandH, w, 4 * s, 0, "#FFFFFF");
      }
      return;
    }
    // f135..156: 3D Y-axis card flip over blurred Photo 1 bg + slide left out
    const flipP = easeInOutCubic(clamp((frame - 135) / 11, 0, 1));
    drawCoverImage(canvas, img0, 0, 0, w, h, {
      blur: 18 * s,
      scale: 1.18,
      opacity: clamp(flipP / 0.4, 0, 1),
      matrix: buildColorFilterMatrix({ brightness: 0.65 }),
    });
    const sc = lerp(1.0, 0.72, flipP);
    const rotZ = lerp(0, -3.5, flipP);
    const scaleX = Math.max(0.08, Math.abs(Math.cos(flipP * Math.PI)));
    const exitX = frame >= 150 ? lerp(0, -1.1 * w, easeInCubic((frame - 150) / 6)) : 0;
    const cw = w * sc * scaleX;
    const ch = h * sc;
    const border = interpolateRange(flipP, [0, 0.3, 1], [0, 10, 12]) * s;
    const rad = lerp(0, 18 * s, flipP);
    canvas.save();
    canvas.translate(w / 2 + exitX, h / 2);
    canvas.rotate(rotZ, 0, 0);
    canvas.translate(-w / 2 - exitX, -h / 2);
    fillBorderRect(canvas, (w - cw) / 2 + exitX - border, (h - ch) / 2 - border, cw + 2 * border, ch + 2 * border, rad, "#FFFFFF");
    drawCoverImage(canvas, img0, (w - cw) / 2 + exitX, (h - ch) / 2, cw, ch, { radius: rad });
    canvas.restore();
    return;
  }

  if (frame < 255) {
    const lf = frame - 156;
    const expandP = easeInOutCubic(clamp((lf - 15) / 7, 0, 1));
    if (expandP < 0.99) {
      drawCoverImage(canvas, img1, 0, 0, w, h, {
        blur: 18 * s,
        scale: 1.18,
        matrix: buildColorFilterMatrix({ brightness: 0.75 }),
      });
    }
    const slideX = lf < 7 ? lerp(1.05 * w, 0, easeOutCubic(lf / 7)) : 0;
    const holdScale = lerp(1.0, 1.06, clamp((lf - 22) / 77, 0, 1));
    const cardScale = lerp(0.74, 1.0, expandP) * holdScale;
    const cw = w * cardScale;
    const ch = h * cardScale;
    const rot = lerp(2.5, 0, expandP);
    const border = lerp(12 * s, 0, expandP);
    const rad = lerp(18 * s, 0, expandP);
    const fadeOut = lf >= 72 ? clamp((99 - lf) / 27, 0, 1) : 1;

    if (frame >= 228) {
      drawCoverImage(canvas, img2, 0, 0, w, h, {
        scale: lerp(1.04, 1.0, (frame - 228) / 27),
        opacity: clamp((frame - 228) / 27, 0, 1),
      });
    }

    canvas.save();
    canvas.translate(w / 2 + slideX, h / 2);
    canvas.rotate(rot, 0, 0);
    canvas.translate(-(w / 2 + slideX), -h / 2);
    if (border > 0.5) {
      fillBorderRect(canvas, (w - cw) / 2 + slideX - border, (h - ch) / 2 - border, cw + 2 * border, ch + 2 * border, rad, "#FFFFFF", 0, "#FFF", fadeOut);
    }
    drawCoverImage(canvas, img1, (w - cw) / 2 + slideX, (h - ch) / 2, cw, ch, { radius: rad, opacity: fadeOut });
    if (lf >= 21 && lf <= 35) {
      drawCoverImage(canvas, img1, 0, 0, w, h, {
        scale: lerp(1.26, 1.0, easeOutCubic((lf - 21) / 14)),
        opacity: interpolateRange(lf, [21, 25, 35], [0, 0.55, 0]) * fadeOut,
        blendMode: BlendMode.Screen,
      });
    }
    canvas.restore();
    return;
  }

  if (frame < 357) {
    const lf = frame - 228;
    if (lf < 39) {
      drawCoverImage(canvas, img2, 0, 0, w, h, { scale: lerp(1.04, 1.0, lf / 39) });
      return;
    }
    if (lf < 54) {
      const burst = interpolateRange(lf, [41, 48, 54], [0, 1, 0.3]);
      drawCoverImage(canvas, img2, 0, 0, w, h, {
        matrix: buildColorFilterMatrix({ grayscale: 1, contrast: 1.2 }),
        blur: burst * 8 * s,
        scale: 1 + burst * 0.14,
      });
      [1.18, 1.34, 1.52].forEach((es, i) => {
        drawCoverImage(canvas, img2, 0, 0, w, h, {
          scale: es,
          opacity: burst * (0.32 - i * 0.08),
          matrix: buildColorFilterMatrix({ grayscale: 0.7 }),
          blur: (6 + i * 4) * s,
        });
      });
      return;
    }
    if (lf < 72) {
      clearBg(canvas, w, h, "#0A0A0A");
      const sc = lerp(1.08, 1.0, (lf - 54) / 18);
      canvas.save();
      canvas.translate(w / 2, h / 2);
      canvas.rotate(-4, 0, 0);
      canvas.scale(sc, sc);
      canvas.translate(-w / 2, -h / 2);
      const cw = w * 0.76;
      const ch = h * 0.76;
      fillBorderRect(canvas, (w - cw) / 2 - 6 * s, (h - ch) / 2 - 6 * s, cw + 12 * s, ch + 12 * s, 12 * s, "#FFFFFF");
      drawCoverImage(canvas, img2, (w - cw) / 2, (h - ch) / 2, cw, ch, { matrix: buildColorFilterMatrix({ grayscale: 1, contrast: 1.2 }), radius: 10 * s });
      const p = clamp((lf - 54) / 12, 0, 1);
      const corners = [
        { x: -0.06 * w, y: -0.08 * h, rot: -10 },
        { x: w - 0.36 * w, y: -0.08 * h, rot: 10 },
        { x: -0.06 * w, y: h - 0.24 * h, rot: 8 },
        { x: w - 0.36 * w, y: h - 0.24 * h, rot: -8 },
      ];
      corners.forEach((c) => {
        const kw = w * 0.42 * (0.75 + 0.25 * p);
        const kh = h * 0.32 * (0.75 + 0.25 * p);
        canvas.save();
        canvas.translate(c.x + (w * 0.42) / 2, c.y + (h * 0.32) / 2);
        canvas.rotate(c.rot, 0, 0);
        canvas.translate(-(c.x + (w * 0.42) / 2), -(c.y + (h * 0.32) / 2));
        fillBorderRect(canvas, c.x - 5 * s, c.y - 5 * s, kw + 10 * s, kh + 10 * s, 10 * s, "#FFFFFF");
        drawCoverImage(canvas, img2, c.x, c.y, kw, kh, { radius: 8 * s });
        canvas.restore();
      });
      canvas.restore();
      return;
    }
    if (lf < 84) {
      drawCoverImage(canvas, img2, 0, 0, w, h, {
        scale: 1.15,
        blur: interpolateRange(lf, [72, 78, 84], [10, 14, 2]) * s,
        matrix: buildColorFilterMatrix({ brightness: 1.3 }),
      });
      drawScreenFlash(canvas, w, h, "#FFF4B8", interpolateRange(lf, [75, 79, 84], [0, 0.95, 0]), true);
      return;
    }
    if (lf < 120) {
      drawCoverImage(canvas, img2, 0, 0, w, h, {
        matrix: buildColorFilterMatrix({ brightness: 0.28, contrast: 1.1 }),
      });
      const bandTop = interpolateRange(lf, [84, 92, 106, 120], [-0.25, 0.52, 0.54, 0.34]) * h;
      const bandH = h * 0.28;
      const rot = interpolateRange(lf, [104, 120], [0, -24]);
      canvas.save();
      canvas.translate(w / 2, bandTop + bandH / 2);
      canvas.rotate(rot, 0, 0);
      canvas.clipRect(Skia.XYWHRect(-w, -bandH / 2, w * 2, bandH), ClipOp.Intersect, true);
      canvas.rotate(-rot, 0, 0);
      canvas.translate(-w / 2, -(bandTop + bandH / 2));
      drawCoverImage(canvas, img2, 0, 0, w, h, {
        matrix: buildColorFilterMatrix({ brightness: 1.18, saturate: 1.15 }),
      });
      canvas.restore();
      return;
    }
    drawCoverImage(canvas, img2, 0, 0, w, h, { matrix: buildColorFilterMatrix({ grayscale: 1, contrast: 1.18 }) });
    drawScreenFlash(canvas, w, h, "#FFF5C0", interpolateRange(lf, [120, 123, 126], [0.95, 0.85, 0]), true);
    return;
  }

  if (frame < 475) {
    const lf = frame - 357;
    if (lf < 24) {
      const wipePct = lerp(0, 145, clamp(lf / 24, 0, 1));
      drawCoverImage(canvas, img2, 0, 0, w, h, { matrix: bwMatrix });
      const bwPath = Skia.Path.MakeFromSVGString(
        `M 0 0 L ${(wipePct / 100) * w} 0 L ${((wipePct - 28) / 100) * w} ${h} L 0 ${h} Z`,
      );
      if (bwPath) {
        canvas.save();
        canvas.clipPath(bwPath, ClipOp.Intersect, true);
        drawCoverImage(canvas, img3, 0, 0, w, h, { matrix: bwMatrix });
        canvas.restore();
        bwPath.dispose();
      }
      const bandPath = Skia.Path.MakeFromSVGString(
        `M ${((wipePct - 22) / 100) * w} 0 L ${(wipePct / 100) * w} 0 L ${((wipePct - 28) / 100) * w} ${h} L ${((wipePct - 50) / 100) * w} ${h} Z`,
      );
      if (bandPath) {
        canvas.save();
        canvas.clipPath(bandPath, ClipOp.Intersect, true);
        drawCoverImage(canvas, img3, 0, 0, w, h, { flipX: true });
        canvas.restore();
        bandPath.dispose();
      }
      return;
    }
    if (lf < 33) {
      drawCoverImage(canvas, img3, 0, 0, w, h, { matrix: buildColorFilterMatrix({ grayscale: 1, contrast: 1.12 }) });
      return;
    }
    const angle = interpolateRange(lf, [33, 45, 78, 90, 118], [-40, 35, 130, 215, 225], easeInOutCubic);
    const colorBlur = interpolateRange(lf, [78, 86, 98, 104], [0, 5, 5, 0]) * s;
    drawCoverImage(canvas, img3, 0, 0, w, h, { matrix: bwMatrix });
    canvas.save();
    canvas.translate(w / 2, h / 2);
    canvas.rotate(angle, 0, 0);
    canvas.clipRect(Skia.XYWHRect(-w * 1.5, -h * 1.5, w * 3, h * 1.5), ClipOp.Intersect, true);
    canvas.rotate(-angle, 0, 0);
    canvas.translate(-w / 2, -h / 2);
    drawCoverImage(canvas, img3, 0, 0, w, h, { blur: colorBlur });
    canvas.restore();

    canvas.save();
    canvas.translate(w / 2, h / 2);
    canvas.rotate(angle, 0, 0);
    const lp = Skia.Paint();
    lp.setColor(safeSkColor("rgba(255,255,255,0.92)"));
    lp.setStrokeWidth(3 * s);
    canvas.drawLine(-w * 1.5, 0, w * 1.5, 0, lp);
    lp.dispose();
    canvas.restore();
    return;
  }

  if (frame < 606) {
    const lf = frame - 475;
    if (lf < 46) {
      drawCoverImage(canvas, img3, 0, 0, w, h, { matrix: bwMatrix, blur: 16 * s });
      const cards = [
        { sF: 0, dx: 0.24, dy: 0.22, rot: 12 },
        { sF: 6, dx: -0.24, dy: 0.2, rot: -11 },
        { sF: 12, dx: -0.22, dy: -0.22, rot: 9 },
        { sF: 18, dx: 0.22, dy: -0.2, rot: -10 },
      ];
      cards.forEach((c, idx) => {
        if (lf < c.sF) return;
        const pop = easeOutBack(clamp((lf - c.sF) / 10, 0, 1), 1.3);
        const cw = w * 0.58;
        const ch = h * 0.52;
        const x = (w - cw) / 2 + c.dx * w * pop;
        const y = (h - ch) / 2 + c.dy * h * pop;
        canvas.save();
        canvas.translate(x + cw / 2, y + ch / 2);
        canvas.rotate(c.rot, 0, 0);
        canvas.translate(-(x + cw / 2), -(y + ch / 2));
        fillBorderRect(canvas, x - 10 * s, y - 10 * s, cw + 20 * s, ch + 20 * s, 14 * s, "#FFFFFF");
        drawCoverImage(canvas, getImageAt(images, idx), x, y, cw, ch, { radius: 10 * s });
        canvas.restore();
      });
      if (lf >= 23) {
        const pop = easeOutBack(clamp((lf - 23) / 7, 0, 1), 1.4);
        const expand = lf >= 42 ? lerp(1, 1.48, (lf - 42) / 4) : 1;
        const cw = w * 0.68 * pop * expand;
        const ch = h * 0.66 * pop * expand;
        fillBorderRect(canvas, (w - cw) / 2 - 12 * s, (h - ch) / 2 - 12 * s, cw + 24 * s, ch + 24 * s, 16 * s, "#FFFFFF");
        drawCoverImage(canvas, img4, (w - cw) / 2, (h - ch) / 2, cw, ch, { radius: 12 * s });
      }
      return;
    }
    if (lf < 53) {
      drawCoverImage(canvas, img4, 0, 0, w, h);
      return;
    }
    // 3x3 deterministic hash tile glitch grid + #67E8F9 cyan flash
    const beatStep = Math.floor((lf - 53) / 5);
    const cyanPeak = lf >= 100 && lf <= 118 ? interpolateRange(lf, [100, 108, 118], [0, 1, 0]) : 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        const rawRand = Math.sin((idx + 1) * 12.9898 + beatStep * 78.233) * 43758.5453;
        const rand = rawRand - Math.floor(rawRand);
        const dx = (rand - 0.5) * 0.065 * w;
        const dy = (((idx * 7 + beatStep * 3) % 5) - 2) * 0.022 * h;
        const tx = (c * w) / 3;
        const ty = (r * h) / 3;
        const tw = w / 3 - 2 * s;
        const th = h / 3 - 2 * s;
        drawCoverImage(canvas, img4, tx, ty, tw, th, { translateX: dx, translateY: dy });
        if (cyanPeak > 0.01 && r < 2 && c < 2) {
          canvas.save();
          canvas.clipRect(Skia.XYWHRect(tx, ty, tw, th), ClipOp.Intersect, true);
          drawScreenFlash(canvas, w, h, "#67E8F9", cyanPeak * 0.42, true);
          canvas.restore();
        }
      }
    }
    if (lf >= 120) {
      drawScreenFlash(canvas, w, h, "#000000", clamp((lf - 120) / 11, 0, 1));
    }
    return;
  }

  // 606..666 Built-in Outro
  const oLf = frame - 606;
  drawTextParagraph(canvas, "YOUR BRAND", w / 2, h * 0.44, w * 0.85, 64 * s, "#FFFFFF", {
    serif: true,
    fontWeight: 700,
    letterSpacing: 64 * 0.14 * s,
    opacity: clamp(oLf / 16, 0, 1),
  });
  drawTextParagraph(canvas, "PRODUCT NAME", w / 2, h * 0.52 + lerp(30, 0, clamp((oLf - 10) / 12, 0, 1)) * s, w * 0.85, 24 * s, "rgba(255,255,255,0.78)", {
    fontWeight: 600,
    letterSpacing: 24 * 0.32 * s,
    opacity: clamp((oLf - 10) / 12, 0, 1),
  });
}

// 4. product-promo
function drawProductPromo(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images, textValues } = ctx;
  const w = spec.width;
  const h = spec.height;
  const s = w / 1080;
  clearBg(canvas, w, h, "#0D0D12");

  const bwMatrix = buildColorFilterMatrix({ grayscale: 1, contrast: 1.15 });
  const img0 = getImageAt(images, 0);
  const img1 = getImageAt(images, 1);
  const img2 = getImageAt(images, 2);
  const img3 = getImageAt(images, 3);
  const img4 = getImageAt(images, 4);

  if (frame < 130) {
    if (frame < 4 || frame >= 126) { clearBg(canvas, w, h, "#000000"); return; }
    const pad = 14 * s;
    const gap = 12 * s;
    const colW = (w - 2 * pad - gap) / 2;
    const l1 = lerp(-w * 0.6, 0, easeOutCubic(clamp((frame - 4) / 7, 0, 1)));
    const l2 = lerp(-w * 0.6, 0, easeOutCubic(clamp((frame - 12) / 7, 0, 1)));
    const r1 = lerp(w * 0.6, 0, easeOutCubic(clamp((frame - 18) / 7, 0, 1)));
    const r2 = lerp(w * 0.6, 0, easeOutCubic(clamp((frame - 26) / 7, 0, 1)));
    const r3 = lerp(w * 0.6, 0, easeOutCubic(clamp((frame - 33) / 7, 0, 1)));

    const lH1 = (h - 2 * pad - gap) * 0.54;
    const lH2 = (h - 2 * pad - gap) * 0.46;
    const rH = (h - 2 * pad - 2 * gap) / 3;

    drawCoverImage(canvas, img0, pad + l1, pad, colW, lH1, { radius: 10 * s });
    drawCoverImage(canvas, img1, pad + l2, pad + lH1 + gap, colW, lH2, { radius: 10 * s });
    drawCoverImage(canvas, img2, pad + colW + gap + r1, pad, colW, rH, { radius: 10 * s });
    drawCoverImage(canvas, img3, pad + colW + gap + r2, pad + rH + gap, colW, rH, { radius: 10 * s });
    drawCoverImage(canvas, img4, pad + colW + gap + r3, pad + 2 * (rH + gap), colW, rH, { radius: 10 * s });

    const vigOp = interpolateRange(frame, [39, 55], [0, 1]);
    if (vigOp > 0.01) {
      drawRadialWash(canvas, w / 2, h / 2, Math.hypot(w, h) * 0.5, ["rgba(0,0,0,0.68)", "rgba(0,0,0,0.18)", "rgba(0,0,0,0)"], [0, 0.65, 1], vigOp);
    }

    const introTitle = (textValues.introTitle ?? "PRODUCT PROMO").trim().toUpperCase();
    if (introTitle && frame >= 39 && frame <= 123) {
      const tOp = clamp((frame - 39) / 11, 0, 1);
      const tScale = lerp(0.92, 1.0, clamp((frame - 39) / 13, 0, 1));
      const fs = (introTitle.length > 24 ? 54 : introTitle.length > 14 ? 68 : 88) * s;
      const barW = 440 * s * clamp((frame - 66) / 12, 0, 1);

      if (frame >= 40 && frame <= 72) {
        const echoOp = interpolateRange(frame, [40, 50, 72], [0, 0.42, 0]);
        const echoSc = lerp(1.0, 1.52, (frame - 40) / 32);
        canvas.save();
        canvas.translate(w / 2, h / 2);
        canvas.scale(echoSc, echoSc);
        canvas.translate(-w / 2, -h / 2);
        drawTextParagraph(canvas, introTitle, w / 2, h * 0.46, w * 0.9, fs + 4 * s, "#FFFFFF", { fontWeight: 900, opacity: echoOp });
        canvas.restore();
      }
      if (barW > 1) {
        fillBorderRect(canvas, (w - barW) / 2, h * 0.43, barW, 4 * s, 2 * s, "#FFFFFF", 0, "#FFF", tOp);
        fillBorderRect(canvas, (w - barW) / 2, h * 0.56, barW, 4 * s, 2 * s, "#FFFFFF", 0, "#FFF", tOp);
      }
      canvas.save();
      canvas.translate(w / 2, h / 2);
      canvas.scale(tScale, tScale);
      canvas.translate(-w / 2, -h / 2);
      drawTextParagraph(canvas, introTitle, w / 2, h * 0.46, w * 0.9, fs, "#FFFFFF", { fontWeight: 900, letterSpacing: fs * 0.08, opacity: tOp, shadowBlur: 18 * s });
      canvas.restore();
    }
    return;
  }

  if (frame < 190) {
    const lf = frame - 130;
    const sc1 = lerp(0.42, 0.86, clamp(lf / 26, 0, 1));
    canvas.save();
    canvas.translate(w * 0.42, h * 0.43);
    canvas.rotate(-4, 0, 0);
    canvas.translate(-(w * 0.42), -(h * 0.43));
    const cw1 = w * sc1;
    const ch1 = h * sc1;
    drawCoverImage(canvas, img1, w * 0.42 - cw1 / 2, h * 0.43 - ch1 / 2, cw1, ch1, { matrix: bwMatrix, radius: 20 * s });
    if (lf >= 27) {
      const wipeP = clamp((lf - 27) / 8, 0, 1);
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(w * (1 - wipeP), 0, w * wipeP, h), ClipOp.Intersect, true);
      drawCoverImage(canvas, img1, w * 0.42 - cw1 / 2, h * 0.43 - ch1 / 2, cw1, ch1, { radius: 20 * s });
      canvas.restore();
    }
    canvas.restore();

    // Card 2
    const c2Scale = lf < 36 ? lerp(0.32, 0.62, clamp(lf / 26, 0, 1)) : lf < 44 ? lerp(0.62, 0.88, (lf - 36) / 8) : lerp(0.88, 1.0, clamp((lf - 44) / 9, 0, 1));
    const c2Tx = lf < 36 ? 0.18 * w : lf < 44 ? lerp(0.18 * w, 0, (lf - 36) / 8) : 0;
    const c2Ty = lf < 36 ? 0.22 * h : lf < 44 ? lerp(0.22 * h, 0, (lf - 36) / 8) : 0;
    const c2Rot = lf < 36 ? 6 : lf < 44 ? lerp(6, 0, (lf - 36) / 8) : 0;
    const c2Rad = lf < 44 ? 20 * s : lerp(20 * s, 0, clamp((lf - 44) / 9, 0, 1));
    const cw2 = w * c2Scale;
    const ch2 = h * c2Scale;
    const x2 = (w - cw2) / 2 + c2Tx;
    const y2 = (h - ch2) / 2 + c2Ty;
    drawCoverImage(canvas, img1, x2, y2, cw2, ch2, { matrix: bwMatrix, rotateDeg: c2Rot, radius: c2Rad });
    if (lf >= 44) {
      const wipe2 = clamp((lf - 44) / 9, 0, 1);
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(0, 0, w * wipe2, h), ClipOp.Intersect, true);
      drawCoverImage(canvas, img1, x2, y2, cw2, ch2, { rotateDeg: c2Rot, radius: c2Rad });
      canvas.restore();
    }
    return;
  }

  if (frame < 240) {
    const lf = frame - 190;
    const slotPos = interpolateRange(lf, [0, 6, 14, 21, 29, 36, 44, 49], [0, 0, 1, 1, 2, 2, 3, 3], easeInOutCubic);
    clearBg(canvas, w, h, "#050508");
    const slots = [
      { img: img1, full: true },
      { img: img1, full: false },
      { img: img2, full: false },
      { img: img3, full: true },
    ];
    slots.forEach((sl, idx) => {
      const y = (idx - slotPos) * h;
      if (y > h || y + h < 0) return;
      if (sl.full) {
        drawCoverImage(canvas, sl.img, 0, y, w, h);
      } else {
        drawCoverImage(canvas, sl.img, 0, y + h * 0.24, w, h * 0.52);
      }
    });
    const stripX = lerp(-120, 28, clamp(lf / 5, 0, 1)) * s;
    const stripTop = h * 0.22;
    const th = 126 * s;
    const tw = 92 * s;
    fillBorderRect(canvas, stripX - 10 * s, stripTop - 16 * s, tw + 20 * s, th * 4 + 3 * 14 * s + 32 * s, 20 * s, "rgba(10,10,16,0.72)", 1 * s, "rgba(255,255,255,0.14)");
    [img1, img1, img2, img3].forEach((ti, i) => {
      drawCoverImage(canvas, ti, stripX, stripTop + i * 140 * s, tw, th, { radius: 10 * s });
    });
    fillBorderRect(canvas, stripX - 4 * s, stripTop + slotPos * 140 * s - 4 * s, tw + 8 * s, th + 8 * s, 12 * s, "rgba(0,0,0,0)", 4 * s, "#FFFFFF");
    return;
  }

  if (frame < 307) {
    const lf = frame - 240;
    clearBg(canvas, w, h, "#0A1024");
    drawCoverImage(canvas, img1, 0, 0, w, h, { blur: 26 * s, scale: 1.2, matrix: buildColorFilterMatrix({ brightness: 0.45 }) });
    if (lf < 25) {
      const p1 = clamp(lf / 9, 0, 1);
      const ex = lf >= 9 ? easeInCubic((lf - 9) / 16) : 0;
      const sc1 = lerp(1.0, 0.78, p1);
      drawCoverImage(canvas, img1, (w * (1 - sc1)) / 2 - ex * 1.15 * w, (h * (1 - sc1)) / 2 - ex * 0.85 * h, w * sc1, h * sc1, {
        rotateDeg: lerp(0, -8, p1),
        radius: lerp(0, 28 * s, p1),
      });
    }
    if (lf >= 9) {
      const ent = clamp((lf - 9) / 16, 0, 1);
      const exp = lf >= 25 ? clamp((lf - 25) / 7, 0, 1) : 0;
      const sc2 = lerp(0.78, 1.0, exp) * lerp(1.0, 1.05, clamp((lf - 32) / 34, 0, 1));
      const tx = lerp(1.15 * w, 0, ent);
      const ty = lerp(0.85 * h, 0, ent);
      drawCoverImage(canvas, img2, (w * (1 - sc2)) / 2 + tx, (h * (1 - sc2)) / 2 + ty, w * sc2, h * sc2, {
        rotateDeg: lerp(9, 0, ent),
        radius: lerp(28 * s, 0, exp),
      });
    }
    return;
  }

  if (frame < 388) {
    const lf = frame - 307;
    if (lf < 18) {
      const lead = lerp(0, 155, easeInOutCubic(lf / 18));
      drawCoverImage(canvas, img2, 0, 0, w, h, { matrix: bwMatrix });
      const bwPath = Skia.Path.MakeFromSVGString(`M 0 0 L ${(lead / 100) * w} 0 L ${((lead - 24) / 100) * w} ${h} L 0 ${h} Z`);
      if (bwPath) {
        canvas.save();
        canvas.clipPath(bwPath, ClipOp.Intersect, true);
        drawCoverImage(canvas, img0, 0, 0, w, h, { matrix: bwMatrix });
        canvas.restore();
        bwPath.dispose();
      }
      const bandPath = Skia.Path.MakeFromSVGString(`M ${((lead - 24) / 100) * w} 0 L ${(lead / 100) * w} 0 L ${((lead - 24) / 100) * w} ${h} L ${((lead - 48) / 100) * w} ${h} Z`);
      if (bandPath) {
        canvas.save();
        canvas.clipPath(bandPath, ClipOp.Intersect, true);
        drawCoverImage(canvas, img0, 0, 0, w, h, { matrix: buildColorFilterMatrix({ saturate: 1.25, contrast: 1.08 }) });
        canvas.restore();
        bandPath.dispose();
      }
    } else if (lf < 31) {
      drawCoverImage(canvas, img0, 0, 0, w, h, { matrix: bwMatrix });
    } else {
      const popB = interpolateRange(lf, [31, 34], [1.28, 1.0]);
      drawCoverImage(canvas, img0, 0, 0, w, h, {
        scale: lerp(1.04, 1.0, (lf - 31) / 49),
        matrix: popB > 1 ? buildColorFilterMatrix({ brightness: popB }) : undefined,
      });
    }
    return;
  }

  if (frame < 487) {
    const lf = frame - 388;
    if (lf < 59) {
      clearBg(canvas, w, h, "#040407");
      const bgCards = [
        { x: 0.08, y: 0.14, rot: -14 }, { x: 0.56, y: 0.12, rot: 11 },
        { x: 0.06, y: 0.45, rot: 8 }, { x: 0.58, y: 0.48, rot: -12 },
        { x: 0.12, y: 0.72, rot: -7 }, { x: 0.54, y: 0.74, rot: 9 },
      ];
      bgCards.forEach((bc, idx) => {
        const dx = Math.sin(lf * 0.06 + idx) * 14 * s;
        drawCoverImage(canvas, getImageAt(images, idx), bc.x * w + dx, bc.y * h, w * 0.36, h * 0.24, {
          blur: 9 * s,
          rotateDeg: bc.rot,
          radius: 24 * s,
          opacity: 0.55,
        });
      });
      const riseP = easeOutCubic(clamp(lf / 34, 0, 1));
      const zoomP = lf >= 45 ? easeInCubic(clamp((lf - 45) / 14, 0, 1)) : 0;
      const sc = lf < 45 ? lerp(0.52, 0.64, riseP) : lerp(0.64, 1.05, zoomP);
      const rad = lf < 45 ? 26 * s : lerp(26 * s, 0, zoomP);
      const blur = lf >= 46 ? interpolateRange(lf, [46, 53, 59], [0, 10, 0]) * s : 0;
      const cw = w * sc;
      const ch = h * sc;
      drawCoverImage(canvas, img3, (w - cw) / 2, (h - ch) / 2 + lerp(0.95 * h, 0, riseP) * (1 - zoomP), cw, ch, {
        rotateDeg: lerp(22, 0, riseP) * (1 - zoomP),
        radius: rad,
        blur,
      });
    } else {
      drawCoverImage(canvas, img3, 0, 0, w, h, { scale: lerp(1.04, 1.0, (lf - 59) / 40) });
    }
    return;
  }

  // Phase 7: 487..664 Hinged 3D Book-Page Flip + CTA + Smartphones + Bokeh
  const lf = frame - 487;
  if (lf < 57) {
    drawCoverImage(canvas, img4, 0, 0, w, h, { matrix: buildColorFilterMatrix({ grayscale: 1, brightness: 0.42 }), blur: 20 * s });
    const sc = lf < 9 ? lerp(1.0, 0.56, lf / 9) : lf >= 47 ? lerp(0.56, 1.0, (lf - 47) / 10) : 0.56;
    const rad = lf < 9 ? lerp(0, 20 * s, lf / 9) : lf >= 47 ? lerp(20 * s, 0, (lf - 47) / 10) : 20 * s;
    const cw = w * sc;
    const ch = h * sc;
    drawCoverImage(canvas, img3, (w - cw) / 2, (h - ch) / 2, cw, ch, { radius: rad });

    if (lf >= 9 && lf < 47) {
      const unfold = lf < 17 ? clamp((lf - 9) / 8, 0, 1) : 1;
      const flip = lf >= 23 ? clamp((lf - 23) / 15, 0, 1) : 0;
      const showColor = flip >= 0.5;
      const pageW = (cw * 0.5) * Math.max(0.08, Math.abs(Math.cos(flip * Math.PI))) * unfold;
      drawCoverImage(canvas, img4, w / 2 - (showColor ? 0 : pageW), (h - ch) / 2, pageW, ch, {
        matrix: showColor ? undefined : bwMatrix,
        radius: 12 * s,
      });
    }
    return;
  }

  const sceneBlur = lf >= 136 ? lerp(0, 22, clamp((lf - 136) / 9, 0, 1)) * s : 0;
  drawCoverImage(canvas, img4, 0, 0, w, h, { blur: sceneBlur, scale: lerp(1.0, 1.07, (lf - 57) / 119) });

  const cta = (textValues.ctaText ?? "ORDER NOW").trim().toUpperCase();
  if (cta && lf <= 142) {
    const ctaOp = interpolateRange(lf, [57, 69, 134, 142], [0, 1, 1, 0]);
    const fs = (cta.length > 22 ? 56 : cta.length > 12 ? 72 : 96) * s;
    if (lf >= 60 && lf <= 110) {
      const ep = interpolateRange(lf, [60, 70, 95, 110], [0, 0.34, 0.2, 0]);
      const es = interpolateRange(lf, [60, 74, 88, 102], [1, 1.24, 1.06, 1.28]);
      canvas.save();
      canvas.translate(w / 2, h * 0.48);
      canvas.scale(es, es);
      canvas.translate(-w / 2, -(h * 0.48));
      drawTextParagraph(canvas, cta, w / 2, h * 0.44, w * 0.9, fs, "#FFFFFF", { fontWeight: 900, opacity: ep });
      canvas.restore();
    }
    drawTextParagraph(canvas, cta, w / 2, h * 0.44, w * 0.9, fs, "#FFFFFF", { fontWeight: 900, opacity: ctaOp, shadowBlur: 18 * s });
  }

  // 5 Smartphone Viewfinders popping up
  const phones = [
    { start: 100, x: -0.06, y: 0.24, rot: 14, pw: 300, ph: 520 },
    { start: 106, x: 0.32, y: 0.62, rot: -4, pw: 340, ph: 560 },
    { start: 110, x: 0.66, y: 0.1, rot: -16, pw: 310, ph: 530 },
    { start: 115, x: 0.02, y: 0.6, rot: 12, pw: 290, ph: 500 },
    { start: 119, x: 0.64, y: 0.58, rot: -12, pw: 300, ph: 520 },
  ];
  for (const ph of phones) {
    if (lf < ph.start) continue;
    const pop = easeOutBack(clamp((lf - ph.start) / 8, 0, 1), 1.3);
    const sc = 0.72 + 0.28 * pop;
    const pw = ph.pw * s * sc;
    const phH = ph.ph * s * sc;
    const px = ph.x * w;
    const py = ph.y * h + (1 - pop) * 140 * s;
    canvas.save();
    canvas.translate(px + pw / 2, py + phH / 2);
    canvas.rotate(ph.rot, 0, 0);
    canvas.translate(-(px + pw / 2), -(py + phH / 2));
    fillBorderRect(canvas, px, py, pw, phH, 34 * s, "#101015", 3 * s, "rgba(255,255,255,0.4)");
    drawCoverImage(canvas, img4, px + 10 * s, py + 24 * s, pw - 20 * s, phH - 48 * s, { radius: 22 * s, blur: sceneBlur * 0.5 });
    // Yellow focus square
    const fp = Skia.Paint();
    fp.setStyle(PaintStyle.Stroke);
    fp.setStrokeWidth(2 * s);
    fp.setColor(safeSkColor("rgba(255,215,0,0.85)"));
    canvas.drawRect(Skia.XYWHRect(px + pw * 0.35, py + phH * 0.4, pw * 0.3, pw * 0.3), fp);
    fp.dispose();
    canvas.restore();
  }

  if (lf >= 137 && lf <= 152) {
    drawScreenFlash(canvas, w, h, "#FFFFFF", interpolateRange(lf, [137, 146, 152], [0, 0.96, 0]), true);
  }
  if (lf >= 147) {
    drawSparkleOrBokehParticles(canvas, w, h, frame, "bokeh");
    const streakOp = interpolateRange(lf, [147, 153, 164], [0, 1, 0]);
    drawLinearGradientBox(canvas, 0, h * 0.49, w, 18 * s, { x: 0, y: 0 }, { x: w, y: 0 }, ["rgba(255,255,255,0)", "#FEF08A", "rgba(255,255,255,0)"], [0, 0.5, 1], streakOp * 0.85, BlendMode.Screen);
  }
  if (lf >= 158) {
    drawScreenFlash(canvas, w, h, "#000000", clamp((lf - 158) / 16, 0, 1));
  }
}

// 5. burn-the-ships
function drawBurnTheShips(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images, textValues } = ctx;
  const w = spec.width;
  const h = spec.height;
  const s = w / 1080;
  clearBg(canvas, w, h, "#000000");

  if (frame < 160) {
    const line = (textValues.introLine ?? "If You Are So Sure").trim();
    const words = line.split(/\s+/).filter(Boolean);
    const starts = words.length === 5 ? [0, 27, 45, 69, 90] : words.map((_, i) => Math.round((i * 105) / Math.max(1, words.length)));
    let currentIdx = -1;
    for (let i = 0; i < words.length; i++) {
      if (frame >= starts[i]) currentIdx = i;
    }
    if (currentIdx >= 0) {
      const ws = starts[currentIdx];
      const nextS = currentIdx < words.length - 1 ? starts[currentIdx + 1] : 160;
      const inOp = clamp((frame - ws) / 6, 0, 1);
      const outOp = currentIdx < words.length - 1
        ? clamp((nextS - frame) / 3, 0, 1)
        : clamp((160 - frame) / 16, 0, 1);
      drawTextParagraph(canvas, words[currentIdx], w / 2, h * 0.45, w * 0.85, 74 * s, "#FFFFFF", {
        serif: true,
        fontWeight: 400,
        letterSpacing: 74 * 0.03 * s,
        opacity: Math.min(inOp, outOp),
        shadowColor: "rgba(255,255,255,0.55)",
        shadowBlur: 26 * s,
      });
    }
    return;
  }

  if (frame < 402) {
    const lf = frame - 160;
    const opacity = lf < 21 ? lf / 21 : lf >= 224 ? clamp((242 - lf) / 18, 0, 1) : 1;
    drawCoverImage(canvas, getImageAt(images, 0), 0, 0, w, h, {
      scale: lerp(1.0, 1.07, lf / 242),
      opacity,
    });
    drawRadialWash(canvas, w / 2, h / 2, Math.hypot(w, h) * 0.65, ["rgba(0,0,0,0.18)", "rgba(0,0,0,0.68)"], [0.2, 1], opacity);

    const w1 = (textValues.word1 ?? "BURN").trim().toUpperCase();
    const w2 = (textValues.word2 ?? "THE").trim().toUpperCase();
    const w3 = (textValues.word3 ?? "SHIPS").trim().toUpperCase();
    const op1 = clamp(lf / 14, 0, 1) * opacity;
    const op2 = lf >= 74 ? clamp((lf - 74) / 14, 0, 1) * opacity : 0;
    const op3 = lf >= 164 ? clamp((lf - 164) / 14, 0, 1) * opacity : 0;

    if (w1 && op1 > 0.01) drawTextParagraph(canvas, w1, w * 0.24, h * 0.46, w * 0.3, 64 * s, "#FFFFFF", { serif: true, fontWeight: 500, letterSpacing: 9 * s, opacity: op1, shadowBlur: 20 * s });
    if (w2 && op2 > 0.01) drawTextParagraph(canvas, w2, w * 0.5, h * 0.46, w * 0.26, 64 * s, "#FFFFFF", { serif: true, fontWeight: 500, letterSpacing: 9 * s, opacity: op2, shadowBlur: 20 * s });
    if (w3 && op3 > 0.01) drawTextParagraph(canvas, w3, w * 0.76, h * 0.46, w * 0.3, 64 * s, "#FFFFFF", { serif: true, fontWeight: 500, letterSpacing: 9 * s, opacity: op3, shadowBlur: 20 * s });
    return;
  }

  if (frame < 441) return;
  if (frame < 627) {
    const lf = frame - 441;
    drawCoverImage(canvas, getImageAt(images, 1), 0, 0, w, h, { scale: lerp(1.0, 1.06, lf / 186) });
    drawRadialWash(canvas, w / 2, h / 2, Math.hypot(w, h) * 0.65, ["rgba(0,0,0,0)", "rgba(0,0,0,0.5)"], [0.45, 1], 1);
  }
}

// 7. christmas-magic
function drawChristmasMagic(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images, textValues } = ctx;
  const w = spec.width;
  const h = spec.height;
  const s = w / 1080;
  clearBg(canvas, w, h, "#000000");

  const cuts = [
    { start: 66, end: 135, slot: 5, s0: 1.0, s1: 1.07, px: 0 },
    { start: 135, end: 177, slot: 6, s0: 1.02, s1: 1.08, px: 1.5 },
    { start: 177, end: 198, slot: 7, s0: 1.0, s1: 1.06, px: 0 },
    { start: 198, end: 237, slot: 8, s0: 1.05, s1: 1.0, px: 0 },
    { start: 237, end: 278, slot: 9, s0: 1.0, s1: 1.07, px: 0 },
    { start: 278, end: 309, slot: 10, s0: 1.02, s1: 1.08, px: -1.5 },
    { start: 309, end: 348, slot: 11, s0: 1.0, s1: 1.07, px: 0 },
    { start: 348, end: 383, slot: 12, s0: 1.04, s1: 1.1, px: 0 },
    { start: 383, end: 428, slot: 13, s0: 1.08, s1: 1.0, px: 0 },
    { start: 428, end: 468, slot: 14, s0: 1.0, s1: 1.07, px: 0 },
    { start: 468, end: 505, slot: 15, s0: 1.0, s1: 1.06, px: 0 },
  ];

  const activeCut = cuts.find((c) => frame >= c.start && frame < c.end);
  if (activeCut) {
    const t = clamp((frame - activeCut.start) / Math.max(1, activeCut.end - activeCut.start), 0, 1);
    const fadeOut = activeCut.slot === 15 && frame >= 491 ? clamp((505 - frame) / 14, 0, 1) : 1;
    drawCoverImage(canvas, getImageAt(images, activeCut.slot), 0, 0, w, h, {
      scale: lerp(activeCut.s0, activeCut.s1, t),
      translateX: (lerp(-activeCut.px, activeCut.px, t) / 100) * w,
      opacity: fadeOut,
    });
  }

  if (frame < 130) {
    const tiles = [
      { slot: 0, appear: 0, exit: 68, x: 0, y: 0, cw: 0.5, ch: 0.5 },
      { slot: 1, appear: 14, exit: 110, x: 0.5, y: 0, cw: 0.5, ch: 0.34 },
      { slot: 2, appear: 30, exit: 81, x: 0.5, y: 0.34, cw: 0.5, ch: 0.33 },
      { slot: 3, appear: 42, exit: 122, x: 0, y: 0.5, cw: 0.5, ch: 0.5 },
      { slot: 4, appear: 56, exit: 98, x: 0.5, y: 0.67, cw: 0.5, ch: 0.33 },
    ];
    for (const t of tiles) {
      if (frame >= t.appear && frame < t.exit + 4) {
        const op = Math.min(clamp((frame - t.appear) / 4, 0, 1), clamp((t.exit + 4 - frame) / 4, 0, 1));
        const sc = lerp(1.06, 1.0, easeOutCubic(clamp((frame - t.appear) / 6, 0, 1)));
        drawCoverImage(canvas, getImageAt(images, t.slot), t.x * w, t.y * h, t.cw * w, t.ch * h, { opacity: op, scale: sc });
      }
    }
  }

  drawRadialWash(canvas, w / 2, h / 2, Math.hypot(w, h) * 0.55, ["rgba(0,0,0,0)", "rgba(0,0,0,0.48)"], [0.45, 1], 1);

  if (frame < 524) {
    drawSparkleOrBokehParticles(canvas, w, h, frame, "bokeh");
  }
  if (frame < 44 || frame >= 486) {
    drawSparkleOrBokehParticles(canvas, w, h, frame, "sparkle");
  }
  if (frame >= 376 && frame <= 394) {
    const fl = interpolateRange(frame, [376, 383, 394], [0, 0.92, 0]);
    drawScreenFlash(canvas, w, h, "#FDE68A", fl, true);
  }

  if (frame < 504) {
    const topLine = (textValues.topLine ?? "THE MAGIC OF").trim().toUpperCase();
    const mainTitle = (textValues.mainTitle ?? "CHRISTMAS").trim().toUpperCase();
    const fadeOut = frame >= 488 ? clamp((502 - frame) / 14, 0, 1) : 1;
    const topOp = clamp(frame / 14, 0, 0.95) * fadeOut;

    if (topLine && topOp > 0.01) {
      drawTextParagraph(canvas, topLine, w / 2, h * 0.405, w * 0.85, 30 * s, "#FFF4D2", {
        serif: true,
        letterSpacing: 30 * 0.24 * s,
        fontWeight: 700,
        opacity: topOp,
      });
    }
    if (mainTitle && fadeOut > 0.01) {
      const revW = w * easeOutCubic(clamp((frame - 4) / 30, 0, 1));
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(0, 0, revW, h), ClipOp.Intersect, true);
      drawTextParagraph(canvas, mainTitle, w / 2, h * 0.445, w * 0.92, 82 * s, "#FDE68A", {
        serif: true,
        fontWeight: 700,
        letterSpacing: 82 * 0.06 * s,
        opacity: fadeOut,
        shadowBlur: 20 * s,
      });
      canvas.restore();
      if (frame >= 4 && frame <= 42) {
        const sweepOp = interpolateRange(frame, [4, 14, 32, 42], [0, 0.95, 0.85, 0]);
        const sx = lerp(0.1 * w, 0.9 * w, clamp((frame - 4) / 32, 0, 1));
        drawRadialWash(canvas, sx, h * 0.48, 120 * s, ["rgba(255,253,240,0.95)", "rgba(253,230,138,0.5)", "rgba(217,119,6,0)"], [0, 0.45, 1], sweepOp, BlendMode.Screen);
      }
    }

    // Holly Emblem (3 green leaves + 3 red berries)
    const hollyOp = clamp((frame - 16) / 12, 0, 1) * fadeOut;
    if (hollyOp > 0.01) {
      canvas.save();
      canvas.translate(w / 2, h * 0.56);
      canvas.scale(s * 0.95, s * 0.95);
      const hp = Skia.Paint();
      hp.setAntiAlias(true);
      const leaves = [
        { deg: -35, col: "#1e8a5c" },
        { deg: 35, col: "#26a36e" },
        { deg: 0, col: "#16704a" },
      ];
      leaves.forEach((lf) => {
        canvas.save();
        canvas.rotate(lf.deg, 0, 0);
        hp.setColor(safeSkColor(lf.col));
        hp.setAlphaf(hollyOp);
        const leaf = Skia.Path.MakeFromSVGString("M 0 0 Q -22 -18 -14 -44 Q 0 -32 14 -44 Q 22 -18 0 0 Z");
        if (leaf) { canvas.drawPath(leaf, hp); leaf.dispose(); }
        canvas.restore();
      });
      const berries: [number, number, string][] = [[-12, 4, "#e11d48"], [12, 4, "#dc2626"], [0, -8, "#be123c"]];
      berries.forEach(([bx, by, col]) => {
        hp.setColor(safeSkColor(col));
        hp.setAlphaf(hollyOp);
        canvas.drawCircle(bx, by, 10, hp);
        hp.setColor(safeSkColor("#fda4af"));
        hp.setAlphaf(hollyOp * 0.8);
        canvas.drawCircle(bx - 3, by - 3, 3, hp);
      });
      hp.dispose();
      canvas.restore();
    }
  }
}

// 8. zen-five
function drawZenFive(canvas: SkiaCanvas, ctx: CustomV1DrawContext) {
  const { spec, frame, images, textValues } = ctx;
  const w = spec.width;
  const h = spec.height;
  const s = w / 1080;
  clearBg(canvas, w, h, "#141710");

  const slides = [
    { start: 0, end: 149, slot: 0, s0: 1.0, s1: 1.06, px0: 0, px1: 0 },
    { start: 135, end: 299, slot: 1, s0: 1.06, s1: 1.0, px0: -1.2, px1: 1.2 },
    { start: 285, end: 434, slot: 2, s0: 1.0, s1: 1.06, px0: 0, px1: 0 },
    { start: 420, end: 569, slot: 3, s0: 1.05, s1: 1.0, px0: 1.2, px1: -1.2 },
    { start: 555, end: 704, slot: 4, s0: 1.0, s1: 1.06, px0: 0, px1: 0 },
    { start: 690, end: 855, slot: 5, s0: 1.06, s1: 1.0, px0: 0, px1: 0 },
  ];
  for (const sl of slides) {
    if (frame >= sl.start && frame < sl.end) {
      const lf = frame - sl.start;
      const dur = sl.end - sl.start;
      const inOp = sl.start > 0 ? clamp(lf / 14, 0, 1) : 1;
      drawCoverImage(canvas, getImageAt(images, sl.slot), 0, 0, w, h, {
        opacity: inOp,
        scale: lerp(sl.s0, sl.s1, lf / dur),
        translateX: (lerp(sl.px0, sl.px1, lf / dur) / 100) * w,
      });
    }
  }
  drawRadialWash(canvas, w / 2, h / 2, Math.hypot(w, h) * 0.56, ["rgba(20,24,14,0.12)", "rgba(16,20,11,0.46)"], [0.3, 1], 1);

  if (frame < 135) {
    const inOp = clamp(frame / 16, 0, 1);
    const outP = frame >= 121 ? easeInCubic(clamp((frame - 121) / 14, 0, 1)) : 0;
    const tx = -140 * outP * s;
    const op = inOp * (1 - outP);
    const sc = lerp(0.95, 1.0, easeOutCubic(clamp(frame / 18, 0, 1)));
    const cw = 820 * s * sc;
    const ch = 540 * s * sc;
    const cx = (w - cw) / 2 + tx;
    const cy = (h - ch) / 2;

    fillBorderRect(canvas, cx, cy, cw, ch, 28 * s, "rgba(75,84,52,0.78)", 1.5 * s, "rgba(239,230,213,0.32)", op);
    drawTextParagraph(canvas, "5", w / 2 + tx, cy + 50 * s, cw * 0.8, 340 * s, "rgba(239,230,213,0.14)", { serif: true, fontWeight: 900, opacity: op });
    drawTextParagraph(canvas, textValues.coverPrefix ?? "Benefits of", w / 2 + tx, cy + 125 * s, cw * 0.86, 48 * s, "#EFE6D5", { serif: true, italic: true, opacity: op });
    drawTextParagraph(canvas, textValues.coverTitle ?? "Meditation & Mindfulness", w / 2 + tx, cy + 200 * s, cw * 0.86, 68 * s, "#FFFFFF", { serif: true, fontWeight: 700, opacity: op });

    // Hand-drawn SVG arrow drawing L->R
    const arrowP = clamp((frame - 22) / 32, 0, 1);
    const headOp = clamp((frame - 44) / 12, 0, 1) * op;
    if (arrowP > 0.01) {
      const ap = Skia.Paint();
      ap.setAntiAlias(true);
      ap.setStyle(PaintStyle.Stroke);
      ap.setStrokeWidth(4 * s);
      ap.setColor(safeSkColor("#EFE6D5"));
      ap.setAlphaf(op);
      const ax0 = w / 2 - 105 * s + tx;
      const ay0 = cy + 430 * s;
      canvas.drawLine(ax0, ay0, ax0 + 205 * s * arrowP, ay0, ap);
      if (headOp > 0.01) {
        ap.setAlphaf(headOp);
        const hx = ax0 + 205 * s;
        canvas.drawLine(hx - 22 * s, ay0 - 16 * s, hx, ay0, ap);
        canvas.drawLine(hx - 22 * s, ay0 + 16 * s, hx, ay0, ap);
      }
      ap.dispose();
    }
  } else {
    const cards = [
      { start: 135, end: 285, num: "1", key: "point1", def: "Lowers cortisol levels, helps reduce stress and anxiety." },
      { start: 285, end: 420, num: "2", key: "point2", def: "Enhances concentration, helps you stay present and boosts productivity." },
      { start: 420, end: 555, num: "3", key: "point3", def: "Encourages self-awareness and positive thinking, promoting emotional stability and resilience." },
      { start: 555, end: 690, num: "4", key: "point4", def: "Calms the mind, making it easier to fall asleep and enjoy restorative rest." },
      { start: 690, end: 855, num: "5", key: "point5", def: "Reduces inflammation and enhances the immune system's ability to fight off illness." },
    ];
    const c = cards.find((x) => frame >= x.start && frame < x.end);
    if (c) {
      const lf = frame - c.start;
      const dur = c.end - c.start;
      const inTx = lerp(160, 0, easeOutCubic(clamp(lf / 18, 0, 1))) * s;
      const outTx = c.num !== "5" && lf >= dur - 14 ? lerp(0, -160, clamp((lf - (dur - 14)) / 14, 0, 1)) * s : 0;
      const inOp = clamp(lf / 14, 0, 1);
      const outOp = c.num !== "5" && lf >= dur - 14 ? clamp((dur - lf) / 14, 0, 1) : 1;
      const op = inOp * outOp;
      const tx = inTx + outTx;

      // Top warm-cream semicircle arch (#EFE6D5) holding number
      const archR = 74 * s;
      const archCx = w / 2 + tx;
      const archBottomY = h * 0.4;
      const archPath = Skia.Path.MakeFromSVGString(
        `M ${archCx - archR} ${archBottomY} A ${archR} ${archR} 0 0 1 ${archCx + archR} ${archBottomY} Z`,
      );
      if (archPath) {
        const ap = Skia.Paint();
        ap.setAntiAlias(true);
        ap.setColor(safeSkColor("#EFE6D5"));
        ap.setAlphaf(op);
        canvas.drawPath(archPath, ap);
        ap.dispose();
        archPath.dispose();
      }
      drawTextParagraph(canvas, c.num, archCx, archBottomY - 62 * s, 100 * s, 50 * s, "#4B5434", { serif: true, fontWeight: 800, opacity: op });

      const cw = 880 * s;
      const ch = 410 * s;
      fillBorderRect(canvas, (w - cw) / 2 + tx, archBottomY, cw, ch, 26 * s, "rgba(75,84,52,0.80)", 1.5 * s, "rgba(239,230,213,0.30)", op);
      drawTextParagraph(canvas, textValues[c.key] ?? c.def, w / 2 + tx, archBottomY + 75 * s, cw * 0.86, 42 * s, "#FFFFFF", {
        serif: true,
        fontWeight: 500,
        opacity: op,
        heightMultiplier: 1.44,
      });
    }
  }

  if (frame >= 839) {
    drawScreenFlash(canvas, w, h, "#141710", clamp((frame - 839) / 16, 0, 1));
  }
}

export const CUSTOM_V1_RENDERERS_A: Record<
  string,
  (canvas: SkiaCanvas, ctx: CustomV1DrawContext) => void
> = {
  "flash-drop": drawFlashDrop,
  beast: drawBeast,
  "product-spotlight-ad": drawProductSpotlightAd,
  "product-promo": drawProductPromo,
  "burn-the-ships": drawBurnTheShips,
  "christmas-magic": drawChristmasMagic,
  "zen-five": drawZenFive,
  spellbound: drawSpellbound,
  crave: drawCrave,
  "new-era": drawNewEra,
  spaces: drawSpaces,
  wander: drawWander,
  "new-arrival-showcase": drawNewArrivalShowcase,
  "believe-yourself": drawBelieveYourself,
};
