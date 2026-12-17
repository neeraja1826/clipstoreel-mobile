import {
  ClipOp,
  PaintStyle,
  Skia,
  TileMode,
  type SkImage,
} from "@shopify/react-native-skia";

import type { TemplateSpecV1 } from "./templateSpec";

import {
  getFrameState,
  getPreviousCutState,
} from "./frameMath";
import { getFilterMatrixForFrame } from "./filterMatrices";
import { FRAMED_CARD_STYLE } from "../constants/framedCard";
import { EXPORT_CONTRACT } from "../constants/exportProfiles";

import {
  getLayoutCells,
  type LayoutCell,
} from "./layout";

type DrawTemplateFrameOptions = {
  spec: TemplateSpecV1;
  frame: number;
  images: (SkImage | null)[];
  previousImages?: (SkImage | null)[];
  showWatermark?: boolean;
};

type SkiaCanvas = ReturnType<
  NonNullable<
    ReturnType<typeof Skia.Surface.MakeOffscreen>
  >["getCanvas"]
>;

const fontManager = Skia.FontMgr.System();

function drawImageCover(
  canvas: SkiaCanvas,
  image: SkImage,
  cell: LayoutCell,
  opacity = 1,
  blur = 0,
  filterMatrix?: number[],
) {
  const imageWidth = image.width();
  const imageHeight = image.height();

  const sourceRatio = imageWidth / imageHeight;
  const targetRatio = cell.width / cell.height;

  let sourceX = 0;
  let sourceY = 0;
  let sourceWidth = imageWidth;
  let sourceHeight = imageHeight;

  if (sourceRatio > targetRatio) {
    sourceWidth = imageHeight * targetRatio;
    sourceX = (imageWidth - sourceWidth) / 2;
  } else {
    sourceHeight = imageWidth / targetRatio;
    sourceY = (imageHeight - sourceHeight) / 2;
  }

  const paint = Skia.Paint();

  paint.setAntiAlias(true);
  paint.setAlphaf(Math.max(0, Math.min(1, opacity)));

  let blurFilter: ReturnType<
    typeof Skia.ImageFilter.MakeBlur
  > | null = null;

  if (blur > 0) {
    blurFilter = Skia.ImageFilter.MakeBlur(
      blur,
      blur,
      TileMode.Decal,
      null,
    );

    if (blurFilter) {
      paint.setImageFilter(blurFilter);
    }
  }

  let colorFilter: ReturnType<
    typeof Skia.ColorFilter.MakeMatrix
  > | null = null;

  if (filterMatrix) {
    colorFilter = Skia.ColorFilter.MakeMatrix(filterMatrix);
    paint.setColorFilter(colorFilter);
  }

  canvas.drawImageRect(
    image,
    Skia.XYWHRect(
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
    ),
    Skia.XYWHRect(
      cell.x,
      cell.y,
      cell.width,
      cell.height,
    ),
    paint,
  );

  paint.dispose();
  blurFilter?.dispose();
  colorFilter?.dispose();
}

function applyCutTransform(
  canvas: SkiaCanvas,
  cutState: {
    cut: {
      layout?: string;
    };
    motion: {
      translateX: number;
      translateY: number;
      rotateDeg: number;
      scale: number;
    };
    transition: {
      translateX: number;
      translateY: number;
      extraScale: number;
    };
  },
  width: number,
  height: number,
) {
  const { motion, transition } = cutState;
  const isFullLayout =
    (cutState.cut.layout ?? "full") === "full";

  canvas.translate(
    width / 2 +
      (isFullLayout ? motion.translateX : 0) +
      transition.translateX,
    height / 2 +
      (isFullLayout ? motion.translateY : 0) +
      transition.translateY,
  );

  if (isFullLayout) {
    canvas.rotate(motion.rotateDeg, 0, 0);
  }

  const scale =
    (isFullLayout ? motion.scale : 1) *
    transition.extraScale;

  canvas.scale(scale, scale);

  canvas.translate(
    -width / 2,
    -height / 2,
  );
}

function drawCutMedia(
  canvas: SkiaCanvas,
  images: (SkImage | null)[],
  cells: LayoutCell[],
  opacity: number,
  blur: number,
  filterMatrix?: number[],
) {
  for (const cell of cells) {
    const image = images[cell.slotIndex];

    if (!image) continue;

    drawImageCover(
      canvas,
      image,
      cell,
      opacity,
      blur,
      filterMatrix,
    );
  }
}

function drawFramedCard(
  canvas: SkiaCanvas,
  image: SkImage | null,
  width: number,
  height: number,
  opacity: number,
  transitionBlur: number,
  filterMatrix: number[],
  auraColor?: string,
) {
  if (!image) return;

  const paddingX = width * FRAMED_CARD_STYLE.horizontalPaddingRatio;
  const paddingY = height * FRAMED_CARD_STYLE.verticalPaddingRatio;
  const cardWidth = width - paddingX * 2;
  const cardHeight = height - paddingY * 2;
  const radius =
    width * FRAMED_CARD_STYLE.cornerRadiusPerReferenceWidth;
  const borderWidth =
    width * FRAMED_CARD_STYLE.borderWidthPerReferenceWidth;
  const backdropScale = FRAMED_CARD_STYLE.backdropScale;

  const backdropCell = {
    slotIndex: 0,
    x: (width * (1 - backdropScale)) / 2,
    y: (height * (1 - backdropScale)) / 2,
    width: width * backdropScale,
    height: height * backdropScale,
  };

  drawImageCover(
    canvas,
    image,
    backdropCell,
    opacity,
    Math.max(
      transitionBlur,
      width * FRAMED_CARD_STYLE.backdropBlurPerReferenceWidth,
    ),
    filterMatrix,
  );

  const dimPaint = Skia.Paint();
  dimPaint.setColor(Skia.Color("#000000"));
  dimPaint.setAlphaf(
    Math.max(
      0,
      Math.min(1, opacity * FRAMED_CARD_STYLE.backdropDimOpacity),
    ),
  );
  canvas.drawRect(Skia.XYWHRect(0, 0, width, height), dimPaint);
  dimPaint.dispose();

  const cardRect = Skia.XYWHRect(
    paddingX,
    paddingY,
    cardWidth,
    cardHeight,
  );
  const cardClip = Skia.Path.RRect(
    Skia.RRectXY(cardRect, radius, radius),
  );

  canvas.save();
  canvas.clipPath(cardClip, ClipOp.Intersect, true);
  drawImageCover(
    canvas,
    image,
    {
      slotIndex: 0,
      x: paddingX,
      y: paddingY,
      width: cardWidth,
      height: cardHeight,
    },
    opacity,
    transitionBlur,
    filterMatrix,
  );
  canvas.restore();

  const borderPaint = Skia.Paint();
  borderPaint.setAntiAlias(true);
  borderPaint.setStyle(PaintStyle.Stroke);
  borderPaint.setStrokeWidth(borderWidth);
  borderPaint.setAlphaf(Math.max(0, Math.min(1, opacity)));
  borderPaint.setColor(
    Skia.Color(auraColor ?? FRAMED_CARD_STYLE.borderColor),
  );
  canvas.drawPath(cardClip, borderPaint);
  borderPaint.dispose();
  cardClip.dispose();
}

export function drawTemplateFrame(
  canvas: SkiaCanvas,
  options: DrawTemplateFrameOptions,
) {
  const { spec, frame, images, showWatermark = false } = options;
  const previousImages = options.previousImages ?? images;

  const width = spec.width;
  const height = spec.height;

  if (width <= 0 || height <= 0) {
    throw new Error("Invalid template dimensions");
  }

  const state = getFrameState(spec, frame);

  canvas.clear(
    Skia.Color(
      state?.cut.layout === "framed-card"
        ? FRAMED_CARD_STYLE.backgroundColor
        : spec.backgroundColor || "#000000",
    ),
  );

  if (!state) return;

  const { cut, transition } = state;

  const layout = cut.layout ?? "full";

  /*
   * Draw the previous cut underneath diagonal wipe.
   */
  if (cut.transitionIn === "diagonal-wipe") {
    const previous = getPreviousCutState(
      spec,
      state.cutIndex,
    );

    if (previous) {
      const previousCells = getLayoutCells(
        previous.cut.layout ?? "full",
        previous.cut.slotIndex,
        previous.cut.extraSlotIndices ?? [],
        width,
        height,
      );

      canvas.save();

      applyCutTransform(
        canvas,
        previous,
        width,
        height,
      );

      drawCutMedia(
        canvas,
        previousImages,
        previousCells,
        previous.transition.opacity,
        previous.transition.blur,
        getFilterMatrixForFrame(
          previous.cut.filter,
          previous.localFrame,
          previous.duration,
        ),
      );

      canvas.restore();
    }
  }

  /*
   * Calculate current cut layout.
   */
  const cells = getLayoutCells(
    layout,
    cut.slotIndex,
    cut.extraSlotIndices ?? [],
    width,
    height,
  );

  canvas.save();

  /*
   * Apply diagonal wipe clipping.
   * Polygon matches the web CSS polygon.
   */
  if (cut.transitionIn === "diagonal-wipe") {
    const progress = Math.max(
      0,
      Math.min(150, transition.wipeProgress),
    );

    const x1 = (progress / 100) * width;
    const x2 = ((progress - 50) / 100) * width;
    const wipePath = Skia.Path.MakeFromSVGString(
      `M 0 0 L ${x1} 0 L ${x2} ${height} L 0 ${height} Z`,
    );

    if (wipePath) {
      canvas.clipPath(
        wipePath,
        ClipOp.Intersect,
        true,
      );
    }
  }

  /*
   * Apply motion and transition transforms.
   */
  applyCutTransform(
    canvas,
    state,
    width,
    height,
  );

  /*
   * Draw current cut with animated blur and opacity.
   */
  if (layout === "framed-card") {
    drawFramedCard(
      canvas,
      images[cut.slotIndex],
      width,
      height,
      transition.opacity,
      transition.blur,
      getFilterMatrixForFrame(
        cut.filter,
        state.localFrame,
        state.duration,
      ),
      cut.auraColor,
    );
  } else {
    drawCutMedia(
      canvas,
      images,
      cells,
      transition.opacity,
      transition.blur,
      getFilterMatrixForFrame(
        cut.filter,
        state.localFrame,
        state.duration,
      ),
    );
  }

  canvas.restore();

  /*
   * Flash overlay.
   */
  if (transition.flashOpacity > 0) {
    const paint = Skia.Paint();

    paint.setColor(
      Skia.Color(transition.flashColor),
    );

    paint.setAlphaf(
      Math.max(
        0,
        Math.min(1, transition.flashOpacity),
      ),
    );

    canvas.drawRect(
      Skia.XYWHRect(
        0,
        0,
        width,
        height,
      ),
      paint,
    );

    paint.dispose();
  }

  if (showWatermark) {
    const watermark = EXPORT_CONTRACT.watermark.layout;
    const scaleY = height / watermark.referenceHeight;
    const margin = width * watermark.margin / watermark.referenceWidth;
    const cardWidth = width * watermark.width / watermark.referenceWidth;
    const cardHeight = height * watermark.height / watermark.referenceHeight;
    const cardX = width - margin - cardWidth;
    const cardY = margin;
    const radius = width * watermark.cornerRadius / watermark.referenceWidth;
    const cardRect = Skia.XYWHRect(cardX, cardY, cardWidth, cardHeight);

    const cardPaint = Skia.Paint();
    cardPaint.setAntiAlias(true);
    cardPaint.setColor(Skia.Color(watermark.backgroundColor));
    cardPaint.setAlphaf(watermark.backgroundOpacity);
    canvas.drawRRect(Skia.RRectXY(cardRect, radius, radius), cardPaint);
    cardPaint.dispose();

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
      width * watermark.titleFontSize / watermark.referenceWidth,
    );
    let titleX = cardX + width * watermark.horizontalPadding / watermark.referenceWidth;
    for (const character of Array.from(EXPORT_CONTRACT.watermark.text)) {
      canvas.drawText(
        character,
        titleX,
        cardY + height * watermark.titleBaseline / watermark.referenceHeight,
        titlePaint,
        titleFont,
      );
      titleX += titleFont.measureText(character).width +
        width * watermark.titleLetterSpacing / watermark.referenceWidth;
    }

    const subPaint = Skia.Paint();
    subPaint.setAntiAlias(true);
    subPaint.setColor(Skia.Color(watermark.textColor));
    subPaint.setAlphaf(watermark.subtitleOpacity);
    const subtitleTypeface = fontManager.matchFamilyStyle(
      "",
      { weight: watermark.subtitleFontWeight },
    );
    const subFont = Skia.Font(
      subtitleTypeface,
      width * watermark.subtitleFontSize / watermark.referenceWidth,
    );
    canvas.drawText(
      EXPORT_CONTRACT.website.replace(/^https?:\/\//, ""),
      cardX + width * watermark.horizontalPadding / watermark.referenceWidth,
      cardY + height * watermark.subtitleBaseline / watermark.referenceHeight,
      subPaint,
      subFont,
    );

    titleFont.dispose();
    subFont.dispose();
    titlePaint.dispose();
    subPaint.dispose();
  }
}
