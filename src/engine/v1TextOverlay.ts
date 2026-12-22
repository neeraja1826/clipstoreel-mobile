import {
  ClipOp,
  FontSlant,
  PaintStyle,
  Skia,
  TextAlign,
  TextDirection,
  type SkParagraph,
} from "@shopify/react-native-skia";
import type { BeatTextOverlaySpec, TemplateSpecV1 } from "./templateSpec";
import { getTextDirection } from "./templateSpecV2";
import { getSkiaFontProvider, WEB_FONT_PRESETS } from "./skiaFonts";
import {
  TEXT_ANIMATION,
  TEXT_OVERLAY_REFERENCE_WIDTH,
} from "../constants/textAnimation";

type SkiaCanvas = ReturnType<
  NonNullable<ReturnType<typeof Skia.Surface.MakeOffscreen>>["getCanvas"]
>;

type SpringConfig = { damping: number; stiffness: number; mass: number };

/** Layout metrics shared by the preview container styles and the exporter. */
export const V1_TEXT_OVERLAY_LAYOUT = {
  horizontalInsetRatio: 0.059,
  topRatio: 0.1145,
  bottomRatio: 0.151,
  centerOffset: -30,
  entranceTranslate: 34,
  impactStartScale: 1.55,
  defaultStartScale: 0.88,
  defaultAccent: "#10B981",
  glitchGhostAccent: "#EC4899",
} as const;

export function getSpringProgress(
  frame: number,
  fps: number,
  config: SpringConfig,
): number {
  const { damping, stiffness, mass } = config;
  const time = Math.max(0, frame) / fps;
  const naturalFrequency = Math.sqrt(stiffness / mass);
  const dampingRatio = damping / (2 * Math.sqrt(stiffness * mass));

  if (dampingRatio >= 1) {
    const decay = Math.exp(-naturalFrequency * time);
    return 1 - decay * (1 + naturalFrequency * time);
  }

  const root = Math.sqrt(1 - dampingRatio * dampingRatio);
  const dampedFrequency = naturalFrequency * root;
  const decay = Math.exp(-dampingRatio * naturalFrequency * time);
  const oscillation =
    Math.cos(dampedFrequency * time) +
    (dampingRatio / root) * Math.sin(dampedFrequency * time);

  return 1 - decay * oscillation;
}

export function resolveOverlayTexts(
  overlay: BeatTextOverlaySpec,
  textValues: Record<string, string>,
): { main: string; sub: string } {
  const main = (
    overlay.textKey
      ? (textValues[overlay.textKey] ?? overlay.defaultText)
      : overlay.defaultText
  ).trim();
  const sub = (
    overlay.subTextKey
      ? (textValues[overlay.subTextKey] ?? overlay.defaultSubText ?? "")
      : (overlay.defaultSubText ?? "")
  ).trim();
  return { main, sub };
}

export function getOverlayEnvelope(
  overlay: BeatTextOverlaySpec,
  frame: number,
  fps: number,
) {
  const duration = Math.max(1, overlay.endFrame - overlay.startFrame);
  const localFrame = frame - overlay.startFrame;
  const enter = getSpringProgress(
    localFrame,
    fps,
    TEXT_ANIMATION.entranceSpring,
  );
  const exitStart = Math.max(0, duration - TEXT_ANIMATION.exitFadeFrames);
  const exit =
    localFrame >= exitStart
      ? Math.max(
          0,
          1 - (localFrame - exitStart) / Math.max(1, duration - exitStart),
        )
      : 1;
  const isWordPop = overlay.style === "word-pop-spring";
  const isImpact = overlay.style === "impact-slam";
  const startScale = isImpact
    ? V1_TEXT_OVERLAY_LAYOUT.impactStartScale
    : V1_TEXT_OVERLAY_LAYOUT.defaultStartScale;
  const scale = isWordPop ? 1 : startScale + (1 - startScale) * enter;
  return {
    localFrame,
    enter,
    exit,
    scale: isWordPop ? scale * (0.95 + 0.05 * enter) : scale,
    translateY: isWordPop
      ? 0
      : V1_TEXT_OVERLAY_LAYOUT.entranceTranslate * (1 - enter),
  };
}

type ParagraphOptions = {
  text: string;
  size: number;
  weight: number;
  color: string;
  letterSpacing?: number;
  lineHeight: number;
  italic?: boolean;
  serif?: boolean;
  fontFamilies?: string[];
  shadow?: { color: string; dy: number; blur: number };
  align?: "left" | "center";
  maxWidth: number;
  unit: number;
};

function safeColor(value: string, fallback = "#FFFFFF") {
  try {
    return Skia.Color(value);
  } catch {
    return Skia.Color(fallback);
  }
}

function buildParagraph(options: ParagraphOptions): SkParagraph {
  const { unit } = options;
  const size = options.size * unit;
  const builder = Skia.ParagraphBuilder.Make(
    {
      textAlign: options.align === "left" ? TextAlign.Left : TextAlign.Center,
      textDirection:
        getTextDirection(options.text) === "rtl"
          ? TextDirection.RTL
          : TextDirection.LTR,
      heightMultiplier: options.lineHeight / options.size,
    },
    getSkiaFontProvider(),
  );
  builder.pushStyle({
    color: safeColor(options.color),
    fontSize: size,
    fontFamilies:
      options.fontFamilies ??
      (options.serif
        ? [...WEB_FONT_PRESETS["cormorant-italic"]]
        : [...WEB_FONT_PRESETS["syne-bold"]]),
    fontStyle: {
      weight: options.weight,
      slant: options.italic ? FontSlant.Italic : FontSlant.Upright,
    },
    letterSpacing: (options.letterSpacing ?? 0) * unit,
    heightMultiplier: options.lineHeight / options.size,
    shadows: options.shadow
      ? [
          {
            color: safeColor(options.shadow.color, "#000000"),
            offset: { x: 0, y: options.shadow.dy * unit },
            blurRadius: options.shadow.blur * unit,
          },
        ]
      : undefined,
  });
  builder.addText(options.text);
  const paragraph = builder.build();
  paragraph.layout(Math.max(1, options.maxWidth));
  return paragraph;
}

function withAlpha(color: string, alphaHex: string): string {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}${alphaHex}` : color;
}

function fillRRect(
  canvas: SkiaCanvas,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  color: string,
) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(safeColor(color));
  const r = Math.min(radius, Math.min(width, height) / 2);
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, width, height), r, r), paint);
  paint.dispose();
}

type Block = {
  width: number;
  height: number;
  draw: (canvas: SkiaCanvas, x: number, y: number) => void;
};

function buildSubtitlePill(
  text: string,
  accent: string,
  maxWidth: number,
  unit: number,
): Block {
  const paragraph = buildParagraph({
    text: text.toUpperCase(),
    size: 11,
    weight: 800,
    color: accent,
    fontFamilies: [...WEB_FONT_PRESETS["dm-sans"]],
    letterSpacing: 1.5,
    lineHeight: 13,
    maxWidth: maxWidth - 24 * unit,
    unit,
  });
  const width = paragraph.getLongestLine() + 24 * unit;
  const height = paragraph.getHeight() + 10 * unit;
  return {
    width,
    height,
    draw(canvas, x, y) {
      fillRRect(canvas, x, y, width, height, 20 * unit, "rgba(0,0,0,0.25)");
      paragraph.paint(canvas, x + 12 * unit, y + 5 * unit);
      paragraph.dispose();
    },
  };
}

function buildMainBlock(
  overlay: BeatTextOverlaySpec,
  main: string,
  sub: string,
  maxWidth: number,
  unit: number,
  localFrame: number,
  fps: number,
): Block {
  const accent = overlay.accentColor ?? V1_TEXT_OVERLAY_LAYOUT.defaultAccent;
  const style = overlay.style;
  const gap = (value: number) => value * unit;

  if (style === "lower-third") {
    const innerWidth = maxWidth - gap(4) - gap(28);
    const title = buildParagraph({
      text: main,
      size: 20,
      weight: 900,
      color: "#FFFFFF",
      lineHeight: 24,
      align: "left",
      maxWidth: innerWidth,
      unit,
    });
    const subtitle = sub
      ? buildParagraph({
          text: sub,
          size: 12,
          weight: 700,
          color: accent,
          fontFamilies: [...WEB_FONT_PRESETS["dm-sans"]],
          letterSpacing: 1,
          lineHeight: 14,
          align: "left",
          maxWidth: innerWidth,
          unit,
        })
      : null;
    const height =
      gap(24) + title.getHeight() + (subtitle ? gap(5) + subtitle.getHeight() : 0);
    return {
      width: maxWidth,
      height,
      draw(canvas, x, y) {
        canvas.save();
        canvas.clipRRect(
          Skia.RRectXY(Skia.XYWHRect(x, y, maxWidth, height), gap(10), gap(10)),
          ClipOp.Intersect,
          true,
        );
        fillRRect(canvas, x, y, maxWidth, height, 0, "rgba(5,8,16,0.78)");
        fillRRect(canvas, x, y, gap(4), height, 0, accent);
        canvas.restore();
        const textX = x + gap(4) + gap(14);
        title.paint(canvas, textX, y + gap(12));
        subtitle?.paint(canvas, textX, y + gap(12) + title.getHeight() + gap(5));
        title.dispose();
        subtitle?.dispose();
      },
    };
  }

  if (style === "minimal-pill") {
    const paragraph = buildParagraph({
      text: main.toUpperCase(),
      size: 17,
      weight: 900,
      color: "#FFFFFF",
      letterSpacing: 1.2,
      lineHeight: 20,
      maxWidth: maxWidth - gap(28) - gap(3),
      unit,
    });
    const width = paragraph.getLongestLine() + gap(28) + gap(3);
    const height = paragraph.getHeight() + gap(16) + gap(3);
    return {
      width,
      height,
      draw(canvas, x, y) {
        fillRRect(canvas, x, y, width, height, height, "rgba(9,13,22,0.78)");
        const border = Skia.Paint();
        border.setAntiAlias(true);
        border.setStyle(PaintStyle.Stroke);
        border.setStrokeWidth(gap(1.5));
        border.setColor(safeColor(accent));
        const inset = gap(0.75);
        const r = (Math.min(width, height) - inset * 2) / 2;
        canvas.drawRRect(
          Skia.RRectXY(
            Skia.XYWHRect(x + inset, y + inset, width - inset * 2, height - inset * 2),
            r,
            r,
          ),
          border,
        );
        border.dispose();
        paragraph.paint(canvas, x + gap(14) + gap(1.5), y + gap(8) + gap(1.5));
        paragraph.dispose();
      },
    };
  }

  const subtitle = sub ? buildSubtitlePill(sub, accent, maxWidth, unit) : null;
  const subtitleOffset = subtitle ? gap(8) : 0;
  const upper = main.toUpperCase();

  if (style === "word-pop-spring") {
    const words = upper.split(/\s+/).filter(Boolean);
    const paragraphs = words.map((word) =>
      buildParagraph({
        text: word,
        size: 27,
        weight: 900,
        color: "#FFFFFF",
        letterSpacing: -0.5,
        lineHeight: 31,
        shadow: { color: "rgba(0,0,0,0.85)", dy: 2, blur: 8 },
        maxWidth,
        unit,
      }),
    );
    const widths = paragraphs.map((p) => p.getLongestLine());
    const lines: number[][] = [];
    let current: number[] = [];
    let currentWidth = 0;
    widths.forEach((w, index) => {
      const next = current.length ? currentWidth + gap(5) + w : w;
      if (current.length && next > maxWidth) {
        lines.push(current);
        current = [index];
        currentWidth = w;
      } else {
        current.push(index);
        currentWidth = next;
      }
    });
    if (current.length) lines.push(current);
    const lineHeight = gap(31);
    const lineWidth = (line: number[]) =>
      line.reduce((sum, i) => sum + widths[i], 0) + gap(5) * (line.length - 1);
    const blockWidth = Math.max(0, ...lines.map(lineWidth));
    const textHeight = lines.length * lineHeight + gap(5) * Math.max(0, lines.length - 1);
    const width = Math.max(blockWidth, subtitle?.width ?? 0);
    const height = textHeight + subtitleOffset + (subtitle?.height ?? 0);
    return {
      width,
      height,
      draw(canvas, x, y) {
        lines.forEach((line, row) => {
          let cursor = x + (width - lineWidth(line)) / 2;
          const top = y + row * (lineHeight + gap(5));
          line.forEach((wordIndex) => {
            const progress = getSpringProgress(
              localFrame - wordIndex * TEXT_ANIMATION.wordDelayFrames,
              fps,
              TEXT_ANIMATION.wordPopSpring,
            );
            const cx = cursor + widths[wordIndex] / 2;
            const cy = top + lineHeight / 2;
            canvas.save();
            canvas.translate(cx, cy);
            canvas.scale(progress, progress);
            canvas.translate(-cx, -cy);
            paragraphs[wordIndex].paint(canvas, cursor, top);
            canvas.restore();
            cursor += widths[wordIndex] + gap(5);
          });
        });
        paragraphs.forEach((p) => p.dispose());
        subtitle?.draw(canvas, x + (width - subtitle.width) / 2, y + textHeight + subtitleOffset);
      },
    };
  }

  const isGlitch = style === "glitch-banner";
  const base = {
    text: upper,
    size: style === "impact-slam" ? 32 : 27,
    weight:
      style === "lyric-serif-italic" ? 500 : style === "cinematic-tracking" ? 700 : 900,
    letterSpacing: isGlitch ? 1.5 : style === "cinematic-tracking" ? 3 : -0.5,
    lineHeight: 31,
    serif: style === "lyric-serif-italic",
    italic: style === "lyric-serif-italic",
    fontFamilies:
      style === "lyric-serif-italic"
        ? [...WEB_FONT_PRESETS["cormorant-italic"]]
        : style === "cinematic-tracking"
          ? [...WEB_FONT_PRESETS["cinzel-cinema"]]
          : [...WEB_FONT_PRESETS["syne-bold"]],
    maxWidth,
    unit,
  };
  const mainParagraph = buildParagraph({
    ...base,
    color: "#FFFFFF",
    shadow: isGlitch
      ? { color: "rgba(0,0,0,0.85)", dy: 4, blur: 12 }
      : { color: withAlpha(accent, "99"), dy: 3, blur: 10 },
  });
  const ghosts = isGlitch
    ? [
        { color: accent, dx: -2 },
        { color: V1_TEXT_OVERLAY_LAYOUT.glitchGhostAccent, dx: 2 },
      ].map((ghost) => ({
        dx: ghost.dx * unit,
        paragraph: buildParagraph({ ...base, color: ghost.color }),
      }))
    : [];
  const textWidth = Math.min(maxWidth, mainParagraph.getLongestLine());
  const width = Math.max(textWidth, subtitle?.width ?? 0);
  const textHeight = mainParagraph.getHeight();
  const height = textHeight + subtitleOffset + (subtitle?.height ?? 0);
  return {
    width,
    height,
    draw(canvas, x, y) {
      const textX = x + (width - maxWidth) / 2;
      ghosts.forEach((ghost) => {
        ghost.paragraph.paint(canvas, textX + ghost.dx, y);
        ghost.paragraph.dispose();
      });
      mainParagraph.paint(canvas, textX, y);
      mainParagraph.dispose();
      subtitle?.draw(canvas, x + (width - subtitle.width) / 2, y + textHeight + subtitleOffset);
    },
  };
}

export function drawV1TextOverlays(
  canvas: SkiaCanvas,
  spec: TemplateSpecV1,
  frame: number,
  textValues: Record<string, string>,
) {
  const overlays = spec.textOverlays ?? [];
  if (!overlays.length) return;

  const unit = spec.width / TEXT_OVERLAY_REFERENCE_WIDTH;
  const maxWidth = spec.width * (1 - 2 * V1_TEXT_OVERLAY_LAYOUT.horizontalInsetRatio);

  for (const overlay of overlays) {
    if (frame < overlay.startFrame || frame >= overlay.endFrame) continue;
    const { main, sub } = resolveOverlayTexts(overlay, textValues);
    if (!main && !sub) continue;

    const envelope = getOverlayEnvelope(overlay, frame, spec.fps);
    const block = buildMainBlock(
      overlay,
      main,
      sub,
      maxWidth,
      unit,
      envelope.localFrame,
      spec.fps,
    );
    const x = (spec.width - block.width) / 2;
    const y =
      overlay.positionY === "top"
        ? spec.height * V1_TEXT_OVERLAY_LAYOUT.topRatio
        : overlay.positionY === "bottom"
          ? spec.height * (1 - V1_TEXT_OVERLAY_LAYOUT.bottomRatio) - block.height
          : spec.height * 0.5 + V1_TEXT_OVERLAY_LAYOUT.centerOffset * unit;

    const layerPaint = Skia.Paint();
    layerPaint.setAlphaf(Math.max(0, Math.min(1, envelope.exit)));
    canvas.saveLayer(layerPaint);
    try {
      const cx = spec.width / 2;
      const cy = y + block.height / 2;
      canvas.translate(0, envelope.translateY * unit);
      canvas.translate(cx, cy);
      canvas.scale(envelope.scale, envelope.scale);
      canvas.translate(-cx, -cy);
      block.draw(canvas, x, y);
    } finally {
      canvas.restore();
      layerPaint.dispose();
    }
  }
}
