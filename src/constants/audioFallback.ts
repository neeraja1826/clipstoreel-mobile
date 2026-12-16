export const AUDIO_FALLBACK = {
  sampleUrl:
    process.env.EXPO_PUBLIC_FALLBACK_AUDIO_URL ??
    "https://assets.mixkit.co/music/preview/mixkit-tech-house-vibes-130.mp3",
} as const;
