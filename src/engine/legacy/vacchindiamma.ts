import {
  BlendMode,
  ClipOp,
  Skia,
  TileMode,
  type SkImage,
} from "@shopify/react-native-skia";
import { drawCutLightFx } from "../v1/v1SkiaPrimitives";
import { drawSceneTransitionFx } from "../v1/v1TransitionFx";

type SkiaCanvas = ReturnType<
  NonNullable<ReturnType<typeof Skia.Surface.MakeOffscreen>>["getCanvas"]
>;

const COLLAGE_END_FRAME = 264;
const SLIDE_CUTS = [264, 297, 330, 369, 507] as const;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function getVacchindiammaVideoFrames(frame: number) {
  if (frame < COLLAGE_END_FRAME) {
    return [0, 30, 60, 90]
      .flatMap((startFrame, slotIndex) =>
        frame >= startFrame
          ? [{ slotIndex, sourceFrame: frame - startFrame }]
          : [],
      );
  }

  const safeFrame = Math.min(frame, SLIDE_CUTS[4] - 1);
  let slideIndex = 0;
  while (slideIndex < 3 && safeFrame >= SLIDE_CUTS[slideIndex + 1]) {
    slideIndex += 1;
  }
  const previousSlotIndex = slideIndex === 0 ? 3 : slideIndex + 3;
  const previousSourceFrame =
    slideIndex === 0
      ? safeFrame - 90
      : SLIDE_CUTS[slideIndex] - SLIDE_CUTS[slideIndex - 1] - 1;
  return [
    { slotIndex: previousSlotIndex, sourceFrame: previousSourceFrame },
    {
      slotIndex: slideIndex + 4,
      sourceFrame: safeFrame - SLIDE_CUTS[slideIndex],
    },
  ];
}

function spring(frame: number, damping: number, stiffness: number, mass = 1) {
  if (frame <= 0) return 0;
  const time = frame / 30;
  const naturalFrequency = Math.sqrt(stiffness / mass);
  const dampingRatio = damping / (2 * Math.sqrt(stiffness * mass));
  const dampedFrequency =
    naturalFrequency * Math.sqrt(1 - dampingRatio * dampingRatio);
  return (
    1 -
    Math.exp(-dampingRatio * naturalFrequency * time) *
      (Math.cos(dampedFrequency * time) +
        ((dampingRatio * naturalFrequency) / dampedFrequency) *
          Math.sin(dampedFrequency * time))
  );
}

function drawCover(
  canvas: SkiaCanvas,
  image: SkImage | null | undefined,
  x: number,
  y: number,
  width: number,
  height: number,
  scale: number,
  opacity: number,
) {
  if (!image || opacity <= 0 || width <= 0 || height <= 0) return;
  const coverScale = Math.max(width / image.width(), height / image.height());
  const sourceWidth = width / coverScale;
  const sourceHeight = height / coverScale;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setAlphaf(clamp(opacity));

  canvas.save();
  canvas.clipRect(Skia.XYWHRect(x, y, width, height), ClipOp.Intersect, true);
  canvas.translate(x + width / 2, y + height / 2);
  canvas.scale(scale, scale);
  canvas.drawImageRectCubic(
    image,
    Skia.XYWHRect(
      (image.width() - sourceWidth) / 2,
      (image.height() - sourceHeight) / 2,
      sourceWidth,
      sourceHeight,
    ),
    Skia.XYWHRect(-width / 2, -height / 2, width, height),
    1 / 3,
    1 / 3,
    paint,
  );
  canvas.restore();
  paint.dispose();
}

function drawWash(
  canvas: SkiaCanvas,
  width: number,
  height: number,
  color: string,
  opacity: number,
) {
  if (opacity <= 0) return;
  const paint = Skia.Paint();
  paint.setColor(Skia.Color(color));
  paint.setAlphaf(clamp(opacity));
  paint.setBlendMode(BlendMode.Screen);
  canvas.drawRect(Skia.XYWHRect(0, 0, width, height), paint);
  paint.dispose();
}

function drawFlower(
  canvas: SkiaCanvas,
  flower: SkImage,
  frame: number,
  width: number,
  height: number,
) {
  const scale =
    spring(frame, 13, 120, 0.8) * (1 + Math.sin(frame * 0.08) * 0.025);
  const flowerWidth = 250 * (width / 1080);
  const flowerHeight = flowerWidth * (flower.height() / flower.width());
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  const shadow = Skia.ImageFilter.MakeDropShadow(
    0,
    10 * (width / 1080),
    14 * (width / 1080),
    14 * (width / 1080),
    Skia.Color("rgba(0,0,0,0.65)"),
    null,
  );
  if (shadow) paint.setImageFilter(shadow);

  canvas.save();
  canvas.translate(width / 2, height / 2);
  canvas.rotate(Math.sin(frame * 0.05) * 3.5, 0, 0);
  canvas.scale(scale, scale);
  canvas.drawImageRectCubic(
    flower,
    Skia.XYWHRect(0, 0, flower.width(), flower.height()),
    Skia.XYWHRect(
      -flowerWidth / 2,
      -flowerHeight / 2,
      flowerWidth,
      flowerHeight,
    ),
    1 / 3,
    1 / 3,
    paint,
  );
  canvas.restore();
  paint.dispose();
  shadow?.dispose();
}

export function drawVacchindiamma(
  canvas: SkiaCanvas,
  frame: number,
  images: (SkImage | null)[],
  width: number,
  height: number,
  flower: SkImage | null,
) {
  const photo = (index: number) => images[index] ?? null;
  canvas.clear(Skia.Color("#000000"));

  if (frame < COLLAGE_END_FRAME) {
    const starts = [0, 30, 60, 90];
    starts.forEach((start, index) => {
      if (frame < start) return;
      const drift =
        1.06 - 0.06 * clamp((frame - start) / (COLLAGE_END_FRAME - start));
      drawCover(
        canvas,
        photo(index),
        (index % 2) * (width / 2),
        Math.floor(index / 2) * (height / 2),
        width / 2,
        height / 2,
        drift,
        spring(frame - start, 15, 110),
      );
    });

    if (flower) drawFlower(canvas, flower, frame, width, height);

    const flash = clamp((frame - 255) / 9) * 0.85;
    if (flash > 0) {
      const radius = Math.hypot(width, height) / 2;
      const shader = Skia.Shader.MakeRadialGradient(
        { x: width / 2, y: height / 2 },
        radius,
        [
          "rgba(255,251,235,0.95)",
          "rgba(251,146,60,0.8)",
          "rgba(225,29,72,0.5)",
        ].map((color) => Skia.Color(color)),
        [0, 0.45, 1],
        TileMode.Clamp,
      );
      const paint = Skia.Paint();
      paint.setShader(shader);
      paint.setAlphaf(flash);
      paint.setBlendMode(BlendMode.Screen);
      canvas.drawRect(Skia.XYWHRect(0, 0, width, height), paint);
      paint.dispose();
      shader.dispose();
    }
    return;
  }

  let slideIndex = 0;
  while (slideIndex < 3 && frame >= SLIDE_CUTS[slideIndex + 1]) {
    slideIndex += 1;
  }
  const start = SLIDE_CUTS[slideIndex];
  const end = SLIDE_CUTS[slideIndex + 1];
  const localFrame = frame - start;
  const duration = end - start;
  const endFadeOut = clamp((507 - frame) / 17);
  if (endFadeOut <= 0.004) return;
  const scale = 1.08 - 0.05 * clamp(localFrame / duration);
  const phase = slideIndex * 2.1 + 0.5;
  const prevImg = photo(slideIndex === 0 ? 3 : slideIndex + 3);
  const activeImg = photo(slideIndex + 4);

  drawSceneTransitionFx(canvas, {
    fromImg: prevImg,
    toImg: activeImg,
    w: width,
    h: height,
    localFrame,
    durationInFrames: 14,
    preset: "optical-dissolve",
    targetScale: scale,
    gyroOffsetX: Math.sin(localFrame * 0.12 + phase) * 10,
    gyroOffsetY: Math.cos(localFrame * 0.1 + phase) * 8,
    gyroRotateDeg: Math.sin(localFrame * 0.09 + phase) * 0.7,
    opacity: endFadeOut,
  });

  drawCutLightFx(
    canvas,
    width,
    height,
    slideIndex % 2 === 0 ? "film-burn" : "golden-sunlight",
    localFrame,
    20,
    1.05 * endFadeOut,
  );
  if (slideIndex < 3) {
    drawWash(
      canvas,
      width,
      height,
      "#FB923C",
      0.6 * clamp((localFrame - duration + 5) / 5) * endFadeOut,
    );
  }
}
