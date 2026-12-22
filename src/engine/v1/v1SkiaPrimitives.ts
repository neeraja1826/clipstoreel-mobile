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
import { getSpringProgress } from "../v1TextOverlay";
import { V1_EFFECT_STYLE, getCameraFlashOpacity, getFilmBurnOpacity, getGoldenSunlightOpacity } from "../v1Effects";
import {
  getSkiaFontProvider,
  parseCssFontFamilies,
  WEB_FONT_PRESETS,
  type WebFontPreset,
} from "../skiaFonts";

export type SkiaCanvas = ReturnType<
  NonNullable<ReturnType<typeof Skia.Surface.MakeOffscreen>>["getCanvas"]
>;

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function interpolateRange(
  frame: number,
  input: number[],
  output: number[],
  easeFn?: (t: number) => number,
): number {
  if (input.length === 0 || output.length === 0) return 0;
  if (frame <= input[0]) return output[0];
  const last = input.length - 1;
  if (frame >= input[last]) return output[last];
  for (let i = 0; i < last; i++) {
    if (frame >= input[i] && frame <= input[i + 1]) {
      const span = Math.max(0.000001, input[i + 1] - input[i]);
      const rawT = clamp((frame - input[i]) / span, 0, 1);
      const t = easeFn ? easeFn(rawT) : rawT;
      return output[i] + (output[i + 1] - output[i]) * t;
    }
  }
  return output[last];
}

export const easeInQuad = (t: number) => t * t;
export const easeOutQuad = (t: number) => 1 - (1 - t) * (1 - t);
export const easeInCubic = (t: number) => t * t * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeInOutQuad = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export const easeOutExp = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeOutBack = (t: number, s = 1.70158) => {
  const c3 = s + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
};

export function remotionSpring(
  frame: number,
  fps = 30,
  config: { damping?: number; stiffness?: number; mass?: number } = {},
): number {
  return getSpringProgress(frame, fps, {
    damping: config.damping ?? 14,
    stiffness: config.stiffness ?? 120,
    mass: config.mass ?? 1,
  });
}

export function safeSkColor(value: string, fallback = "#000000") {
  try {
    return Skia.Color(value);
  } catch {
    return Skia.Color(fallback);
  }
}

export function getImageAt(
  images: (SkImage | null)[],
  index: number,
): SkImage | null {
  if (!images.length) return null;
  const normalized = ((index % images.length) + images.length) % images.length;
  return images[normalized] ?? images.find(Boolean) ?? null;
}

/**
 * Builds a 4x5 RGBA ColorMatrix combining grayscale/saturate, contrast, brightness, and optional sepia.
 */
export function buildColorFilterMatrix(opts: {
  grayscale?: number; // 0..1
  saturate?: number; // default 1
  contrast?: number; // default 1
  brightness?: number; // default 1
  sepia?: number; // 0..1
}): number[] {
  const {
    grayscale = 0,
    saturate = 1,
    contrast = 1,
    brightness = 1,
    sepia = 0,
  } = opts;

  const sat = saturate * (1 - clamp(grayscale, 0, 1));
  const lr = 0.2126;
  const lg = 0.7152;
  const lb = 0.0722;
  const invSat = 1 - sat;

  let rR = lr * invSat + sat;
  let rG = lg * invSat;
  let rB = lb * invSat;
  let gR = lr * invSat;
  let gG = lg * invSat + sat;
  let gB = lb * invSat;
  let bR = lr * invSat;
  let bG = lg * invSat;
  let bB = lb * invSat + sat;

  if (sepia > 0) {
    const s = clamp(sepia, 0, 1);
    const invS = 1 - s;
    const srR = 0.393, srG = 0.769, srB = 0.189;
    const sgR = 0.349, sgG = 0.686, sgB = 0.168;
    const sbR = 0.272, sbG = 0.534, sbB = 0.131;
    const nrR = (invS + s * srR) * rR + (s * srG) * gR + (s * srB) * bR;
    const nrG = (invS + s * srR) * rG + (s * srG) * gG + (s * srB) * bG;
    const nrB = (invS + s * srR) * rB + (s * srG) * gB + (s * srB) * bB;
    const ngR = (s * sgR) * rR + (invS + s * sgG) * gR + (s * sgB) * bR;
    const ngG = (s * sgR) * rG + (invS + s * sgG) * gG + (s * sgB) * bG;
    const ngB = (s * sgR) * rB + (invS + s * sgG) * gB + (s * sgB) * bB;
    const nbR = (s * sbR) * rR + (s * sbG) * gR + (invS + s * sbB) * bR;
    const nbG = (s * sbR) * rG + (s * sbG) * gG + (invS + s * sbB) * bG;
    const nbB = (s * sbR) * rB + (s * sbG) * gB + (invS + s * sbB) * bB;
    rR = nrR; rG = nrG; rB = nrB;
    gR = ngR; gG = ngG; gB = ngB;
    bR = nbR; bG = nbG; bB = nbB;
  }

  const c = contrast * brightness;
  const bias = 0.5 * (1 - contrast) * brightness;

  return [
    rR * c, rG * c, rB * c, 0, bias,
    gR * c, gG * c, gB * c, 0, bias,
    bR * c, bG * c, bB * c, 0, bias,
    0, 0, 0, 1, 0,
  ];
}

export function drawCoverImage(
  canvas: SkiaCanvas,
  image: SkImage | null,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    opacity?: number;
    blur?: number;
    blurX?: number;
    blurY?: number;
    matrix?: number[];
    scale?: number;
    scaleX?: number;
    scaleY?: number;
    rotateDeg?: number;
    skewXDeg?: number;
    translateX?: number;
    translateY?: number;
    originYRatio?: number;
    radius?: number;
    radii?: [number, number, number, number]; // TL, TR, BR, BL
    blendMode?: BlendMode;
    flipX?: boolean;
    flipY?: boolean;
    pixelateDownscale?: number; // e.g. 0.04 for 144p look
  } = {},
) {
  if (!image || w <= 0 || h <= 0) return;
  const imgW = image.width();
  const imgH = image.height();
  if (imgW <= 0 || imgH <= 0) return;

  const opacity = opts.opacity ?? 1;
  if (opacity <= 0.005) return;

  canvas.save();
  try {
    if (opts.radii) {
      const [tl, tr, br, bl] = opts.radii;
      const rrectPath = Skia.Path.MakeFromSVGString(
        `M ${x + tl} ${y} L ${x + w - tr} ${y} Q ${x + w} ${y} ${x + w} ${y + tr} L ${x + w} ${y + h - br} Q ${x + w} ${y + h} ${x + w - br} ${y + h} L ${x + bl} ${y + h} Q ${x} ${y + h} ${x} ${y + h - bl} L ${x} ${y + tl} Q ${x} ${y} ${x + tl} ${y} Z`,
      );
      if (rrectPath) {
        canvas.clipPath(rrectPath, ClipOp.Intersect, true);
        rrectPath.dispose();
      } else {
        canvas.clipRect(Skia.XYWHRect(x, y, w, h), ClipOp.Intersect, true);
      }
    } else if (opts.radius && opts.radius > 0) {
      canvas.clipRRect(
        Skia.RRectXY(Skia.XYWHRect(x, y, w, h), opts.radius, opts.radius),
        ClipOp.Intersect,
        true,
      );
    } else {
      canvas.clipRect(Skia.XYWHRect(x, y, w, h), ClipOp.Intersect, true);
    }

    const cx = x + w / 2;
    const cy = y + h * (opts.originYRatio ?? 0.5);

    if (opts.translateX || opts.translateY) {
      canvas.translate(opts.translateX ?? 0, opts.translateY ?? 0);
    }
    const sx = (opts.scaleX ?? opts.scale ?? 1) * (opts.flipX ? -1 : 1);
    const sy = (opts.scaleY ?? opts.scale ?? 1) * (opts.flipY ? -1 : 1);
    if (
      sx !== 1 ||
      sy !== 1 ||
      (opts.rotateDeg && opts.rotateDeg !== 0) ||
      (opts.skewXDeg && opts.skewXDeg !== 0)
    ) {
      canvas.translate(cx, cy);
      if (opts.rotateDeg) {
        canvas.rotate(opts.rotateDeg, 0, 0);
      }
      if (opts.skewXDeg) {
        canvas.skew(Math.tan((opts.skewXDeg * Math.PI) / 180), 0);
      }
      if (sx !== 1 || sy !== 1) {
        canvas.scale(sx, sy);
      }
      canvas.translate(-cx, -cy);
    }

    const scaleCover = Math.max(w / imgW, h / imgH);
    const drawW = imgW * scaleCover;
    const drawH = imgH * scaleCover;
    const drawX = x + (w - drawW) / 2;
    const drawY = y + (h - drawH) / 2;

    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setAlphaf(clamp(opacity, 0, 1));
    if (opts.blendMode !== undefined) {
      paint.setBlendMode(opts.blendMode);
    }
    let cf: ReturnType<typeof Skia.ColorFilter.MakeMatrix> | null = null;
    let mf: ReturnType<typeof Skia.ImageFilter.MakeBlur> | null = null;
    try {
      if (opts.matrix && opts.matrix.length === 20) {
        cf = Skia.ColorFilter.MakeMatrix(opts.matrix);
        paint.setColorFilter(cf);
      }
      const bx = opts.blurX ?? opts.blur ?? 0;
      const by = opts.blurY ?? opts.blur ?? 0;
      if (bx > 0.2 || by > 0.2) {
        mf = Skia.ImageFilter.MakeBlur(bx, by, TileMode.Decal, null);
        paint.setImageFilter(mf);
      }

      if (opts.pixelateDownscale && opts.pixelateDownscale > 0 && opts.pixelateDownscale < 0.8) {
        const pw = Math.max(12, Math.round(w * opts.pixelateDownscale));
        const ph = Math.max(12, Math.round(h * opts.pixelateDownscale));
        const smallSurface = Skia.Surface.MakeOffscreen(pw, ph);
        if (smallSurface) {
          const sc = smallSurface.getCanvas();
          const sw = w / imgW;
          const sh = h / imgH;
          const sCov = Math.max(sw, sh) * opts.pixelateDownscale;
          const sW = imgW * sCov;
          const sH = imgH * sCov;
          const sp = Skia.Paint();
          sc.drawImageRect(
            image,
            Skia.XYWHRect(0, 0, imgW, imgH),
            Skia.XYWHRect((pw - sW) / 2, (ph - sH) / 2, sW, sH),
            sp,
          );
          sp.dispose();
          smallSurface.flush();
          const pixImg = smallSurface.makeImageSnapshot();
          canvas.drawImageRect(
            pixImg,
            Skia.XYWHRect(0, 0, pw, ph),
            Skia.XYWHRect(x, y, w, h),
            paint,
          );
          pixImg.dispose();
          smallSurface.dispose();
          return;
        }
      }

      canvas.drawImageRect(
        image,
        Skia.XYWHRect(0, 0, imgW, imgH),
        Skia.XYWHRect(drawX, drawY, drawW, drawH),
        paint,
      );
    } finally {
      paint.dispose();
      mf?.dispose?.();
      cf?.dispose?.();
    }
  } finally {
    canvas.restore();
  }
}

export function drawScreenFlash(
  canvas: SkiaCanvas,
  w: number,
  h: number,
  color: string,
  opacity: number,
  blendScreen = false,
) {
  if (!(opacity > 0.004)) return;
  const paint = Skia.Paint();
  paint.setColor(safeSkColor(color, "#FFFFFF"));
  paint.setAlphaf(clamp(opacity, 0, 1));
  if (blendScreen) {
    paint.setBlendMode(BlendMode.Screen);
  }
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paint);
  paint.dispose();
}

export function drawRadialWash(
  canvas: SkiaCanvas,
  cx: number,
  cy: number,
  radius: number,
  colors: string[],
  positions: number[],
  opacity = 1,
  blendMode?: BlendMode,
) {
  if (!(radius > 0) || !(opacity > 0.004)) return;
  const shader = Skia.Shader.MakeRadialGradient(
    { x: cx, y: cy },
    radius,
    colors.map((c) => safeSkColor(c)),
    positions,
    TileMode.Clamp,
  );
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(shader);
  paint.setAlphaf(clamp(opacity, 0, 1));
  if (blendMode !== undefined) {
    paint.setBlendMode(blendMode);
  }
  canvas.drawCircle(cx, cy, radius, paint);
  paint.dispose();
  shader.dispose();
}

export function drawGoldenHourWash(canvas: SkiaCanvas, w: number, h: number) {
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

export function drawCutLightFx(
  canvas: SkiaCanvas,
  w: number,
  h: number,
  preset: "none" | "golden-sunlight" | "film-burn" | "camera-flash",
  localFrame: number,
  durationFrames: number,
  intensity = 0.85,
) {
  if (preset === "none" || localFrame < 0 || localFrame > durationFrames) return;
  const progress = clamp(localFrame / Math.max(4, durationFrames), 0, 1);

  if (preset === "camera-flash") {
    const op = getCameraFlashOpacity(localFrame, durationFrames, intensity);
    drawScreenFlash(canvas, w, h, "#FFFFFF", op, true);
    return;
  }

  if (preset === "golden-sunlight") {
    const op = getGoldenSunlightOpacity(localFrame, durationFrames, intensity);
    if (op > 0.005) {
      drawRadialWash(
        canvas,
        w * 0.5,
        h * V1_EFFECT_STYLE.goldenSunlight.centerYRatio,
        Math.hypot(w * 0.5, h * (1 - V1_EFFECT_STYLE.goldenSunlight.centerYRatio)) *
          (1 + V1_EFFECT_STYLE.goldenSunlight.radiusScaleGrowth * progress),
        [...V1_EFFECT_STYLE.goldenSunlight.colors],
        [...V1_EFFECT_STYLE.goldenSunlight.positions],
        op,
        BlendMode.Screen,
      );
    }
    return;
  }

  if (preset === "film-burn") {
    const op = getFilmBurnOpacity(localFrame, durationFrames, intensity);
    if (op > 0.005) {
      const tx =
        (V1_EFFECT_STYLE.filmBurn.translateStartRatio +
          V1_EFFECT_STYLE.filmBurn.translateTravelRatio * progress) *
        w;
      drawRadialWash(
        canvas,
        w * V1_EFFECT_STYLE.filmBurn.centerXRatio + tx,
        h * V1_EFFECT_STYLE.filmBurn.centerYRatio,
        Math.hypot(w * 0.75, h * 0.65) * V1_EFFECT_STYLE.filmBurn.scale,
        [...V1_EFFECT_STYLE.filmBurn.colors],
        [...V1_EFFECT_STYLE.filmBurn.positions],
        op,
        BlendMode.Screen,
      );
    }
  }
}

export function drawTextParagraph(
  canvas: SkiaCanvas,
  text: string,
  centerX: number,
  topY: number,
  maxWidth: number,
  fontSize: number,
  color: string,
  opts: {
    opacity?: number;
    serif?: boolean;
    italic?: boolean;
    fontWeight?: number;
    fontFamily?: string | readonly string[];
    fontPreset?: WebFontPreset;
    letterSpacing?: number;
    align?: "left" | "center" | "right";
    shadowColor?: string;
    shadowBlur?: number;
    shadowDy?: number;
    maxLines?: number;
    heightMultiplier?: number;
    blur?: number;
  } = {},
): number {
  const clean = text.trim();
  if (!clean) return 0;
  const opacity = opts.opacity ?? 1;
  if (opacity <= 0.005) return 0;

  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(safeSkColor(color, "#FFFFFF"));
  paint.setAlphaf(clamp(opacity, 0, 1));
  let shadow: ReturnType<typeof Skia.ImageFilter.MakeDropShadow> | null = null;
  if (opts.shadowColor || opts.shadowBlur) {
    shadow = Skia.ImageFilter.MakeDropShadow(
      0,
      opts.shadowDy ?? 4,
      opts.shadowBlur ?? 10,
      opts.shadowBlur ?? 10,
      safeSkColor(opts.shadowColor ?? "rgba(0,0,0,0.8)"),
      null,
    );
    paint.setImageFilter(shadow);
  }

  const align =
    opts.align === "left"
      ? TextAlign.Left
      : opts.align === "right"
        ? TextAlign.Right
        : TextAlign.Center;

  const fontFamilies = opts.fontPreset
    ? [...WEB_FONT_PRESETS[opts.fontPreset]]
    : Array.isArray(opts.fontFamily)
      ? [...opts.fontFamily]
      : typeof opts.fontFamily === "string"
        ? parseCssFontFamilies(opts.fontFamily)
        : opts.serif
          ? [...WEB_FONT_PRESETS["playfair-italic"]]
          : [...WEB_FONT_PRESETS.inter];

  const builder = Skia.ParagraphBuilder.Make(
    {
      textAlign: align,
      textDirection: TextDirection.LTR,
      maxLines: opts.maxLines,
    },
    getSkiaFontProvider(),
  );
  builder.pushStyle(
    {
      fontFamilies,
      fontSize,
      fontStyle: {
        weight: opts.fontWeight ?? 700,
        slant: opts.italic ? FontSlant.Italic : FontSlant.Upright,
      },
      letterSpacing: opts.letterSpacing,
      heightMultiplier: opts.heightMultiplier ?? 1.15,
    },
    paint,
  );
  builder.addText(clean);
  const paragraph = builder.build();
  paragraph.layout(Math.max(40, maxWidth));
  const x =
    align === TextAlign.Left
      ? centerX
      : align === TextAlign.Right
        ? centerX - maxWidth
        : centerX - maxWidth / 2;
  if (opts.blur && opts.blur > 0.3) {
    const blurPaint = Skia.Paint();
    const blurMf = Skia.ImageFilter.MakeBlur(opts.blur, opts.blur, TileMode.Decal, null);
    blurPaint.setImageFilter(blurMf);
    canvas.saveLayer(blurPaint);
    paragraph.paint(canvas, x, topY);
    canvas.restore();
    blurPaint.dispose();
    blurMf.dispose?.();
  } else {
    paragraph.paint(canvas, x, topY);
  }
  const h = paragraph.getHeight();
  paragraph.dispose();
  paint.dispose();
  shadow?.dispose?.();
  return h;
}

export function drawInkShockwave(
  canvas: SkiaCanvas,
  w: number,
  h: number,
  progress: number,
) {
  if (progress <= 0 || progress >= 1) return;
  const flashOp = interpolateRange(
    progress,
    [0, 0.08, 0.28],
    [0, 0.92, 0],
  );
  if (flashOp > 0.005) {
    drawScreenFlash(canvas, w, h, "#FFFFFF", flashOp, false);
  }
  const rippleOp = interpolateRange(
    progress,
    [0.05, 0.2, 0.65, 1],
    [0, 0.72, 0.36, 0],
  );
  if (rippleOp > 0.005) {
    const r = Math.hypot(w, h) * interpolateRange(progress, [0.05, 1], [0.1, 0.75]);
    drawRadialWash(
      canvas,
      w / 2,
      h / 2,
      r,
      ["rgba(255,255,255,0)", "rgba(255,255,255,0.65)", "rgba(255,255,255,0)"],
      [0.45, 0.8, 1],
      rippleOp,
      BlendMode.Screen,
    );
  }
}

export function drawDiagonalBeamWipe(
  canvas: SkiaCanvas,
  fromImg: SkImage | null,
  toImg: SkImage | null,
  w: number,
  h: number,
  localFrame: number,
  duration = 10,
  scale = 1.04,
) {
  drawCoverImage(canvas, fromImg, 0, 0, w, h, { scale: 1.02 });
  const p = clamp(localFrame / Math.max(2, duration), 0, 1);
  if (p >= 1) {
    drawCoverImage(canvas, toImg, 0, 0, w, h, { scale });
    return;
  }

  const prog = lerp(0, 155, easeInOutCubic(p));
  const x1 = (prog / 100) * w;
  const x2 = ((prog - 55) / 100) * w;
  const path = Skia.Path.MakeFromSVGString(
    `M 0 0 L ${x1} 0 L ${x2} ${h} L 0 ${h} Z`,
  );
  if (path) {
    canvas.save();
    canvas.clipPath(path, ClipOp.Intersect, true);
    drawCoverImage(canvas, toImg, 0, 0, w, h, { scale });
    canvas.restore();
    path.dispose();
  }

  // Bright leading diagonal white beam
  const beam = Skia.Paint();
  beam.setColor(safeSkColor("#FFFFFF"));
  beam.setStyle(PaintStyle.Stroke);
  beam.setStrokeWidth(w * 0.045);
  beam.setAlphaf(0.75 * Math.sin(p * Math.PI));
  beam.setBlendMode(BlendMode.Screen);
  const mf = Skia.ImageFilter.MakeBlur(12, 12, TileMode.Decal, null);
  beam.setImageFilter(mf);
  canvas.drawLine(x1, 0, x2, h, beam);
  beam.dispose();
  mf.dispose?.();
}

export function drawFilmStripBurnTransition(
  canvas: SkiaCanvas,
  fromImg: SkImage | null,
  toImg: SkImage | null,
  w: number,
  h: number,
  localFrame: number,
  duration = 12,
) {
  const p = clamp(localFrame / Math.max(2, duration), 0, 1);
  const splitY = h * lerp(0.85, 0.15, p);

  drawCoverImage(canvas, fromImg, 0, 0, w, h, {
    translateY: -h * 0.15 * p,
    blur: 14 * Math.sin(p * Math.PI),
    scale: 1.05,
  });

  canvas.save();
  canvas.clipRect(Skia.XYWHRect(0, splitY, w, h - splitY), ClipOp.Intersect, true);
  drawCoverImage(canvas, toImg, 0, 0, w, h, {
    translateY: h * 0.12 * (1 - p),
    blur: 12 * (1 - p),
    scale: 1.06,
  });
  canvas.restore();

  const burnOp = Math.sin(p * Math.PI) * 0.92;
  if (burnOp > 0.01) {
    drawRadialWash(
      canvas,
      w * 0.5,
      splitY,
      w * 0.9,
      [
        "rgba(255,255,255,0.95)",
        "rgba(254,215,170,0.85)",
        "rgba(249,115,22,0.55)",
        "rgba(249,115,22,0)",
      ],
      [0, 0.25, 0.65, 1],
      burnOp,
      BlendMode.Screen,
    );
  }
}

export function drawSparkleOrBokehParticles(
  canvas: SkiaCanvas,
  w: number,
  h: number,
  frame: number,
  mode: "bokeh" | "sparkle" | "magic-dust" | "vintage-film",
) {
  if (mode === "bokeh") {
    const blurR = 6 * (w / 1080);
    const mf = Skia.ImageFilter.MakeBlur(blurR, blurR, TileMode.Decal, null);
    for (let i = 0; i < 16; i++) {
      const xPct = (i * 37 + 11) % 94;
      const yBase = (i * 53 + 7) % 92;
      const speedY = 0.14 + (i % 5) * 0.04;
      const driftX = 12 + (i % 4) * 7;
      const phase = i * 1.15;
      const yPct = ((((yBase - frame * speedY) % 115) + 115) % 115) - 10;
      const cx = (xPct / 100) * w + Math.sin(frame * 0.035 + phase) * driftX * (w / 1080);
      const cy = (yPct / 100) * h;
      const r = ((46 + (i * 29) % 88) * 0.5) * (w / 1080);
      const baseOp = 0.14 + (i % 4) * 0.055;
      const pulse = 0.72 + 0.28 * Math.sin(frame * 0.06 + phase);
      const shader = Skia.Shader.MakeRadialGradient(
        { x: cx, y: cy },
        r,
        ["rgba(255,228,150,0.9)", "rgba(251,191,36,0.35)", "rgba(251,191,36,0)"].map((c) => safeSkColor(c)),
        [0, 0.55, 1],
        TileMode.Clamp,
      );
      const bp = Skia.Paint();
      bp.setAntiAlias(true);
      bp.setShader(shader);
      bp.setAlphaf(clamp(baseOp * pulse, 0, 1));
      bp.setBlendMode(BlendMode.Screen);
      bp.setImageFilter(mf);
      canvas.drawCircle(cx, cy, r + blurR * 2, bp);
      bp.dispose();
      shader.dispose();
    }
    mf.dispose?.();
    return;
  }

  if (mode === "sparkle" || mode === "magic-dust") {
    const count = mode === "sparkle" ? 36 : 18;
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setBlendMode(BlendMode.Screen);
    for (let i = 0; i < count; i++) {
      const px = w * (((i * 73.1 + frame * (mode === "sparkle" ? 3.2 : 0.7)) % 100) / 100);
      const py =
        h *
        ((0.05 + ((i * 41.7) % 90) / 100 - (frame * (mode === "sparkle" ? 0.004 : 0.0015)) + 2) %
          1);
      const r = w * (mode === "sparkle" ? 0.003 + (i % 3) * 0.002 : 0.004 + (i % 3) * 0.0025);
      const alpha =
        (0.35 + 0.55 * (0.5 + 0.5 * Math.sin(frame * 0.16 + i))) *
        (mode === "sparkle" ? 0.85 : 0.65);
      paint.setColor(safeSkColor(i % 2 === 0 ? "#FEF08A" : "#FDE68A"));
      paint.setAlphaf(alpha);
      canvas.drawCircle(px, py, r, paint);
    }
    paint.dispose();
    return;
  }

  // vintage-film scratches & warm glow
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(safeSkColor("rgba(255,240,200,0.22)"));
  p.setStrokeWidth(1.5);
  for (let i = 0; i < 4; i++) {
    const x = w * (((i * 29 + frame * 17) % 97) / 100);
    if ((frame + i) % 5 < 2) {
      canvas.drawLine(x, 0, x + 2, h, p);
    }
  }
  p.dispose();
}
