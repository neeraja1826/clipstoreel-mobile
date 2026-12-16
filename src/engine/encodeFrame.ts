import { ImageFormat, type SkImage } from "@shopify/react-native-skia";

export function encodeFrameToPng(image: SkImage): Uint8Array {
  const bytes = image.encodeToBytes(ImageFormat.PNG);

  if (!bytes || bytes.length === 0) {
    throw new Error("Failed to encode rendered frame");
  }

  return bytes;
}

export function encodeFrameToJpeg(image: SkImage): Uint8Array {
  const bytes = image.encodeToBytes(ImageFormat.JPEG);

  if (!bytes || bytes.length === 0) {
    throw new Error("Failed to encode rendered frame");
  }

  return bytes;
}
