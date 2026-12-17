import { Skia } from "@shopify/react-native-skia";

export async function loadSkiaImage(uri: string) {
  const cleanUri = uri.replace(/(?:#|%23)(?:video|image)$/i, "");
  const response = await fetch(cleanUri);

  if (!response.ok) {
    throw new Error(
      `Failed to load media: ${response.status} - ${cleanUri}`
    );
  }

  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const data = Skia.Data.fromBytes(bytes);
  const image = Skia.Image.MakeImageFromEncoded(data);

  if (!image) {
    throw new Error(`Unable to decode image: ${cleanUri}`);
  }

  return image;
}
