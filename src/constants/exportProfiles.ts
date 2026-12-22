export type ExportProfile = {
  id: "720p" | "1080p" | "2k" | "4k";
  label: string;
  description: string;
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  iFrameIntervalSeconds: number;
};

export const EXPORT_CONTRACT = {
  fps: 30,
  format: "mp4",
  audio: {
    codec: "aac",
    includeUnlessMuted: true,
    sampleRate: 48_000,
    channels: 2,
    bitrate: 128_000,
    defaultMusicVolume: 0.3,
    defaultVideoVolume: 1,
    limiterThreshold: 0.95,
    duckingWindowMs: 20,
    duckingReleaseMs: 240,
  },
  resolutions: {
    "720p": { width: 720, height: 1280 },
    "1080p": { width: 1080, height: 1920 },
    "2k": { width: 1440, height: 2560 },
    "4k": { width: 2160, height: 3840 },
  },
  watermark: {
    enabled: true,
    text: "Clips to Reel",
    layout: {
      referenceWidth: 1080,
      referenceHeight: 1920,
      margin: 12,
      width: 156,
      height: 48,
      cornerRadius: 8,
      horizontalPadding: 8,
      titleBaseline: 20,
      subtitleBaseline: 38,
      titleFontSize: 9.5,
      subtitleFontSize: 7.5,
      titleFontWeight: 900,
      subtitleFontWeight: 600,
      titleLetterSpacing: 0.3,
      backgroundColor: "#09090B",
      backgroundOpacity: 0.56,
      textColor: "#FFFFFF",
      titleOpacity: 0.92,
      subtitleOpacity: 0.72,
    },
  },
  website: "https://clipstoreel.com",
} as const;

/**
 * User-facing export quality levels. Each level maps to one of the encoder
 * profiles below, so sizes and bitrates stay defined in a single place.
 */
export const EXPORT_QUALITY_LEVELS = [
  {
    quality: "low",
    profile: "720p",
    label: "Low",
    description: "Fastest export • Smallest file",
  },
  {
    quality: "medium",
    profile: "1080p",
    label: "Medium",
    description: "Recommended for Instagram Reels",
  },
  {
    quality: "high",
    profile: "2k",
    label: "High",
    description: "Sharpest result • Slower, larger file",
  },
] as const;

export const ANDROID_EXPORT_CODEC_CONFIG = {
  preference: ["hevc", "avc"],
  container: "mp4",
  audioCodec: "aac",
} as const;

export const EXPORT_PROFILES: Record<ExportProfile["id"], ExportProfile> = {
  "720p": {
    id: "720p",
    label: "720p HD",
    description: "Faster render • Small file",
    width: 720,
    height: 1280,
    fps: 30,
    bitrate: 6_000_000,
    iFrameIntervalSeconds: 1,
  },
  "1080p": {
    id: "1080p",
    label: "1080p Full HD",
    description: "Instagram Reels recommended",
    width: 1080,
    height: 1920,
    fps: 30,
    bitrate: 12_000_000,
    iFrameIntervalSeconds: 1,
  },
  "2k": {
    id: "2k",
    label: "2K Ultra HD",
    description: "Sharper detail • Larger file",
    width: 1440,
    height: 2560,
    fps: 30,
    bitrate: 16_000_000,
    iFrameIntervalSeconds: 1,
  },
  "4k": {
    id: "4k",
    label: "4K Ultra HD",
    description: "Maximum detail • Heavy GPU",
    width: 2160,
    height: 3840,
    fps: 30,
    bitrate: 18_000_000,
    iFrameIntervalSeconds: 1,
  },
};

export function resolveExportProfile(
  width: number,
  height: number,
  fps: number,
): ExportProfile {
  const matching = Object.values(EXPORT_PROFILES).find(
    (profile) => profile.width === width && profile.height === height,
  );
  return matching ?? {
    id: "1080p",
    label: "1080p Full HD",
    description: "Instagram Reels recommended",
    width,
    height,
    fps,
    bitrate: Math.min(
      EXPORT_PROFILES["4k"].bitrate,
      Math.max(
        EXPORT_PROFILES["720p"].bitrate,
        Math.round(width * height * fps * 0.003),
      ),
    ),
    iFrameIntervalSeconds: 1,
  };
}
