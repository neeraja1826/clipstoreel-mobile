import { getApiBaseUrl } from "../constants/apiConfig";

export function resolveMediaUrl(value?: string | null): string | null {
  if (!value) return null;

  // Remove the video marker for now.
  const cleanValue = value.replace(/#video$/, "");

  if (
    cleanValue.startsWith("http://") ||
    cleanValue.startsWith("https://") ||
    cleanValue.startsWith("file://") ||
    cleanValue.startsWith("data:")
  ) {
    return cleanValue;
  }

  let apiBaseUrl: string;
  try {
    apiBaseUrl = getApiBaseUrl();
  } catch {
    return null;
  }

  const origin = apiBaseUrl.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "");

  return `${origin}/${cleanValue.replace(/^\/+/, "")}`;
}
