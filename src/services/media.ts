import * as FileSystem from "expo-file-system/legacy";
import { getApiBaseUrl } from "../constants/apiConfig";

const VIDEO_FILE_EXTENSION =
  /\.(?:3g2|3gp|avi|m2ts|m4v|mkv|mov|mp4|mpeg|mpg|mts|ts|webm|wmv|m3u8)$/i;

const MEDIA_KIND_SUFFIX = /(?:#|%23)(?:video|image)$/i;

/**
 * Resolves a template media reference (absolute URL, local URI or backend
 * relative path) to something the player / Skia / native module can open.
 * The `#video` / `#image` kind markers are stripped.
 */
export function resolveMediaUri(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  const mediaPath = trimmed.replace(MEDIA_KIND_SUFFIX, "");
  if (!mediaPath) return null;

  if (/^(https?:|file:|content:|data:)/i.test(mediaPath)) {
    return /^https?:/i.test(mediaPath)
      ? mediaPath.replace(/ /g, "%20")
      : mediaPath;
  }

  // Avoid URL#origin: it is not reliably implemented by every React Native
  // URL polyfill, so derive the origin from the configured base URL directly.
  const originMatch = /^(https?:\/\/[^/?#]+)/i.exec(getApiBaseUrl());
  if (!originMatch) {
    throw new Error("EXPO_PUBLIC_API_BASE_URL must be an absolute http(s) URL.");
  }

  const cleanPath = mediaPath.replace(/^\/+/, "");
  const [pathOnly, queryPart] = cleanPath.split("?");
  const encodedPath = pathOnly
    .split("/")
    .map((seg) => {
      try {
        return encodeURIComponent(decodeURIComponent(seg));
      } catch {
        return encodeURIComponent(seg);
      }
    })
    .join("/");

  return `${originMatch[1]}/${encodedPath}${queryPart ? `?${queryPart}` : ""}`;
}

/** Same as resolveMediaUri but never throws; falls back to the input. */
export function resolveMediaUriSafe(
  value: string | null | undefined,
): string | null {
  try {
    return resolveMediaUri(value);
  } catch {
    return value?.trim() || null;
  }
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
  extension = "bin",
): Promise<string | null> {
  if (!uri || !uri.startsWith("content:")) return uri;

  const cacheDirectory = FileSystem.cacheDirectory;
  if (!cacheDirectory) {
    throw new Error("Cache storage is unavailable for this media file.");
  }

  const safeExtension = extension.replace(/[^a-z0-9]/gi, "") || "bin";
  const destination = `${cacheDirectory}media-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.${safeExtension}`;

  await FileSystem.copyAsync({
    from: uri,
    to: destination,
  });

  return destination;
}
