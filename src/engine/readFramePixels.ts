import type { SkImage } from "@shopify/react-native-skia";

export function readFramePixels(image: SkImage) {
  const pixels = image.readPixels();

  if (!pixels || pixels.length === 0) {
    throw new Error("Unable to read frame pixels from Skia image");
  }

  const width = image.width();
  const height = image.height();

  console.log("FRAME PIXELS:", {
    width,
    height,
    pixelBytes: pixels.length,
    success: true,
  });

  return {
    width,
    height,
    pixels,
  };
}
