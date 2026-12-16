import * as FileSystem from "expo-file-system/legacy";
import { getApiBaseUrl } from "../constants/apiConfig";

const VIDEO_FILE_EXTENSION =
  /\.(?:3g2|3gp|avi|m2ts|m4v|mkv|mov|mp4|mpeg|mpg|mts|ts|webm|wmv|m3u8)$/i;

export function resolveMediaUri(value: string | null | undefined): string | null {
  if (!value) return null;

  const mediaPath = value.replace(/(?:#|%23)video$/i, "");

  if (/^(https?:|file:|content:|data:)/i.test(mediaPath)) {
    return mediaPath;
  }

  const apiBaseUrl = getApiBaseUrl();

  const backendOrigin = new URL(apiBaseUrl).origin;

  return new URL(
    mediaPath,
    `${backendOrigin}/`,
  ).toString();
}

export function isVideoMedia(value: string | null | undefined): boolean {
  if (!value) return false;
  if (/(?:#|%23)video$/i.test(value)) return true;
  if (/^data:video\//i.test(value)) return true;

  const mediaPath = value
    .replace(/[?#].*$/, "")
    .replace(/%2e/gi, ".");

  return VIDEO_FILE_EXTENSION.test(mediaPath);
}

export async function normalizeLocalMediaUri(
  uri: string | null,
): Promise<string | null> {
  if (!uri || !uri.startsWith("content:")) return uri;

  const cacheDirectory = FileSystem.cacheDirectory;
  if (!cacheDirectory) {
    throw new Error("Cache storage is unavailable for this media file.");
  }

  const destination = `${cacheDirectory}media-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.jpg`;

  await FileSystem.copyAsync({
    from: uri,
    to: destination,
  });

  return destination;
}
