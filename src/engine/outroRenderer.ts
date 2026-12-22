import {
  ClipOp,
  FontSlant,
  PaintStyle,
  Skia,
  TextAlign,
  TextDirection,
  TileMode,
  type SkImage,
  type SkParagraph,
} from "@shopify/react-native-skia";
import type { OutroStyle } from "../components/editor/OutroPreview";
import { getSkiaFontProvider, WEB_FONT_PRESETS } from "./skiaFonts";
import { getTextDirection } from "./templateSpecV2";
import {
  clamp,
  drawCoverImage,
  lerp,
  remotionSpring,
  safeSkColor,
  type SkiaCanvas,
} from "./v1/v1SkiaPrimitives";

export type OutroRenderData = {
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

export const OUTRO_FRAME_COUNT = 150;
export const OUTRO_OVERLAP_FRAMES = 25;

const OUTRO_GRADIENTS: readonly [string, string][] = [
  ["#FF9A9E", "#FECFEF"],
  ["#a18cd1", "#fbc2eb"],
  ["#84fab0", "#8fd3f4"],
  ["#ff0844", "#ffb199"],
  ["#13547a", "#80d0c7"],
];

const BLOB_SVG_PATH =
  "M44.7,-76.4C58.8,-69.2,71.8,-59.1,79.6,-46.8C87.4,-34.5,90,-20,89.3,-6.1C88.6,7.8,84.6,21.1,77.5,33.5C70.4,45.9,60.2,57.4,47.9,64.4C35.6,71.4,21.2,73.9,7.6,76.5C-6,79.1,-18.8,81.8,-30.5,78.2C-42.2,74.6,-52.8,64.7,-61.8,53.4C-70.8,42.1,-78.2,29.4,-81.4,15.7C-84.6,2,-83.6,-12.7,-77.7,-25.5C-71.8,-38.3,-61,-49.2,-48.5,-57.1C-36,-65,-21.8,-69.9,-6.9,-68.3C8,-66.7,22.9,-58.6,30.6,-73.6L44.7,-76.4Z";

type ParagraphOpts = {
  text: string;
  fontSize: number;
  color: string;
  fontWeight?: number;
  letterSpacing?: number;
  lineHeight?: number;
  maxWidth: number;
  opacity?: number;
  fontFamilies?: readonly string[];
  glowColor?: string;
  glowBlur?: number;
};

type BuiltPara = {
  paragraph: SkParagraph;
  width: number;
  height: number;
  dispose: () => void;
};

function makeParagraph(opts: ParagraphOpts): BuiltPara | null {
  const text = opts.text.trim();
  if (!text) return null;
  const opacity = clamp(opts.opacity ?? 1, 0, 1);
  if (opacity <= 0.005) return null;

  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(safeSkColor(opts.color, "#FFFFFF"));
  paint.setAlphaf(opacity);

  let shadow: ReturnType<typeof Skia.ImageFilter.MakeDropShadow> | null = null;
  if (opts.glowColor && (opts.glowBlur ?? 0) > 0) {
    const r = Math.max(0.5, (opts.glowBlur ?? 0) * 0.5);
    shadow = Skia.ImageFilter.MakeDropShadow(
      0,
      0,
      r,
      r,
      safeSkColor(opts.glowColor),
      null,
    );
    paint.setImageFilter(shadow);
  }

  const builder = Skia.ParagraphBuilder.Make(
    {
      textAlign: TextAlign.Center,
      textDirection:
        getTextDirection(text) === "rtl" ? TextDirection.RTL : TextDirection.LTR,
      heightMultiplier: opts.lineHeight ?? 1.25,
    },
    getSkiaFontProvider(),
  );
  builder.pushStyle(
    {
      fontFamilies: opts.fontFamilies
        ? [...opts.fontFamilies]
        : [...WEB_FONT_PRESETS.inter],
      fontSize: Math.max(1, opts.fontSize),
      fontStyle: {
        weight: opts.fontWeight ?? 500,
        slant: FontSlant.Upright,
      },
      letterSpacing: opts.letterSpacing,
      heightMultiplier: opts.lineHeight ?? 1.25,
    },
    paint,
  );
  builder.addText(text);
  const paragraph = builder.build();
  paragraph.layout(Math.max(40, opts.maxWidth));
  const width = Math.min(opts.maxWidth, Math.ceil(paragraph.getLongestLine()) + 2);
  const height = paragraph.getHeight();
  return {
    paragraph,
    width,
    height,
    dispose: () => {
      paragraph.dispose();
      paint.dispose();
      shadow?.dispose?.();
    },
  };
}

function drawFillRect(
  canvas: SkiaCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  opacity = 1,
) {
  if (opacity <= 0.005) return;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(safeSkColor(color));
  paint.setAlphaf(clamp(opacity, 0, 1));
  canvas.drawRect(Skia.XYWHRect(x, y, w, h), paint);
  paint.dispose();
}

function drawLinearGradientRect(
  canvas: SkiaCanvas,
  w: number,
  h: number,
  colors: readonly string[],
  direction: "135deg" | "180deg" = "135deg",
) {
  const start = direction === "180deg" ? { x: w / 2, y: 0 } : { x: 0, y: 0 };
  const end = direction === "180deg" ? { x: w / 2, y: h } : { x: w, y: h };
  const shader = Skia.Shader.MakeLinearGradient(
    start,
    end,
    colors.map((c) => safeSkColor(c)),
    null,
    TileMode.Clamp,
  );
  const paint = Skia.Paint();
  paint.setShader(shader);
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paint);
  paint.dispose();
  shader.dispose();
}

function drawRoundedBox(
  canvas: SkiaCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  opts: {
    fillColor?: string;
    borderColor?: string;
    borderWidth?: number;
    opacity?: number;
    shadowColor?: string;
    shadowDy?: number;
    shadowBlur?: number;
    glowColor?: string;
    glowBlur?: number;
  },
) {
  const alpha = clamp(opts.opacity ?? 1, 0, 1);
  if (alpha <= 0.005) return;
  const r = Math.min(Math.min(w, h) / 2, Math.max(0, radius));
  const rrect = Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r);

  if (opts.fillColor && opts.fillColor !== "transparent") {
    const fill = Skia.Paint();
    fill.setAntiAlias(true);
    fill.setColor(safeSkColor(opts.fillColor));
    fill.setAlphaf(fill.getAlphaf() * alpha);
    let shadow: ReturnType<typeof Skia.ImageFilter.MakeDropShadow> | null = null;
    if (opts.shadowColor && (opts.shadowBlur ?? 0) > 0) {
      const sb = (opts.shadowBlur ?? 0) * 0.5;
      shadow = Skia.ImageFilter.MakeDropShadow(
        0,
        opts.shadowDy ?? 0,
        sb,
        sb,
        safeSkColor(opts.shadowColor),
        null,
      );
      fill.setImageFilter(shadow);
    }
    canvas.drawRRect(rrect, fill);
    fill.dispose();
    shadow?.dispose?.();
  }

  if (opts.borderColor && (opts.borderWidth ?? 0) > 0) {
    const stroke = Skia.Paint();
    stroke.setAntiAlias(true);
    stroke.setStyle(PaintStyle.Stroke);
    stroke.setStrokeWidth(opts.borderWidth ?? 1);
    stroke.setColor(safeSkColor(opts.borderColor));
    stroke.setAlphaf(stroke.getAlphaf() * alpha);
    let glow: ReturnType<typeof Skia.ImageFilter.MakeDropShadow> | null = null;
    if (opts.glowColor && (opts.glowBlur ?? 0) > 0) {
      const gb = (opts.glowBlur ?? 0) * 0.5;
      glow = Skia.ImageFilter.MakeDropShadow(
        0,
        0,
        gb,
        gb,
        safeSkColor(opts.glowColor),
        null,
      );
      stroke.setImageFilter(glow);
    }
    canvas.drawRRect(rrect, stroke);
    stroke.dispose();
    glow?.dispose?.();
  }
}

function drawInstagramIcon(
  canvas: SkiaCanvas,
  x: number,
  y: number,
  size: number,
  color: string,
  opacity = 1,
) {
  if (size <= 1 || opacity <= 0.005) return;
  const scale = size / 24;
  const stroke = Skia.Paint();
  stroke.setAntiAlias(true);
  stroke.setStyle(PaintStyle.Stroke);
  stroke.setStrokeWidth(2);
  stroke.setColor(safeSkColor(color, "#FFFFFF"));
  stroke.setAlphaf(clamp(opacity, 0, 1));

  canvas.save();
  canvas.translate(x, y);
  canvas.scale(scale, scale);
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(2, 2, 20, 20), 5, 5), stroke);
  canvas.drawCircle(12, 12, 4, stroke);
  stroke.dispose();

  const dot = Skia.Paint();
  dot.setAntiAlias(true);
  dot.setColor(safeSkColor(color, "#FFFFFF"));
  dot.setAlphaf(clamp(opacity, 0, 1));
  canvas.drawCircle(17.5, 6.5, 1.1, dot);
  dot.dispose();
  canvas.restore();
}

function drawOutroBackgroundImage(
  canvas: SkiaCanvas,
  bgImage: SkImage | null | undefined,
  width: number,
  height: number,
  blurPx = 0,
) {
  if (!bgImage || bgImage.width() <= 0 || bgImage.height() <= 0) {
    drawFillRect(canvas, 0, 0, width, height, "#1e293b");
    return;
  }
  if (blurPx > 0.2) {
    const paint = Skia.Paint();
    const mf = Skia.ImageFilter.MakeBlur(blurPx * 0.5, blurPx * 0.5, TileMode.Clamp, null);
    paint.setImageFilter(mf);
    canvas.saveLayer(paint);
    drawCoverImage(canvas, bgImage, 0, 0, width, height, { scale: 1.1 });
    canvas.restore();
    paint.dispose();
    mf.dispose?.();
    return;
  }
  drawCoverImage(canvas, bgImage, 0, 0, width, height);
}

export function drawOutroFrame(
  canvas: SkiaCanvas,
  opts: {
    width: number;
    height: number;
    localFrame: number;
    outroStyle: OutroStyle;
    outroData: OutroRenderData;
    logoImage?: SkImage | null;
    bgImage?: SkImage | null;
    fps?: number;
  },
) {
  const { width, height, localFrame, outroStyle, outroData, logoImage, bgImage } = opts;
  if (outroStyle === "none") return;

  const fps = Math.max(1, opts.fps ?? 30);
  const s = (px: number) => px * (width / 1080);

  // Outer composition transition (first OUTRO_OVERLAP_FRAMES = 25 frames)
  const overlapDur = OUTRO_OVERLAP_FRAMES;
  const transT = clamp(localFrame / overlapDur, 0, 1);
  let wrapperOpacity = 1;
  if (localFrame < overlapDur) {
    if (outroData.transitionType === "fade") {
      wrapperOpacity = transT;
    }
  }

  // Internal OutroCard timelines matching frontend/src/remotion/OutroCard.tsx
  const bgOpacity = clamp(localFrame / 15, 0, 1);
  const combinedOpacity = clamp(wrapperOpacity * bgOpacity, 0, 1);
  if (combinedOpacity <= 0.005) return;

  const animSpeed = Math.max(1, outroData.animSpeed || 25);
  const baseSpring = remotionSpring(localFrame - 10, fps, {
    damping: 12,
    stiffness: 150,
    mass: 1,
  });
  const animScale = Math.max(
    0,
    outroData.logoAnim === "spring" || outroData.logoAnim === "spin" ? baseSpring : 1,
  );
  const logoOpacity =
    outroData.logoAnim === "fade" ? clamp((localFrame - 10) / animSpeed, 0, 1) : 1;
  const dropOffsetPx =
    outroData.logoAnim === "drop" ? s(lerp(-400, 0, baseSpring)) : 0;
  const stackOffsetY = s(outroData.logoOffsetY);
  const logoRotate =
    outroData.logoAnim === "spin" ? lerp(-180, 0, baseSpring) : 0;

  const textStart = 20;
  const textProg = clamp((localFrame - textStart) / animSpeed, 0, 1);
  const textOpacity = textProg;
  const textTranslatePx =
    outroData.textAnim === "slideUp" ? s(lerp(50, 0, textProg)) : 0;
  const textScale =
    outroData.textAnim === "scale" ? lerp(0.8, 1, textProg) : 1;

  const socialSpring = Math.max(
    0,
    remotionSpring(localFrame - (textStart + 15), fps, {
      damping: 14,
      stiffness: 130,
      mass: 1,
    }),
  );

  const scaledContactSize = s(outroData.contactTextSize);
  const scaledSocialSize = s(outroData.socialTextSize);
  const contactText = outroData.contactText.trim();
  const socialHandle = outroData.socialHandle.trim();

  const drawLogoAt = (
    cx: number,
    topY: number,
    logoCfg: {
      size?: number;
      rounded?: number;
      bg?: string;
      borderColor?: string;
      borderWidth?: number;
    },
  ) => {
    const baseSize = logoCfg.size ?? 350;
    const rounded = logoCfg.rounded ?? 30;
    const bg = logoCfg.bg ?? "#FFFFFF";
    const boxSize = s(baseSize * outroData.logoScaleMultiplier);
    const radius = Math.min(boxSize / 2, s(rounded * outroData.logoScaleMultiplier));

    if (logoOpacity <= 0.005 || animScale <= 0.005) return boxSize;

    canvas.save();
    canvas.translate(cx, topY + boxSize / 2 + dropOffsetPx);
    if (animScale !== 1) canvas.scale(animScale, animScale);
    if (logoRotate !== 0) canvas.rotate(logoRotate, 0, 0);

    const half = boxSize / 2;
    drawRoundedBox(canvas, -half, -half, boxSize, boxSize, radius, {
      fillColor: bg,
      borderColor: logoCfg.borderColor,
      borderWidth: logoCfg.borderWidth ? s(logoCfg.borderWidth) : 0,
      opacity: logoOpacity,
    });

    if (logoImage && logoImage.width() > 0 && logoImage.height() > 0) {
      const pad = boxSize * 0.05;
      const avail = Math.max(1, boxSize - pad * 2);
      const aspect = logoImage.width() / Math.max(1, logoImage.height());
      const drawW = aspect >= 1 ? avail : avail * aspect;
      const drawH = aspect >= 1 ? avail / Math.max(0.05, aspect) : avail;

      canvas.save();
      canvas.clipRRect(
        Skia.RRectXY(Skia.XYWHRect(-half, -half, boxSize, boxSize), radius, radius),
        ClipOp.Intersect,
        true,
      );
      const lp = Skia.Paint();
      lp.setAntiAlias(true);
      lp.setAlphaf(logoOpacity);
      canvas.drawImageRect(
        logoImage,
        Skia.XYWHRect(0, 0, logoImage.width(), logoImage.height()),
        Skia.XYWHRect(-drawW / 2, -drawH / 2, drawW, drawH),
        lp,
      );
      lp.dispose();
      canvas.restore();
    } else {
      const isTransparentDark =
        bg === "transparent" &&
        (outroStyle === "modern-corporate" || outroStyle === "vibrant-gradient");
      const label = makeParagraph({
        text: "LOGO",
        fontSize: Math.max(8, boxSize * 0.1),
        color:
          bg === "#18181b" || isTransparentDark
            ? "#e2e8f0"
            : "#0f172a",
        fontWeight: 700,
        maxWidth: boxSize * 0.9,
        opacity: logoOpacity,
      });
      if (label) {
        label.paragraph.paint(canvas, -boxSize * 0.45, -label.height / 2);
        label.dispose();
      }
    }

    canvas.restore();
    return boxSize;
  };

  const paintCenteredPara = (
    built: BuiltPara | null,
    cx: number,
    y: number,
    maxW: number,
    optsAnim: { translateY?: number; scale?: number } = {},
  ) => {
    if (!built) return;
    const ty = optsAnim.translateY ?? 0;
    const sc = optsAnim.scale ?? 1;
    if (sc <= 0.005) return;
    canvas.save();
    canvas.translate(cx, y + ty + built.height / 2);
    if (sc !== 1) canvas.scale(sc, sc);
    built.paragraph.paint(canvas, -maxW / 2, -built.height / 2);
    canvas.restore();
  };

  const buildSocialBadgeMeasurements = (
    padX: number,
    padY: number,
    gap: number,
    color: string,
    weight = 700,
    letterSpacing?: number,
  ) => {
    const label = makeParagraph({
      text: socialHandle,
      fontSize: scaledSocialSize,
      color,
      fontWeight: weight,
      letterSpacing,
      maxWidth: width * 0.72,
      lineHeight: 1.2,
    });
    const iconSize = scaledSocialSize;
    const textW = label ? label.width : 0;
    const textH = label ? label.height : 0;
    const innerH = Math.max(iconSize, textH);
    const totalW =
      padX * 2 + iconSize + (label ? gap + textW : 0);
    const totalH = padY * 2 + innerH;
    return { label, iconSize, textW, textH, innerH, totalW, totalH };
  };

  const drawSocialRowOrPill = (
    cx: number,
    topY: number,
    cfg: {
      color: string;
      weight?: number;
      letterSpacing?: number;
      gap: number;
      padX?: number;
      padY?: number;
      bg?: string;
      borderColor?: string;
      borderWidth?: number;
      radius?: number;
      shadowColor?: string;
      shadowDy?: number;
      shadowBlur?: number;
    },
  ) => {
    if (socialSpring <= 0.005) return;
    const padX = cfg.padX ?? 0;
    const padY = cfg.padY ?? 0;
    const m = buildSocialBadgeMeasurements(
      padX,
      padY,
      cfg.gap,
      cfg.color,
      cfg.weight ?? 700,
      cfg.letterSpacing,
    );
    try {
      canvas.save();
      canvas.translate(cx, topY + m.totalH / 2);
      canvas.scale(socialSpring, socialSpring);

      const x0 = -m.totalW / 2;
      const y0 = -m.totalH / 2;
      if (cfg.bg || cfg.borderColor) {
        drawRoundedBox(canvas, x0, y0, m.totalW, m.totalH, cfg.radius ?? 0, {
          fillColor: cfg.bg,
          borderColor: cfg.borderColor,
          borderWidth: cfg.borderWidth,
          shadowColor: cfg.shadowColor,
          shadowDy: cfg.shadowDy,
          shadowBlur: cfg.shadowBlur,
        });
      }

      const iconX = x0 + padX;
      const iconY = -m.iconSize / 2;
      drawInstagramIcon(canvas, iconX, iconY, m.iconSize, cfg.color, 1);

      if (m.label) {
        // Because BuiltPara is Center-aligned inside its maxWidth box, offset left-to-center cleanly
        const textCenterX = iconX + m.iconSize + cfg.gap + m.textW / 2;
        m.label.paragraph.paint(
          canvas,
          textCenterX - (width * 0.72) / 2,
          -m.textH / 2,
        );
      }

      canvas.restore();
    } finally {
      m.label?.dispose();
    }
  };

  canvas.save();
  try {
    if (localFrame < overlapDur) {
      if (outroData.transitionType === "circle") {
        const radiusPx = transT * 1.5 * (Math.hypot(width, height) / Math.SQRT2);
        canvas.clipRRect(
          Skia.RRectXY(
            Skia.XYWHRect(
              width / 2 - radiusPx,
              height / 2 - radiusPx,
              radiusPx * 2,
              radiusPx * 2,
            ),
            radiusPx,
            radiusPx,
          ),
          ClipOp.Intersect,
          true,
        );
      } else if (outroData.transitionType === "slice") {
        const p = transT * 1.5;
        const path = Skia.Path.MakeFromSVGString(
          `M 0 0 L ${p * width} 0 L ${(p - 0.5) * width} ${height} L 0 ${height} Z`,
        );
        if (path) {
          canvas.clipPath(path, ClipOp.Intersect, true);
          path.dispose();
        }
      } else if (outroData.transitionType === "slide") {
        canvas.translate(0, (1 - transT) * height);
      }
    }

    let didSaveLayer = false;
    if (combinedOpacity < 0.999) {
      const lp = Skia.Paint();
      lp.setAlphaf(combinedOpacity);
      canvas.saveLayer(lp);
      lp.dispose();
      didSaveLayer = true;
    }

    try {
      const maxTextW = width - s(120);

      // 1. CLASSIC
      if (outroStyle === "classic") {
        drawOutroBackgroundImage(canvas, bgImage, width, height, 0);
        drawFillRect(canvas, 0, 0, width, height, "#000000", clamp(outroData.bgDimOpacity, 0, 0.95));

        const gap = s(50);
        const logoH = s(350 * outroData.logoScaleMultiplier);
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "#FFFFFF",
          fontWeight: 500,
          lineHeight: 1.5,
          maxWidth: maxTextW,
          opacity: textOpacity,
        });
        const badgeMeas = buildSocialBadgeMeasurements(s(40), s(20), s(15), "#FFFFFF", 700);
        const totalH =
          logoH +
          (contactPara ? gap + contactPara.height : 0) +
          gap +
          badgeMeas.totalH;
        let curY = (height - totalH) / 2 + stackOffsetY;

        drawLogoAt(width / 2, curY, { size: 350, rounded: 30, bg: "#FFFFFF" });
        curY += logoH + gap;

        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, maxTextW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          curY += contactPara.height + gap;
          contactPara.dispose();
        }
        badgeMeas.label?.dispose();

        drawSocialRowOrPill(width / 2, curY, {
          color: "#FFFFFF",
          weight: 700,
          gap: s(15),
          padX: s(40),
          padY: s(20),
          bg: "rgba(255,255,255,0.15)",
          borderColor: "rgba(255,255,255,0.2)",
          borderWidth: s(2),
          radius: s(100),
        });
        return;
      }

      // 2. GLASS
      if (outroStyle === "glass") {
        drawOutroBackgroundImage(canvas, bgImage, width, height, s(20));
        drawFillRect(canvas, 0, 0, width, height, "#000000", clamp(outroData.bgDimOpacity * 0.5, 0, 0.85));

        const gap = s(40);
        const logoH = s(300 * outroData.logoScaleMultiplier);
        const cardW = width - s(120);
        const innerMaxW = cardW - s(80);
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "rgba(255,255,255,0.9)",
          fontWeight: 500,
          lineHeight: 1.5,
          maxWidth: innerMaxW,
          opacity: textOpacity,
        });
        const badgeMeas = buildSocialBadgeMeasurements(0, 0, s(12), "#FFFFFF", 700);
        const contentH =
          logoH +
          (contactPara ? gap + contactPara.height : 0) +
          gap +
          badgeMeas.totalH;
        const cardH = contentH + s(160);
        const cardX = s(60);
        const cardY = (height - cardH) / 2 + stackOffsetY;

        drawRoundedBox(canvas, cardX, cardY, cardW, cardH, s(60), {
          fillColor: "rgba(255,255,255,0.1)",
          borderColor: "rgba(255,255,255,0.3)",
          borderWidth: s(2),
          shadowColor: "rgba(0,0,0,0.3)",
          shadowDy: s(30),
          shadowBlur: s(60),
        });

        let curY = cardY + s(80);
        drawLogoAt(width / 2, curY, { size: 300, rounded: 150, bg: "#FFFFFF" });
        curY += logoH + gap;

        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, innerMaxW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          curY += contactPara.height + gap;
          contactPara.dispose();
        }
        badgeMeas.label?.dispose();

        drawSocialRowOrPill(width / 2, curY, {
          color: "#FFFFFF",
          weight: 700,
          gap: s(12),
        });
        return;
      }

      // 3. SPLIT
      if (outroStyle === "split") {
        drawFillRect(canvas, 0, 0, width, height, "#0f172a");
        const splitSpring = remotionSpring(localFrame, fps, {
          damping: 15,
          stiffness: 100,
          mass: 1,
        });
        const topShiftY = (1 - splitSpring) * (-height * 0.5);
        canvas.save();
        canvas.clipRect(Skia.XYWHRect(0, 0, width, height * 0.5), ClipOp.Intersect, true);
        canvas.translate(0, topShiftY);
        drawOutroBackgroundImage(canvas, bgImage, width, height * 0.5, 0);
        canvas.restore();

        const gap = s(40);
        const logoH = s(300 * outroData.logoScaleMultiplier);
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "#cbd5e1",
          fontWeight: 500,
          lineHeight: 1.5,
          maxWidth: maxTextW,
          opacity: textOpacity,
        });
        const badgeMeas = buildSocialBadgeMeasurements(0, 0, s(15), "#38bdf8", 700);
        // Logo has marginTop: s(-200) inside bottom 50% flex center
        const effectiveLogoSlot = logoH + s(-200);
        const totalH =
          effectiveLogoSlot +
          (contactPara ? gap + contactPara.height : 0) +
          gap +
          badgeMeas.totalH;
        let curY = height * 0.5 + (height * 0.5 - totalH) / 2 + s(-200) + stackOffsetY;

        drawLogoAt(width / 2, curY, { size: 300, rounded: 40, bg: "#FFFFFF" });
        curY += logoH + gap;

        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, maxTextW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          curY += contactPara.height + gap;
          contactPara.dispose();
        }
        badgeMeas.label?.dispose();

        drawSocialRowOrPill(width / 2, curY, {
          color: "#38bdf8",
          weight: 700,
          gap: s(15),
        });
        return;
      }

      // 4. BOLD
      if (outroStyle === "bold") {
        drawFillRect(canvas, 0, 0, width, height, "#4f46e5");
        const gap = s(50);
        const logoH = s(400 * outroData.logoScaleMultiplier);
        const contactPara = makeParagraph({
          text: contactText.toUpperCase(),
          fontSize: scaledContactSize,
          color: "#FFFFFF",
          fontWeight: 900,
          letterSpacing: s(2),
          lineHeight: 1.2,
          maxWidth: maxTextW,
          opacity: textOpacity,
        });
        const badgeMeas = buildSocialBadgeMeasurements(s(50), s(20), s(20), "#4f46e5", 900);
        const totalH =
          logoH +
          (contactPara ? gap + contactPara.height : 0) +
          gap +
          badgeMeas.totalH;
        let curY = (height - totalH) / 2 + stackOffsetY;

        drawLogoAt(width / 2, curY, { size: 400, rounded: 50, bg: "#FFFFFF" });
        curY += logoH + gap;

        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, maxTextW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          curY += contactPara.height + gap;
          contactPara.dispose();
        }
        badgeMeas.label?.dispose();

        drawSocialRowOrPill(width / 2, curY, {
          color: "#4f46e5",
          weight: 900,
          gap: s(20),
          padX: s(50),
          padY: s(20),
          bg: "#FFFFFF",
          radius: s(20),
        });
        return;
      }

      // 5. ELEGANT DARK
      if (outroStyle === "elegant-dark") {
        drawFillRect(canvas, 0, 0, width, height, "#18181b");
        drawRoundedBox(canvas, s(40), s(40), width - s(80), height - s(80), 0, {
          borderColor: "#d4af37",
          borderWidth: s(2),
          opacity: textOpacity,
        });

        const heading = makeParagraph({
          text: "THANKS FOR\nWATCHING!",
          fontSize: s(50),
          color: "#d4af37",
          fontWeight: 700,
          letterSpacing: s(4),
          lineHeight: 1.2,
          maxWidth: maxTextW,
          opacity: textOpacity,
        });
        const logoH = s(260 * outroData.logoScaleMultiplier);
        const follow = makeParagraph({
          text: `FOLLOW\n${socialHandle}`,
          fontSize: scaledSocialSize,
          color: "#d4af37",
          fontWeight: 700,
          lineHeight: 1.25,
          maxWidth: maxTextW,
        });
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "#a1a1aa",
          fontWeight: 500,
          lineHeight: 1.5,
          maxWidth: maxTextW,
          opacity: textOpacity,
        });

        const totalH =
          (heading ? heading.height + s(60) : 0) +
          logoH +
          (follow ? s(60) + follow.height + s(20) : s(20)) +
          scaledSocialSize +
          (contactPara ? s(50) + contactPara.height : 0);
        let curY = (height - totalH) / 2 + stackOffsetY;

        if (heading) {
          paintCenteredPara(heading, width / 2, curY, maxTextW, {
            translateY: textTranslatePx,
          });
          curY += heading.height + s(60);
          heading.dispose();
        }
        drawLogoAt(width / 2, curY, {
          size: 260,
          rounded: 130,
          bg: "#18181b",
          borderColor: "#d4af37",
          borderWidth: 4,
        });
        curY += logoH;
        if (follow) {
          curY += s(60);
          paintCenteredPara(follow, width / 2, curY, maxTextW, {
            scale: socialSpring,
          });
          curY += follow.height + s(20);
          follow.dispose();
        } else {
          curY += s(20);
        }
        if (socialSpring > 0.005) {
          canvas.save();
          canvas.translate(width / 2, curY + scaledSocialSize / 2);
          canvas.scale(socialSpring, socialSpring);
          drawInstagramIcon(
            canvas,
            -scaledSocialSize / 2,
            -scaledSocialSize / 2,
            scaledSocialSize,
            "#d4af37",
          );
          canvas.restore();
        }
        curY += scaledSocialSize + s(50);
        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, maxTextW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          contactPara.dispose();
        }
        return;
      }

      // 6. AESTHETIC PASTEL
      if (outroStyle === "aesthetic-pastel") {
        drawFillRect(canvas, 0, 0, width, height, "#faeee7");
        if (textOpacity > 0.005) {
          const blob = Skia.Path.MakeFromSVGString(BLOB_SVG_PATH);
          if (blob) {
            const bp = Skia.Paint();
            bp.setAntiAlias(true);
            bp.setColor(safeSkColor("#f3c5b5"));
            bp.setAlphaf(textOpacity);
            canvas.save();
            // SVG viewBox 0 0 200 200 -> width s(800), top -s(100), right -s(100), rotate(45deg)
            canvas.translate(width + s(100) - s(400), -s(100) + s(400));
            canvas.rotate(45, 0, 0);
            canvas.scale(s(4), s(4));
            canvas.translate(-100, -100);
            canvas.drawPath(blob, bp);
            canvas.restore();
            bp.dispose();
            blob.dispose();
          }
        }

        const innerW = width - s(160);
        const heading = makeParagraph({
          text: "THANKS FOR\nWATCHING",
          fontSize: s(55),
          color: "#5c4033",
          fontWeight: 800,
          letterSpacing: s(2),
          lineHeight: 1.2,
          maxWidth: innerW,
          opacity: textOpacity,
        });
        const logoH = s(280 * outroData.logoScaleMultiplier);
        const follow = makeParagraph({
          text: `FOLLOW\n${socialHandle}`,
          fontSize: scaledSocialSize,
          color: "#5c4033",
          fontWeight: 800,
          lineHeight: 1.25,
          maxWidth: innerW,
        });
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "#5c4033",
          fontWeight: 500,
          lineHeight: 1.5,
          maxWidth: innerW,
          opacity: textOpacity,
        });

        const totalH =
          (heading ? heading.height + s(50) : 0) +
          logoH +
          (follow ? s(50) + follow.height + s(20) : s(20)) +
          scaledSocialSize +
          (contactPara ? s(40) + contactPara.height : 0);
        let curY = (height - totalH) / 2 + stackOffsetY;

        if (heading) {
          paintCenteredPara(heading, width / 2, curY, innerW, {
            translateY: textTranslatePx,
          });
          curY += heading.height + s(50);
          heading.dispose();
        }
        drawLogoAt(width / 2, curY, {
          size: 280,
          rounded: 140,
          bg: "transparent",
        });
        curY += logoH;
        if (follow) {
          curY += s(50);
          paintCenteredPara(follow, width / 2, curY, innerW, {
            scale: socialSpring,
          });
          curY += follow.height + s(20);
          follow.dispose();
        } else {
          curY += s(20);
        }
        if (socialSpring > 0.005) {
          canvas.save();
          canvas.translate(width / 2, curY + scaledSocialSize / 2);
          canvas.scale(socialSpring, socialSpring);
          drawInstagramIcon(
            canvas,
            -scaledSocialSize / 2,
            -scaledSocialSize / 2,
            scaledSocialSize,
            "#5c4033",
          );
          canvas.restore();
        }
        curY += scaledSocialSize + s(40);
        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, innerW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          contactPara.dispose();
        }
        return;
      }

      // 7. MODERN CORPORATE
      if (outroStyle === "modern-corporate") {
        drawFillRect(canvas, 0, 0, width, height, "#1e293b");
        const innerW = width - s(160);
        const heading = makeParagraph({
          text: "STAY\nCONNECTED",
          fontSize: s(45),
          color: "#e2e8f0",
          fontWeight: 600,
          letterSpacing: s(4),
          lineHeight: 1.25,
          maxWidth: innerW,
          opacity: textOpacity,
        });
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "#cbd5e1",
          fontWeight: 400,
          lineHeight: 1.8,
          maxWidth: innerW,
          opacity: textOpacity,
        });

        const topY = s(120);
        if (heading) {
          paintCenteredPara(heading, width / 2, topY, innerW, {
            translateY: textTranslatePx,
          });
        }
        const topBottom = topY + (heading ? heading.height : 0);
        heading?.dispose();

        const footerTopLineY = contactPara
          ? height - s(80) - contactPara.height - s(40)
          : height - s(80);
        if (contactPara) {
          drawFillRect(canvas, s(80), footerTopLineY, innerW, s(2), "#334155", textOpacity);
          paintCenteredPara(contactPara, width / 2, footerTopLineY + s(40), innerW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          contactPara.dispose();
        }

        const logoH = s(320 * outroData.logoScaleMultiplier);
        const follow = makeParagraph({
          text: `FOLLOW\n${socialHandle}`,
          fontSize: scaledSocialSize,
          color: "#38bdf8",
          fontWeight: 700,
          lineHeight: 1.25,
          maxWidth: innerW,
        });
        const midH =
          logoH +
          (follow ? s(60) + follow.height + s(20) : s(20)) +
          scaledSocialSize;
        let midY = topBottom + (footerTopLineY - topBottom - midH) / 2 + stackOffsetY;

        drawLogoAt(width / 2, midY, { size: 320, rounded: 20, bg: "transparent" });
        midY += logoH;
        if (follow) {
          midY += s(60);
          paintCenteredPara(follow, width / 2, midY, innerW, {
            scale: socialSpring,
          });
          midY += follow.height + s(20);
          follow.dispose();
        } else {
          midY += s(20);
        }
        if (socialSpring > 0.005) {
          canvas.save();
          canvas.translate(width / 2, midY + scaledSocialSize / 2);
          canvas.scale(socialSpring, socialSpring);
          drawInstagramIcon(
            canvas,
            -scaledSocialSize / 2,
            -scaledSocialSize / 2,
            scaledSocialSize,
            "#38bdf8",
          );
          canvas.restore();
        }
        return;
      }

      // 8. VIBRANT GRADIENT
      if (outroStyle === "vibrant-gradient") {
        drawLinearGradientRect(canvas, width, height, ["#020024", "#15093b"], "180deg");
        drawRoundedBox(canvas, s(40), s(40), width - s(80), height - s(80), s(30), {
          borderColor: "#a855f7",
          borderWidth: s(4),
          opacity: textOpacity,
          glowColor: "rgba(168, 85, 247, 0.7)",
          glowBlur: s(40),
        });

        const innerW = width - s(140);
        const heading = makeParagraph({
          text: "THANKS FOR\nWATCHING",
          fontSize: s(48),
          color: "#FFFFFF",
          fontWeight: 900,
          letterSpacing: s(2),
          lineHeight: 1.2,
          maxWidth: innerW,
          opacity: textOpacity,
          glowColor: "#e879f9",
          glowBlur: s(20),
        });
        const logoH = s(250 * outroData.logoScaleMultiplier);
        const follow = makeParagraph({
          text: `FOLLOW\n${socialHandle}`,
          fontSize: scaledSocialSize,
          color: "#FFFFFF",
          fontWeight: 900,
          lineHeight: 1.25,
          maxWidth: innerW,
          glowColor: "#a855f7",
          glowBlur: s(20),
        });
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "#e2e8f0",
          fontWeight: 500,
          lineHeight: 1.5,
          maxWidth: innerW,
          opacity: textOpacity,
        });

        const totalH =
          (heading ? heading.height + s(50) : 0) +
          logoH +
          (follow ? s(50) + follow.height + s(30) : s(30)) +
          (contactPara ? contactPara.height : 0);
        let curY = (height - totalH) / 2 + stackOffsetY;

        if (heading) {
          paintCenteredPara(heading, width / 2, curY, innerW, {
            translateY: textTranslatePx,
          });
          curY += heading.height + s(50);
          heading.dispose();
        }
        drawLogoAt(width / 2, curY, {
          size: 250,
          rounded: 125,
          bg: "rgba(255,255,255,0.05)",
          borderColor: "#a855f7",
          borderWidth: 2,
        });
        curY += logoH;
        if (follow) {
          curY += s(50);
          paintCenteredPara(follow, width / 2, curY, innerW, {
            scale: socialSpring,
          });
          curY += follow.height + s(30);
          follow.dispose();
        } else {
          curY += s(30);
        }
        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, innerW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          contactPara.dispose();
        }
        return;
      }

      // 9. MINIMALIST LIGHT
      if (outroStyle === "minimalist-light") {
        drawFillRect(canvas, 0, 0, width, height, "#fafafa");
        drawRoundedBox(canvas, s(40), s(40), width - s(80), height - s(80), 0, {
          borderColor: "#111111",
          borderWidth: s(1),
          opacity: textOpacity,
        });

        const innerW = width - s(140);
        const heading = makeParagraph({
          text: "THANK YOU\nFOR WATCHING",
          fontSize: s(45),
          color: "#111111",
          fontWeight: 400,
          letterSpacing: s(1),
          lineHeight: 1.25,
          maxWidth: innerW,
          opacity: textOpacity,
          fontFamilies: WEB_FONT_PRESETS.georgia,
        });
        const logoH = s(230 * outroData.logoScaleMultiplier);
        const follow = makeParagraph({
          text: `FOLLOW\n${socialHandle}`,
          fontSize: scaledSocialSize,
          color: "#111111",
          fontWeight: 400,
          letterSpacing: s(2),
          lineHeight: 1.3,
          maxWidth: innerW,
          fontFamilies: WEB_FONT_PRESETS.inter,
        });
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "#555555",
          fontWeight: 500,
          lineHeight: 1.5,
          maxWidth: innerW,
          opacity: textOpacity,
        });

        const totalH =
          (heading ? heading.height + s(60) : 0) +
          logoH +
          (follow ? s(60) + follow.height + s(20) : s(20)) +
          scaledSocialSize +
          (contactPara ? s(50) + contactPara.height : 0);
        let curY = (height - totalH) / 2 + stackOffsetY;

        if (heading) {
          paintCenteredPara(heading, width / 2, curY, innerW, {
            translateY: textTranslatePx,
          });
          curY += heading.height + s(60);
          heading.dispose();
        }
        drawLogoAt(width / 2, curY, { size: 230, rounded: 0, bg: "transparent" });
        curY += logoH;
        if (follow) {
          curY += s(60);
          paintCenteredPara(follow, width / 2, curY, innerW, {
            scale: socialSpring,
          });
          curY += follow.height + s(20);
          follow.dispose();
        } else {
          curY += s(20);
        }
        if (socialSpring > 0.005) {
          canvas.save();
          canvas.translate(width / 2, curY + scaledSocialSize / 2);
          canvas.scale(socialSpring, socialSpring);
          drawInstagramIcon(
            canvas,
            -scaledSocialSize / 2,
            -scaledSocialSize / 2,
            scaledSocialSize,
            "#111111",
          );
          canvas.restore();
        }
        curY += scaledSocialSize + s(50);
        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, innerW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          contactPara.dispose();
        }
        return;
      }

      // 10. CUSTOM COLOR
      if (outroStyle === "custom-color") {
        const bgColor = /^#[0-9A-Fa-f]{6}$/.test(outroData.customBgColor)
          ? outroData.customBgColor
          : "#4f46e5";
        drawFillRect(canvas, 0, 0, width, height, bgColor);

        const gap = s(40);
        const logoH = s(320 * outroData.logoScaleMultiplier);
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "#FFFFFF",
          fontWeight: 500,
          lineHeight: 1.5,
          maxWidth: maxTextW,
          opacity: textOpacity,
        });
        const badgeMeas = buildSocialBadgeMeasurements(s(40), s(20), s(15), "#FFFFFF", 700);
        const totalH =
          logoH +
          (contactPara ? gap + contactPara.height : 0) +
          gap +
          badgeMeas.totalH;
        let curY = (height - totalH) / 2 + stackOffsetY;

        drawLogoAt(width / 2, curY, {
          size: 320,
          rounded: 40,
          bg: "rgba(255,255,255,0.1)",
          borderColor: "rgba(255,255,255,0.3)",
          borderWidth: 2,
        });
        curY += logoH + gap;

        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, maxTextW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          curY += contactPara.height + gap;
          contactPara.dispose();
        }
        badgeMeas.label?.dispose();

        drawSocialRowOrPill(width / 2, curY, {
          color: "#FFFFFF",
          weight: 700,
          gap: s(15),
          padX: s(40),
          padY: s(20),
          bg: "rgba(0,0,0,0.2)",
          radius: s(100),
        });
        return;
      }

      // 11. GRADIENT PRESET
      if (outroStyle === "gradient-preset") {
        const colors = OUTRO_GRADIENTS[outroData.gradientIndex] ?? OUTRO_GRADIENTS[0];
        drawLinearGradientRect(canvas, width, height, colors, "135deg");

        const gap = s(40);
        const logoH = s(320 * outroData.logoScaleMultiplier);
        const contactPara = makeParagraph({
          text: contactText,
          fontSize: scaledContactSize,
          color: "#FFFFFF",
          fontWeight: 500,
          lineHeight: 1.5,
          maxWidth: maxTextW,
          opacity: textOpacity,
        });
        const badgeMeas = buildSocialBadgeMeasurements(s(40), s(20), s(15), "#FFFFFF", 700);
        const totalH =
          logoH +
          (contactPara ? gap + contactPara.height : 0) +
          gap +
          badgeMeas.totalH;
        let curY = (height - totalH) / 2 + stackOffsetY;

        drawLogoAt(width / 2, curY, { size: 320, rounded: 160, bg: "#FFFFFF" });
        curY += logoH + gap;

        if (contactPara) {
          paintCenteredPara(contactPara, width / 2, curY, maxTextW, {
            translateY: textTranslatePx,
            scale: textScale,
          });
          curY += contactPara.height + gap;
          contactPara.dispose();
        }
        badgeMeas.label?.dispose();

        drawSocialRowOrPill(width / 2, curY, {
          color: "#FFFFFF",
          weight: 700,
          gap: s(15),
          padX: s(40),
          padY: s(20),
          bg: "rgba(255,255,255,0.25)",
          radius: s(100),
          shadowColor: "rgba(0,0,0,0.1)",
          shadowDy: s(10),
          shadowBlur: s(30),
        });
        return;
      }

      // 12. MINIMAL (default fallback matching web OutroCard)
      drawFillRect(canvas, 0, 0, width, height, "#ffffff");
      const innerW = width - s(160);
      const gap = s(40);
      const logoH = s(250 * outroData.logoScaleMultiplier);
      const contactPara = makeParagraph({
        text: contactText,
        fontSize: scaledContactSize,
        color: "#334155",
        fontWeight: 500,
        lineHeight: 1.5,
        maxWidth: innerW,
        opacity: textOpacity,
      });
      const badgeMeas = buildSocialBadgeMeasurements(
        0,
        0,
        s(15),
        "#0f172a",
        600,
        s(1),
      );
      const socialBlockH = s(40) + badgeMeas.totalH;
      const totalH =
        logoH +
        (contactPara ? gap + contactPara.height : 0) +
        gap +
        socialBlockH;
      let curY = (height - totalH) / 2 + stackOffsetY;

      drawLogoAt(width / 2, curY, { size: 250, rounded: 30, bg: "#f8fafc" });
      curY += logoH + gap;

      if (contactPara) {
        paintCenteredPara(contactPara, width / 2, curY, innerW, {
          translateY: textTranslatePx,
          scale: textScale,
        });
        curY += contactPara.height + gap;
        contactPara.dispose();
      }
      badgeMeas.label?.dispose();

      // Top divider border (80% width, 1px #e2e8f0)
      drawFillRect(canvas, width * 0.1, curY, width * 0.8, s(1), "#e2e8f0", textOpacity);
      drawSocialRowOrPill(width / 2, curY + s(40), {
        color: "#0f172a",
        weight: 600,
        letterSpacing: s(1),
        gap: s(15),
      });
    } finally {
      if (didSaveLayer) {
        canvas.restore();
      }
    }
  } finally {
    canvas.restore();
  }
}
