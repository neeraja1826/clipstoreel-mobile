import {
  BlendMode,
  ClipOp,
  PaintStyle,
  Skia,
  TextAlign,
  TextDirection,
  TextHeightBehavior,
  TileMode,
  FilterMode,
  MipmapMode,
  type SkImage,
  type SkParagraph,
} from "@shopify/react-native-skia";
import {
  evaluateNumericTrack,
  getTextDirection,
  type AnyTemplateSpec,
  type LayerClipPath,
  type LayerSpecV2,
  type TemplateSpecV2,
  TEMPLATE_SPEC_V2_RENDERING,
  evaluateClipPath,
} from "./templateSpecV2";
import { EXPORT_CONTRACT } from "../constants/exportProfiles";
import { getSkiaFontProvider, parseCssFontFamilies } from "./skiaFonts";

type SkiaCanvas = ReturnType<
  NonNullable<ReturnType<typeof Skia.Surface.MakeOffscreen>>["getCanvas"]
>;

type DrawLayerFrameOptions = {
  spec: TemplateSpecV2;
  frame: number;
  images: (SkImage | null)[];
  videoImages: Map<string, SkImage>;
  overlayImages: Map<string, SkImage>;
  textValues: Record<string, string>;
  showWatermark?: boolean;
};

const fontManager = Skia.FontMgr.System();

function isVideoUrl(url: string): boolean {
  return /(?:#|%23)video$/i.test(url) ||
    /\.(mp4|webm|mov|m4v)(\?|#|%23|$)/i.test(url);
}

export function getLayerClipPath(
  clip: LayerClipPath | undefined,
  localFrame: number,
  width: number,
  height: number,
) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }

  const selected = evaluateClipPath(clip, localFrame);
  if (!selected) return null;

  if (selected.type === "polygon") {
    if (!selected.points.length) return null;
    const polygonPath = `M ${selected.points
      .map(([x, y]) => `${(x / 100) * width} ${(y / 100) * height}`)
      .join(" L ")} Z`;
    return Skia.Path.MakeFromSVGString(polygonPath);
  }

  if (selected.type === "rect") {
    const inset = selected.inset;
    const rectX = (inset.left / 100) * width;
    const rectY = (inset.top / 100) * height;
    const rectWidth = width * (1 - (inset.left + inset.right) / 100);
    const rectHeight = height * (1 - (inset.top + inset.bottom) / 100);
    if (!Number.isFinite(rectWidth) || !Number.isFinite(rectHeight) || rectWidth <= 0 || rectHeight <= 0) {
      return null;
    }
    return Skia.Path.MakeFromSVGString(
      `M ${rectX} ${rectY} H ${rectX + rectWidth} V ${rectY + rectHeight} H ${rectX} Z`,
    );
  }

  const radius = (selected.radius / 100) *
    Math.min(width, height);
  if (!Number.isFinite(radius) || radius <= 0) return null;
  const cx = (selected.cx / 100) * width;
  const cy = (selected.cy / 100) * height;
  return Skia.Path.MakeFromSVGString(
    `M ${cx - radius} ${cy} a ${radius} ${radius} 0 1 0 ${radius * 2} 0 a ${radius} ${radius} 0 1 0 ${-radius * 2} 0`,
  );
}

function colorMatrix(
  saturation: number,
  brightness: number,
  contrast: number,
): number[] {
  const offset = 0.5 * (1 - contrast);
  const red = 0.2126;
  const green = 0.7152;
  const blue = 0.0722;
  const inv = 1 - saturation;
  return [
    (inv * red + saturation) * contrast * brightness,
    inv * green * contrast * brightness,
    inv * blue * contrast * brightness,
    0,
    offset,
    inv * red * contrast * brightness,
    (inv * green + saturation) * contrast * brightness,
    inv * blue * contrast * brightness,
    0,
    offset,
    inv * red * contrast * brightness,
    inv * green * contrast * brightness,
    (inv * blue + saturation) * contrast * brightness,
    0,
    offset,
    0, 0, 0, 1, 0,
  ];
}

export function getLayerFilterMatrix(
  layer: LayerSpecV2,
  localFrame: number,
): number[] {
  return colorMatrix(
    evaluateNumericTrack(layer.filter?.saturation, localFrame, TEMPLATE_SPEC_V2_RENDERING.defaults.saturation),
    evaluateNumericTrack(layer.filter?.brightness, localFrame, TEMPLATE_SPEC_V2_RENDERING.defaults.brightness),
    evaluateNumericTrack(layer.filter?.contrast, localFrame, TEMPLATE_SPEC_V2_RENDERING.defaults.contrast),
  );
}

function getBlendMode(mode: LayerSpecV2["blendMode"]) {
  switch (mode) {
    case "screen":
      return BlendMode.Screen;
    case "multiply":
      return BlendMode.Multiply;
    case "overlay":
      return BlendMode.Overlay;
    case "lighten":
      return BlendMode.Lighten;
    default:
      return BlendMode.SrcOver;
  }
}

function drawImageCover(
  canvas: SkiaCanvas,
  image: SkImage,
  width: number,
  height: number,
  paint: ReturnType<typeof Skia.Paint>,
  objectPosition = "center center",
) {
  const imageWidth = image.width();
  const imageHeight = image.height();
  const sourceRatio = imageWidth / imageHeight;
  const targetRatio = width / height;
  let sourceX = 0;
  let sourceY = 0;
  let sourceWidth = imageWidth;
  let sourceHeight = imageHeight;
  if (sourceRatio > targetRatio) {
    sourceWidth = imageHeight * targetRatio;
  } else {
    sourceHeight = imageWidth / targetRatio;
  }
  const [horizontal = "center", vertical = "center"] = objectPosition.split(/\s+/);
  const getAlignment = (value: string) => {
    if (value === "left" || value === "top") return 0;
    if (value === "right" || value === "bottom") return 1;
    if (value === "center") return 0.5;
    if (value.endsWith("%")) {
      const percent = Number(value.slice(0, -1));
      return Number.isFinite(percent) ? Math.max(0, Math.min(1, percent / 100)) : 0.5;
    }
    return 0.5;
  };
  sourceX = (imageWidth - sourceWidth) * getAlignment(horizontal);
  sourceY = (imageHeight - sourceHeight) * getAlignment(vertical);
  canvas.drawImageRectOptions(
    image,
    Skia.XYWHRect(sourceX, sourceY, sourceWidth, sourceHeight),
    Skia.XYWHRect(0, 0, width, height),
    FilterMode.Linear,
    MipmapMode.Linear,
    paint,
  );
}

function resolveText(
  layer: Extract<LayerSpecV2, { type: "text" }>,
  textValues: Record<string, string>,
) {
  const candidate = layer.textKey ? textValues[layer.textKey] : undefined;
  const text = typeof candidate === "string" ? candidate : layer.defaultText;
  if (layer.textTransform === "uppercase") return text.toUpperCase();
  if (layer.textTransform === "lowercase") return text.toLowerCase();
  return text;
}

function safeSkiaColor(value: string, fallback = "#FFFFFF") {
  try {
    return Skia.Color(value);
  } catch {
    return Skia.Color(fallback);
  }
}

export function createTextParagraph(
  layer: Extract<LayerSpecV2, { type: "text" }>,
  text: string,
  width: number,
  pixelScale: number,
  paintStyle: PaintStyle,
  color: string,
  opacity: number,
  paint?: ReturnType<typeof Skia.Paint>,
  includeShadow = false,
): SkParagraph {
  const defaults = TEMPLATE_SPEC_V2_RENDERING.defaults;
  const safePixelScale = Number.isFinite(pixelScale) && pixelScale > 0 ? pixelScale : 1;
  const fontSize = Math.max(
    1,
    (layer.fontSize ?? defaults.fontSize) * safePixelScale,
  );
  const lineHeight =
    (layer.lineHeight ?? defaults.textLineHeight);
  const paragraphStyle = {
    textAlign:
      layer.align === "left"
        ? TextAlign.Left
        : layer.align === "right"
          ? TextAlign.Right
          : TextAlign.Center,
    textDirection: getTextDirection(text) === "rtl"
      ? TextDirection.RTL
      : TextDirection.LTR,
    heightMultiplier: lineHeight,
    textHeightBehavior: TextHeightBehavior.DisableAll,
  };
  const builder = Skia.ParagraphBuilder.Make(
    paragraphStyle,
    getSkiaFontProvider(),
  );
  const paragraphPaint = paint ?? Skia.Paint();
  try {
    paragraphPaint.setStyle(paintStyle);
    paragraphPaint.setColor(safeSkiaColor(color, defaults.textColor));
    paragraphPaint.setAlphaf(Math.max(0, Math.min(1, opacity)));
    if (paintStyle === PaintStyle.Stroke) {
      paragraphPaint.setStrokeWidth(
        Math.max(0, (layer.strokeWidth ?? 0) * safePixelScale),
      );
    }
    const fontFamilies =
      parseCssFontFamilies(layer.fontFamily) ?? [
        "Impact",
        "Montserrat",
        "Anton",
        "sans-serif",
      ];
    const shadowBlurRadius = includeShadow && layer.shadowColor && layer.shadowBlur
      ? (layer.shadowBlur * safePixelScale) / 2
      : 0;
    builder.pushStyle(
      {
        fontFamilies,
        fontSize,
        fontStyle: {
          weight: layer.fontWeight ?? defaults.fontWeight,
        },
        letterSpacing: (layer.letterSpacing ?? 0) * safePixelScale,
        heightMultiplier: lineHeight,
        shadows: layer.shadowColor && shadowBlurRadius > 0 && Number.isFinite(shadowBlurRadius)
          ? [{
              color: safeSkiaColor(layer.shadowColor, "#000000"),
              blurRadius: shadowBlurRadius,
            }]
          : undefined,
      },
      paragraphPaint,
    );
    builder.addText(text);
    const paragraph = builder.build();
    paragraph.layout(100000);
    paragraph.layout(Math.ceil(paragraph.getLongestLine()) + 2);
    return paragraph;
  } finally {
    if (!paint) paragraphPaint.dispose();
  }
}

function drawLayer(
  canvas: SkiaCanvas,
  layer: LayerSpecV2,
  frame: number,
  spec: TemplateSpecV2,
  images: (SkImage | null)[],
  videoImages: Map<string, SkImage>,
  overlayImages: Map<string, SkImage>,
  textValues: Record<string, string>,
) {
  if (frame < layer.startFrame || frame >= layer.endFrame) return;
  const localFrame = frame - layer.startFrame;
  const defaults = TEMPLATE_SPEC_V2_RENDERING.defaults;
  const pixelScale = spec.width / TEMPLATE_SPEC_V2_RENDERING.referenceWidth;
  const transform = layer.transform ?? {};
  const x = (evaluateNumericTrack(transform.x, localFrame, defaults.x) / 100) * spec.width;
  const y = (evaluateNumericTrack(transform.y, localFrame, defaults.y) / 100) * spec.height;
  const width = (evaluateNumericTrack(transform.width, localFrame, defaults.width) / 100) * spec.width;
  const height = (evaluateNumericTrack(transform.height, localFrame, defaults.height) / 100) * spec.height;
  const scale = evaluateNumericTrack(transform.scale, localFrame, defaults.scale);
  const rotation = evaluateNumericTrack(transform.rotation, localFrame, defaults.rotation);
  const opacity = Math.max(0, Math.min(1, evaluateNumericTrack(transform.opacity, localFrame, defaults.opacity)));
  if (width <= 0 || height <= 0 || opacity === 0) return;

  const clip = getLayerClipPath(layer.clipPath, localFrame, width, height);
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setAlphaf(opacity);
  paint.setBlendMode(getBlendMode(layer.blendMode));
  const blur = Math.max(0, evaluateNumericTrack(layer.filter?.blur, localFrame, defaults.blur) * pixelScale);
  const blurFilter = blur > 0
    ? Skia.ImageFilter.MakeBlur(blur, blur, TileMode.Decal, null)
    : null;
  if (blurFilter) paint.setImageFilter(blurFilter);
  const matrix = getLayerFilterMatrix(layer, localFrame);
  const colorFilter = Skia.ColorFilter.MakeMatrix(matrix);
  paint.setColorFilter(colorFilter);
  let shader: ReturnType<typeof Skia.Shader.MakeLinearGradient> | null = null;

  canvas.save();
  try {
    canvas.translate(x + width / 2, y + height / 2);
    canvas.rotate(rotation, 0, 0);
    canvas.scale(scale, scale);
    canvas.translate(-width / 2, -height / 2);
    if (clip) canvas.clipPath(clip, ClipOp.Intersect, true);
    const radius = Math.max(0, evaluateNumericTrack(transform.borderRadius, localFrame, defaults.borderRadius) * pixelScale);
    // Shapes draw their own corners so a blur can spread past them
    if (radius > 0 && layer.type !== "shape") {
      canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, width, height), radius, radius), ClipOp.Intersect, true);
    }

    if (layer.type === "media") {
      const mediaScale = evaluateNumericTrack(layer.mediaScale, localFrame, defaults.mediaScale);
      const offsetX = (evaluateNumericTrack(layer.mediaOffsetX, localFrame, defaults.mediaOffsetX) / 100) * width;
      const offsetY = (evaluateNumericTrack(layer.mediaOffsetY, localFrame, defaults.mediaOffsetY) / 100) * height;
      const image = videoImages.get(layer.id) ?? images[layer.slotIndex];
      if (image) {
        canvas.save();
        canvas.translate(width / 2 + offsetX, height / 2 + offsetY);
        canvas.scale(mediaScale, mediaScale);
        canvas.translate(-width / 2, -height / 2);
        drawImageCover(canvas, image, width, height, paint, layer.objectPosition);
        canvas.restore();
      }
    } else if (layer.type === "overlay") {
      const image = overlayImages.get(layer.id);
      if (image) drawImageCover(canvas, image, width, height, paint);
    } else if (layer.type === "shape") {
      const rect = Skia.XYWHRect(0, 0, width, height);
      if (layer.shadowColor && layer.shadowBlur) {
        const shadowPaint = Skia.Paint();
        shadowPaint.setAntiAlias(true);
        shadowPaint.setAlphaf(opacity);
        shadowPaint.setColor(safeSkiaColor(layer.shadowColor, "#000000"));
        const shadowFilter = Skia.ImageFilter.MakeBlur(
          (layer.shadowBlur * pixelScale) / 2,
          (layer.shadowBlur * pixelScale) / 2,
          TileMode.Decal,
          null,
        );
        if (shadowFilter) shadowPaint.setImageFilter(shadowFilter);
        canvas.drawRRect(Skia.RRectXY(rect, Math.min(radius, width / 2), Math.min(radius, height / 2)), shadowPaint);
        shadowPaint.dispose();
        shadowFilter?.dispose();
      }
      if (layer.gradient && layer.gradient.stops.length >= 2) {
        const radians = ((layer.gradient.angle ?? defaults.gradientAngle) * Math.PI) / 180;
        // CSS linear-gradient line length
        const half = (Math.abs(width * Math.sin(radians)) + Math.abs(height * Math.cos(radians))) / 2;
        const dx = Math.sin(radians) * half;
        const dy = -Math.cos(radians) * half;
        shader = Skia.Shader.MakeLinearGradient(
          { x: width / 2 - dx, y: height / 2 - dy },
          { x: width / 2 + dx, y: height / 2 + dy },
          layer.gradient.stops.map((stop) => safeSkiaColor(stop.color, "#000000")),
          layer.gradient.stops.map((stop) => stop.offset),
          TileMode.Clamp,
        );
        paint.setShader(shader);
      } else {
        paint.setColor(safeSkiaColor(
          layer.gradient?.stops[0]?.color ?? layer.fill ?? defaults.shapeFill,
          "#00000000",
        ));
      }
      canvas.drawRRect(Skia.RRectXY(rect, Math.min(radius, width / 2), Math.min(radius, height / 2)), paint);
    } else {
      const text = resolveText(layer, textValues);
      if (text) {
        const createParagraphPaint = () => {
          const paragraphPaint = Skia.Paint();
          paragraphPaint.setAntiAlias(true);
          paragraphPaint.setBlendMode(getBlendMode(layer.blendMode));
          paragraphPaint.setColorFilter(colorFilter);
          if (blurFilter) paragraphPaint.setImageFilter(blurFilter);
          return paragraphPaint;
        };
        const drawParagraph = (
          paragraph: SkParagraph,
          paragraphPaint: ReturnType<typeof Skia.Paint>,
        ) => {
          const anchor = layer.align === "left" ? 0 : layer.align === "right" ? 1 : 0.5;
          paragraph.paint(canvas, (width - paragraph.getMaxWidth()) * anchor, (height - paragraph.getHeight()) / 2);
          paragraph.dispose();
          paragraphPaint.dispose();
        };
        const fillPaint = createParagraphPaint();
        const fillParagraph = createTextParagraph(
          layer,
          text,
          width,
          pixelScale,
          PaintStyle.Fill,
          layer.color ?? defaults.textColor,
          opacity,
          fillPaint,
          true,
        );
        drawParagraph(fillParagraph, fillPaint);
        if (layer.strokeWidth && layer.strokeWidth > 0) {
          const strokePaint = createParagraphPaint();
          const strokeParagraph = createTextParagraph(
            layer,
            text,
            width,
            pixelScale,
            PaintStyle.Stroke,
            layer.strokeColor ?? defaults.textColor,
            opacity,
            strokePaint,
          );
          drawParagraph(strokeParagraph, strokePaint);
        }
      }
    }

  } finally {
    canvas.restore();
    paint.dispose();
    blurFilter?.dispose();
    colorFilter.dispose();
    shader?.dispose();
    clip?.dispose();
  }
}

export function drawLayerTemplateFrame(
  canvas: SkiaCanvas,
  {
    spec,
    frame,
    images,
    videoImages,
    overlayImages,
    textValues,
    showWatermark = false,
  }: DrawLayerFrameOptions,
) {
  canvas.clear(safeSkiaColor(
    spec.backgroundColor ?? TEMPLATE_SPEC_V2_RENDERING.defaults.backgroundColor,
    TEMPLATE_SPEC_V2_RENDERING.defaults.backgroundColor,
  ));
  const layers = [...spec.layers].sort(
    (left, right) => (left.zIndex ?? 0) - (right.zIndex ?? 0),
  );
  layers.forEach((layer) =>
    drawLayer(
      canvas,
      layer,
      frame,
      spec,
      images,
      videoImages,
      overlayImages,
      textValues,
    ),
  );

  const fadeFrames = spec.endFadeOutFrames ?? 0;
  if (fadeFrames > 0) {
    const alpha = Math.max(
      0,
      Math.min(1, (frame - (spec.baseDurationFrames - fadeFrames)) / fadeFrames),
    );
    if (alpha > 0) {
      const fadePaint = Skia.Paint();
      fadePaint.setColor(Skia.Color("#000000"));
      fadePaint.setAlphaf(alpha);
      canvas.drawRect(Skia.XYWHRect(0, 0, spec.width, spec.height), fadePaint);
      fadePaint.dispose();
    }
  }
  if (showWatermark) {
    const watermark = EXPORT_CONTRACT.watermark.layout;
    const scaleX = spec.width / watermark.referenceWidth;
    const scaleY = spec.height / watermark.referenceHeight;
    const margin = watermark.margin * scaleX;
    const boxWidth = watermark.width * scaleX;
    const boxHeight = watermark.height * scaleY;
    const boxX = spec.width - margin - boxWidth;
    const background = Skia.Paint();
    background.setAntiAlias(true);
    background.setColor(Skia.Color(watermark.backgroundColor));
    background.setAlphaf(watermark.backgroundOpacity);
    canvas.drawRRect(
      Skia.RRectXY(
        Skia.XYWHRect(boxX, margin, boxWidth, boxHeight),
        watermark.cornerRadius * scaleX,
        watermark.cornerRadius * scaleX,
      ),
      background,
    );
    const titlePaint = Skia.Paint();
    titlePaint.setAntiAlias(true);
    titlePaint.setColor(Skia.Color(watermark.textColor));
    titlePaint.setAlphaf(watermark.titleOpacity);
    const titleTypeface = fontManager.matchFamilyStyle(
      "",
      { weight: watermark.titleFontWeight },
    );
    const titleFont = Skia.Font(
      titleTypeface,
      watermark.titleFontSize * scaleX,
    );
    let titleX = boxX + watermark.horizontalPadding * scaleX;
    for (const character of Array.from(EXPORT_CONTRACT.watermark.text)) {
      canvas.drawText(
        character,
        titleX,
        margin + watermark.titleBaseline * scaleY,
        titlePaint,
        titleFont,
      );
      titleX += titleFont.measureText(character).width +
        watermark.titleLetterSpacing * scaleX;
    }
    titlePaint.setAlphaf(watermark.subtitleOpacity);
    const subtitleTypeface = fontManager.matchFamilyStyle(
      "",
      { weight: watermark.subtitleFontWeight },
    );
    const subFont = Skia.Font(
      subtitleTypeface,
      watermark.subtitleFontSize * scaleX,
    );
    canvas.drawText(
      EXPORT_CONTRACT.website.replace(/^https?:\/\//, ""),
      boxX + watermark.horizontalPadding * scaleX,
      margin + watermark.subtitleBaseline * scaleY,
      titlePaint,
      subFont,
    );
    background.dispose();
    titlePaint.dispose();
    titleFont.dispose();
    subFont.dispose();
  }
}

export function isLayerOverlayVideo(layer: LayerSpecV2): boolean {
  return layer.type === "overlay" &&
    (layer.mediaKind === "video" || isVideoUrl(layer.src));
}

export function isLayerMediaVideo(
  layer: LayerSpecV2,
  mediaTypes: ("image" | "video")[],
): boolean {
  return layer.type === "media" && mediaTypes[layer.slotIndex] === "video";
}

