import type { BeatCutSpec, TemplateSpecV1 } from "../templateSpec";
import {
  buildCutsFromBeatFrames,
  buildDefaultPhotos,
  buildDefaultVideos,
  makeV1Template,
  type V1TemplateEntry,
} from "./v1Types";

// 1. tranquil-rush
const TRANQUIL_RUSH_BEATS = [
  0, 236, 241, 245, 250, 254, 259, 263, 268, 272, 277, 281, 286, 290, 295, 299,
  304, 308, 313, 317, 322, 326, 331, 335, 340, 344, 349, 353, 358, 362, 367,
  371, 376, 380, 385, 389, 394, 398,
];

const TRANQUIL_RUSH_TEMPLATE = makeV1Template({
  id: "tranquil-rush",
  title: "Tranquil Rush",
  subtitle: "Slow Intro to Hyper-Stutter",
  bpm: "105 BPM",
  category: "Cinematic",
  tag: "Slow to Fast",
  duration: "13.4s",
  cutsCount: 38,
  maxSlots: 12,
  mediaType: "mixed",
  requiredMediaLabel: "12 Photos",
  thumbnail: "/thumbnails/FTTranquil Rush.png",
  previewSnippet: "/a9.png",
  previewVideo: "/previews/FT Thumbnails/FTTranquil-rush.mp4",
  defaultMedia: buildDefaultPhotos("tranquil-rush", 12),
  audioName: "ReelAudio-9.mp3",
  badgeColor: "from-sky-500 via-blue-600 to-indigo-600",
  isFeatured: true,
  isTrending: false,
  featureVideo: {
    defaultVideoUrl: "/defaults/tranquil-rush/1.mp4",
    heading: "Intro / Feature Video (1 Clip)",
    replaceLabel: "Replace Video Clip",
    uploadLabel: "Upload Video Clip",
    accentColor: "teal",
  },
});

const TRANQUIL_RUSH_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "tranquil-rush",
  compositionId: "TranquilRushComposition",
  audioSrc: "/audio/ReelAudio-9.mp3",
  baseDurationFrames: 403,
  backgroundColor: "#000000",
  defaultFlashColor: "#FFFFFF",
  featureVideo: TRANQUIL_RUSH_TEMPLATE.featureVideo,
  cuts: buildCutsFromBeatFrames(TRANQUIL_RUSH_BEATS, 403, (start, end, idx) =>
    idx === 0
      ? {
          startFrame: start,
          endFrame: end,
          slotIndex: 0,
          usesFeatureVideo: true,
          motion: "static",
          scaleStart: 1.0,
          scaleEnd: 1.08,
          transitionIn: "cut",
        }
      : {
          startFrame: start,
          endFrame: end,
          slotIndex: (idx - 1) % 12,
          motion: "static",
          scaleStart: 1.03,
          scaleEnd: 1.0,
          transitionIn: idx % 2 === 1 ? "flash" : "cut",
          flashColor: "#FFFFFF",
          flashOpacity: idx % 2 === 1 ? 0.2 : 0,
          flashDurationFrames: 2,
          flashBlendScreen: true,
          brightnessStart: idx % 2 === 0 ? 0.85 : 1,
          brightnessEnd: idx % 2 === 0 ? 0.85 : 1,
        },
  ),
};

// 2. vibe-sync
const VIBE_SYNC_BEATS = [0, 66, 97, 127, 158, 191, 221, 254, 284];

const VIBE_SYNC_TEMPLATE = makeV1Template({
  id: "vibe-sync",
  title: "Vibe Sync",
  subtitle: "Cool Drift to Rhythm Snaps",
  bpm: "118 BPM",
  category: "Trends",
  tag: "Photo Vibe",
  duration: "10.5s",
  cutsCount: 9,
  maxSlots: 9,
  mediaType: "mixed",
  requiredMediaLabel: "9 Photos",
  thumbnail: "/thumbnails/FTVibe Sync.png",
  previewSnippet: "/a13.png",
  previewVideo: "/previews/FT Thumbnails/FTVibe-sync.mp4",
  defaultMedia: buildDefaultPhotos("vibe-sync", 9),
  audioName: "ReelAudio-13.mp3",
  badgeColor: "from-cyan-500 via-blue-500 to-indigo-600",
  isFeatured: true,
  isTrending: false,
  featureVideo: {
    defaultVideoUrl: "/v1.mp4",
    heading: "Feature Video (1 Clip)",
    replaceLabel: "Replace Video Clip",
    uploadLabel: "Upload Video Clip",
    accentColor: "violet",
  },
});

const VIBE_SYNC_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "vibe-sync",
  compositionId: "VibeSyncComposition",
  audioSrc: "/audio/ReelAudio-13.mp3",
  baseDurationFrames: 315,
  backgroundColor: "#000000",
  defaultFlashColor: "#FFFFFF",
  featureVideo: VIBE_SYNC_TEMPLATE.featureVideo,
  cuts: buildCutsFromBeatFrames(VIBE_SYNC_BEATS, 315, (start, end, idx) =>
    idx === 0
      ? {
          startFrame: start,
          endFrame: end,
          slotIndex: 0,
          usesFeatureVideo: true,
          motion: "slow-zoom-in",
          scaleStart: 1.0,
          scaleEnd: 1.15,
          transitionIn: "cut",
        }
      : {
          startFrame: start,
          endFrame: end,
          slotIndex: (idx - 1) % 9,
          motion: "punch-in",
          transitionIn: idx % 2 === 0 ? "flash" : "cut",
          flashColor: "#FFFFFF",
          flashOpacity: idx % 2 === 0 ? 0.3 : 0,
          flashDurationFrames: 5,
          flashBlendScreen: true,
          contrastStart: idx % 2 === 1 ? 1.3 : 1,
          contrastEnd: 1,
          contrastFrames: 10,
        },
  ),
};

// 3. retro-disco-shift
const RETRO_DISCO_BEATS = [
  0, 71, 98, 121, 133, 145, 169, 193, 215, 227, 239, 251, 263, 287, 311, 323,
  335, 359, 383, 407,
];

const RETRO_DISCO_TEMPLATE = makeV1Template({
  id: "retro-disco-shift",
  title: "Retro Disco Shift",
  subtitle: "Slow Intro to Disco Groove",
  bpm: "115 BPM",
  category: "Beat Sync",
  tag: "Dynamic Tempo",
  duration: "15.1s",
  cutsCount: 20,
  maxSlots: 10,
  mediaType: "photos",
  requiredMediaLabel: "10 Photos",
  thumbnail: "/thumbnails/FTRetro Disco Shift.png",
  previewSnippet: "/a10.png",
  previewVideo: "/previews/FT Thumbnails/FTRetro-disco-shift.mp4",
  defaultMedia: buildDefaultPhotos("retro-disco-shift", 10),
  audioName: "ReelAudio-10.mp3",
  badgeColor: "from-fuchsia-600 via-pink-600 to-orange-500",
  isFeatured: true,
  isTrending: false,
});

const RETRO_DISCO_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "retro-disco-shift",
  compositionId: "RetroDiscoShiftComposition",
  audioSrc: "/audio/ReelAudio-10.mp3",
  baseDurationFrames: 453,
  backgroundColor: "#000000",
  defaultFlashColor: "#FBCFE8",
  cuts: buildCutsFromBeatFrames(RETRO_DISCO_BEATS, 453, (start, end, idx) => {
    const dur = end - start;
    if (dur > 40) {
      return {
        startFrame: start,
        endFrame: end,
        slotIndex: idx % 10,
        motion: "slow-zoom-in",
        transitionIn: "cut",
      };
    }
    if (dur <= 15) {
      return {
        startFrame: start,
        endFrame: end,
        slotIndex: idx % 10,
        motion: "static",
        scaleStart: 1.06,
        scaleEnd: 1.0,
        transitionIn: idx % 2 === 0 ? "flash" : "cut",
        flashColor: "#FBCFE8",
        flashOpacity: idx % 2 === 0 ? 0.3 : 0,
        flashDurationFrames: 3,
        flashBlendScreen: true,
      };
    }
    return {
      startFrame: start,
      endFrame: end,
      slotIndex: idx % 10,
      motion: "punch-in",
      transitionIn: "cut",
      brightnessStart: 1.05,
      brightnessEnd: 0.95,
      brightnessFrames: dur,
    };
  }),
};

// 4. rapid-photo-dump
const RAPID_DUMP_BEATS = Array.from({ length: 32 }, (_, idx) =>
  Math.round(idx * 13.5),
);

const RAPID_DUMP_TEMPLATE = makeV1Template({
  id: "rapid-photo-dump",
  title: "Rapid Photo Dump",
  subtitle: "10-15 Rapid-Fire Photos",
  bpm: "133 BPM",
  category: "Trends",
  tag: "Photo Dump",
  duration: "14.4s",
  cutsCount: 32,
  maxSlots: 15,
  mediaType: "photos",
  requiredMediaLabel: "15 Photos",
  thumbnail: "/thumbnails/FTRapid Photo Dump.png",
  previewSnippet: "/a6.png",
  previewVideo: "/previews/FT Thumbnails/FTRapid-photo-dump.mp4",
  defaultMedia: buildDefaultPhotos("rapid-photo-dump", 15),
  audioName: "ReelAudio-6.mp3",
  badgeColor: "from-emerald-500 via-teal-500 to-cyan-500",
  isFeatured: true,
  isTrending: false,
});

const RAPID_DUMP_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "rapid-photo-dump",
  compositionId: "RapidPhotoDumpComposition",
  audioSrc: "/audio/ReelAudio-6.mp3",
  baseDurationFrames: 432,
  backgroundColor: "#000000",
  defaultFlashColor: "#FFFFFF",
  cuts: buildCutsFromBeatFrames(RAPID_DUMP_BEATS, 432, (start, end, idx) => ({
    startFrame: start,
    endFrame: end,
    slotIndex: idx % 15,
    motion: "punch-in",
    transitionIn: "flash",
    flashColor: "#FFFFFF",
    flashOpacity: 0.15,
    flashDurationFrames: 3,
    flashBlendScreen: true,
  })),
};

// 5. seamless-swap
const SEAMLESS_SWAP_BEATS = [
  0, 1, 2, 4, 5, 6, 8, 9, 11, 13, 15, 18, 21, 24, 33, 38, 45, 54, 71, 96, 135,
  159, 171, 185, 192, 197, 202, 211, 215, 218, 221, 223, 226, 228,
];

const SEAMLESS_SWAP_TEMPLATE = makeV1Template({
  id: "seamless-swap",
  title: "Seamless Morph & Swap",
  subtitle: "Interior & Spatial Morph",
  bpm: "132 BPM",
  category: "Beat Sync",
  tag: "Transient Synced",
  duration: "7.9s",
  cutsCount: 34,
  maxSlots: 10,
  mediaType: "photos",
  requiredMediaLabel: "10 Photos",
  thumbnail: "/thumbnails/FTSeamless-swap.png",
  previewSnippet: "/a1.png",
  previewVideo: "/previews/FT Thumbnails/FTSeamless-swap.mp4",
  defaultMedia: buildDefaultPhotos("seamless-swap", 10),
  audioName: "ReelAudio-1.mp3",
  badgeColor: "from-purple-600 to-indigo-600",
  isFeatured: true,
  isTrending: false,
});

const SEAMLESS_SWAP_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "seamless-swap",
  compositionId: "SeamlessSwapComposition",
  audioSrc: "/audio/ReelAudio-1.mp3",
  baseDurationFrames: 238,
  backgroundColor: "#000000",
  defaultFlashColor: "#FFFFFF",
  cuts: buildCutsFromBeatFrames(SEAMLESS_SWAP_BEATS, 238, (start, end, idx) => {
    const dur = end - start;
    if (dur <= 4) {
      return {
        startFrame: start,
        endFrame: end,
        slotIndex: idx % 10,
        motion: "static",
        scaleStart: 1.05,
        scaleEnd: 1.0,
        transitionIn: "flash",
        flashColor: "#FFFFFF",
        flashOpacity: 0.3,
        flashDurationFrames: 2,
      };
    }
    return {
      startFrame: start,
      endFrame: end,
      slotIndex: idx % 10,
      motion: dur >= 20 ? "slow-zoom-in" : "punch-in",
      transitionIn: idx === 0 ? "cut" : "optical-dissolve",
      flashColor: "#FFFFFF",
      flashOpacity: dur >= 20 ? 0.4 : 0.2,
      flashDurationFrames: dur >= 20 ? 3 : 2,
    };
  }),
};

// 6. groove-swap
const GROOVE_SWAP_BEATS = [0, 24, 51, 84, 95, 106, 151, 193, 217];

const GROOVE_SWAP_TEMPLATE = makeV1Template({
  id: "groove-swap",
  title: "110 BPM Groove Swap",
  subtitle: "Slap Bass Rhythmic Cuts",
  bpm: "110 BPM",
  category: "Beat Sync",
  tag: "Downbeat Synced",
  duration: "9.6s",
  cutsCount: 12,
  maxSlots: 12,
  mediaType: "photos",
  requiredMediaLabel: "12 Photos",
  thumbnail: "/thumbnails/FT110 BPM Groove Swap.png",
  previewSnippet: "/a2.png",
  previewVideo: "/previews/FT Thumbnails/FTGroove-swap.mp4",
  defaultMedia: buildDefaultPhotos("groove-swap", 12),
  audioName: "ReelAudio-2.mp3",
  badgeColor: "from-violet-600 to-purple-600",
  isFeatured: true,
  isTrending: false,
});

const GROOVE_SWAP_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "groove-swap",
  compositionId: "GrooveSwapComposition",
  audioSrc: "/audio/ReelAudio-2.mp3",
  baseDurationFrames: 241,
  backgroundColor: "#000000",
  defaultFlashColor: "#FFFFFF",
  cuts: buildCutsFromBeatFrames(GROOVE_SWAP_BEATS, 241, (start, end, idx) => ({
    startFrame: start,
    endFrame: end,
    slotIndex: idx % 12,
    motion: "punch-in",
    transitionIn: idx === 0 ? "flash" : "optical-dissolve",
    flashColor: "#FFFFFF",
    flashOpacity: 0.3,
    flashDurationFrames: 4,
  })),
};

// 7. speed-ramp-drift
const SPEED_RAMP_DRIFT_BEATS = [
  0, 50, 70, 84, 103, 123, 130, 137, 144, 156, 163, 170, 183, 190, 193, 197,
  200, 204, 213, 216, 220, 223, 227, 231, 234, 243, 246, 250, 253, 255, 257,
  259, 261, 263, 270, 272, 274, 276, 278, 280, 282, 284, 286, 288, 290, 292,
  294, 301, 303, 305, 307, 309, 311, 313, 315, 317, 319, 321,
];

const SPEED_RAMP_DRIFT_TEMPLATE = makeV1Template({
  id: "speed-ramp-drift",
  title: "Speed Ramp Drift",
  subtitle: "High-Energy Velocity Edits",
  bpm: "140 BPM",
  category: "Velocity",
  tag: "Speed Curve",
  duration: "11.0s",
  cutsCount: 58,
  maxSlots: 12,
  mediaType: "photos",
  requiredMediaLabel: "12 Photos",
  thumbnail: "/thumbnails/FTSpeed Ramp Drift.png",
  previewSnippet: "/a3.png",
  previewVideo: "/previews/FT Thumbnails/FTSpeed-ramp-drift.mp4",
  defaultMedia: buildDefaultPhotos("speed-ramp-drift", 12),
  audioName: "ReelAudio-3.mp3",
  badgeColor: "from-pink-600 via-rose-600 to-amber-500",
  isFeatured: true,
  isTrending: false,
});

const SPEED_RAMP_DRIFT_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "speed-ramp-drift",
  compositionId: "SpeedRampComposition",
  audioSrc: "/audio/ReelAudio-3.mp3",
  baseDurationFrames: 330,
  backgroundColor: "#000000",
  defaultFlashColor: "#FFFFFF",
  cuts: buildCutsFromBeatFrames(
    SPEED_RAMP_DRIFT_BEATS,
    330,
    (start, end, idx) => {
      const dur = end - start;
      if (dur <= 3) {
        return {
          startFrame: start,
          endFrame: end,
          slotIndex: idx % 12,
          motion: "static",
          scaleStart: 1.04,
          scaleEnd: 1.0,
          transitionIn: "flash",
          flashColor: "#FFFFFF",
          flashOpacity: 0.22,
          flashDurationFrames: 2,
        };
      }
      return {
        startFrame: start,
        endFrame: end,
        slotIndex: idx % 12,
        motion: dur >= 14 ? "slow-zoom-in" : "punch-in",
        transitionIn: idx === 0 ? "cut" : "optical-dissolve",
        flashColor: "#FFFFFF",
        flashOpacity: dur >= 14 ? 0.35 : 0.18,
        flashDurationFrames: dur >= 14 ? 3 : 2,
      };
    },
  ),
};

// 8. minimal-cinematic
const MINIMAL_CINEMATIC_BEATS = [
  0, 2, 14, 30, 42, 53, 69, 97, 108, 125, 136, 153, 165, 181, 192, 204, 220,
  232, 243,
];

const MINIMAL_CINEMATIC_TEMPLATE = makeV1Template({
  id: "minimal-cinematic",
  title: "Minimal Cinematic",
  subtitle: "Editorial Flow & Jib Drift",
  bpm: "95 BPM",
  category: "Cinematic",
  tag: "Slow Ambient",
  duration: "8.5s",
  cutsCount: 19,
  maxSlots: 10,
  mediaType: "photos",
  requiredMediaLabel: "10 Photos",
  thumbnail: "/thumbnails/FTMinimal Cinematic.png",
  previewSnippet: "/a4.png",
  previewVideo: "/previews/FT Thumbnails/FTMinimal-cinematic.mp4",
  defaultMedia: buildDefaultPhotos("minimal-cinematic", 10),
  audioName: "ReelAudio-4.mp3",
  badgeColor: "from-blue-600 via-indigo-600 to-cyan-500",
  isFeatured: true,
  isTrending: false,
});

const MINIMAL_CINEMATIC_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "minimal-cinematic",
  compositionId: "MinimalCinematicComposition",
  audioSrc: "/audio/ReelAudio-4.mp3",
  baseDurationFrames: 255,
  backgroundColor: "#000000",
  defaultFlashColor: "#FFFFFF",
  cuts: buildCutsFromBeatFrames(
    MINIMAL_CINEMATIC_BEATS,
    255,
    (start, end, idx) => {
      const dur = end - start;
      if (dur <= 2) {
        return {
          startFrame: start,
          endFrame: end,
          slotIndex: idx % 10,
          motion: "static",
          scaleStart: 1.03,
          scaleEnd: 1.03,
          transitionIn: "flash",
          flashColor: "#FFFFFF",
          flashOpacity: 0.25,
          flashDurationFrames: 2,
        };
      }
      if (dur >= 25) {
        return {
          startFrame: start,
          endFrame: end,
          slotIndex: idx % 10,
          motion: "tilt-up",
          scaleStart: 1.02,
          scaleEnd: 1.08,
          transitionIn: "optical-dissolve",
          flashColor: "#FFFFFF",
          flashOpacity: 0.3,
          flashDurationFrames: 3,
        };
      }
      return {
        startFrame: start,
        endFrame: end,
        slotIndex: idx % 10,
        motion: "punch-in",
        transitionIn: idx === 0 ? "cut" : "optical-dissolve",
        flashColor: "#FFFFFF",
        flashOpacity: 0.22,
        flashDurationFrames: 2,
      };
    },
  ),
};

// 9. snow-drop-winter
const SNOW_DROP_BEATS = [
  0, 8, 78, 84, 90, 96, 102, 128, 140, 151, 163, 175, 188, 200, 212, 236, 250,
];

const SNOW_DROP_TEMPLATE = makeV1Template({
  id: "snow-drop-winter",
  title: "Snow Drop Winter",
  subtitle: "Atmospheric Frost & Snap Drop",
  bpm: "128 BPM",
  category: "Cinematic",
  tag: "Winter Drop",
  duration: "8.9s",
  cutsCount: 17,
  maxSlots: 10,
  mediaType: "photos",
  requiredMediaLabel: "10 Photos",
  thumbnail: "/thumbnails/FTSnow Drop Winter.png",
  previewSnippet: "/a5.png",
  previewVideo: "/previews/FT Thumbnails/FTSnow-drop-winter.mp4",
  defaultMedia: buildDefaultPhotos("snow-drop-winter", 10),
  audioName: "ReelAudio-5.mp3",
  badgeColor: "from-cyan-600 via-blue-600 to-indigo-600",
  isFeatured: true,
  isTrending: false,
});

const SNOW_DROP_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "snow-drop-winter",
  compositionId: "SnowDropWinterComposition",
  audioSrc: "/audio/ReelAudio-5.mp3",
  baseDurationFrames: 268,
  backgroundColor: "#000000",
  defaultFlashColor: "#E0F2FE",
  cuts: buildCutsFromBeatFrames(SNOW_DROP_BEATS, 268, (start, end, idx) => {
    const dur = end - start;
    if (dur > 60) {
      return {
        startFrame: start,
        endFrame: end,
        slotIndex: idx % 10,
        motion: "tilt-up",
        scaleStart: 1.0,
        scaleEnd: 1.15,
        transitionIn: "cut",
      };
    }
    if (dur <= 8) {
      return {
        startFrame: start,
        endFrame: end,
        slotIndex: idx % 10,
        motion: "static",
        scaleStart: 1.06,
        scaleEnd: 1.0,
        transitionIn: "flash",
        flashColor: "#E0F2FE",
        flashOpacity: 0.35,
        flashDurationFrames: 2,
      };
    }
    return {
      startFrame: start,
      endFrame: end,
      slotIndex: idx % 10,
      motion: "punch-in",
      transitionIn: "optical-dissolve",
      flashColor: "#E0F2FE",
      flashOpacity: 0.3,
      flashDurationFrames: 3,
    };
  }),
};

// 10. mixed-media-flow
const MIXED_MEDIA_BEATS = [
  0, 21, 39, 57, 75, 93, 111, 129, 147, 219, 228, 237, 246, 255, 264, 273, 282,
  291, 300, 309, 318, 327, 336, 345, 354,
];

const MIXED_MEDIA_TEMPLATE = makeV1Template({
  id: "mixed-media-flow",
  title: "Mixed Media Flow",
  subtitle: "Upload Photos + 1 Core Video",
  bpm: "120 BPM",
  category: "Trends",
  tag: "Photo & Video",
  duration: "12.1s",
  cutsCount: 25,
  maxSlots: 24,
  mediaType: "mixed",
  requiredMediaLabel: "Photos + 1 Video",
  thumbnail: "/thumbnails/FTMixed Media Flow.png",
  previewSnippet: "/a7.png",
  previewVideo: "/previews/FT Thumbnails/FTMixed-media-flow.mp4",
  defaultMedia: buildDefaultPhotos("mixed-media-flow", 12),
  audioName: "ReelAudio-7.mp3",
  badgeColor: "from-orange-500 via-rose-500 to-pink-600",
  isFeatured: true,
  isTrending: false,
  featureVideo: {
    defaultVideoUrl: "/v1.mp4",
    heading: "Background Video (1 Clip)",
    replaceLabel: "Replace Background Video",
    uploadLabel: "Upload Background Video",
    accentColor: "indigo",
  },
});

const MIXED_MEDIA_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "mixed-media-flow",
  compositionId: "MixedMediaComposition",
  audioSrc: "/audio/ReelAudio-7.mp3",
  baseDurationFrames: 363,
  backgroundColor: "#000000",
  defaultFlashColor: "#FFFFFF",
  featureVideo: MIXED_MEDIA_TEMPLATE.featureVideo,
  cuts: buildCutsFromBeatFrames(MIXED_MEDIA_BEATS, 363, (start, end, idx) => {
    if (idx === 8) {
      return {
        startFrame: start,
        endFrame: end,
        slotIndex: 0,
        usesFeatureVideo: true,
        motion: "slow-zoom-in",
        scaleStart: 1.0,
        scaleEnd: 1.15,
        transitionIn: "cut",
      };
    }
    const photoIdx = idx < 8 ? idx : idx - 1;
    return idx < 8
      ? {
          startFrame: start,
          endFrame: end,
          slotIndex: photoIdx % 24,
          motion: "punch-in",
          transitionIn: "flash",
          flashColor: "#FFFFFF",
          flashOpacity: 0.15,
          flashDurationFrames: 3,
        }
      : {
          startFrame: start,
          endFrame: end,
          slotIndex: photoIdx % 24,
          motion: "static",
          scaleStart: 1.05,
          scaleEnd: 1.0,
          transitionIn: "flash",
          flashColor: "#FFFFFF",
          flashOpacity: 0.2,
          flashDurationFrames: 2,
        };
  }),
};

// 11. pendulum-flow
const PENDULUM_BEATS = [
  0, 72, 93, 114, 135, 156, 177, 198, 219, 240, 261, 282,
];

const PENDULUM_TEMPLATE = makeV1Template({
  id: "pendulum-flow",
  title: "Alternating Pendulum",
  subtitle: "1 Video + 11 Pendulum Photos",
  bpm: "125 BPM",
  category: "Trends",
  tag: "Pendulum Sway",
  duration: "10.1s",
  cutsCount: 12,
  maxSlots: 11,
  mediaType: "mixed",
  requiredMediaLabel: "11 Photos + 1 Video",
  thumbnail: "/thumbnails/FTAlternating Pendulum.png",
  previewSnippet: "/a8.png",
  previewVideo: "/previews/FT Thumbnails/FTPendulum-flow.mp4",
  defaultMedia: buildDefaultPhotos("pendulum-flow", 11),
  audioName: "ReelAudio-8.mp3",
  badgeColor: "from-teal-500 via-emerald-500 to-cyan-600",
  isFeatured: true,
  isTrending: false,
  featureVideo: {
    defaultVideoUrl: "/v1.mp4",
    heading: "Background Video (1 Clip)",
    replaceLabel: "Replace Background Video",
    uploadLabel: "Upload Background Video",
    accentColor: "indigo",
  },
});

const PENDULUM_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "pendulum-flow",
  compositionId: "PendulumFlowComposition",
  audioSrc: "/audio/ReelAudio-8.mp3",
  baseDurationFrames: 303,
  backgroundColor: "#000000",
  defaultFlashColor: "#FFFFFF",
  featureVideo: PENDULUM_TEMPLATE.featureVideo,
  cuts: buildCutsFromBeatFrames(PENDULUM_BEATS, 303, (start, end, idx) =>
    idx === 0
      ? {
          startFrame: start,
          endFrame: end,
          slotIndex: 0,
          usesFeatureVideo: true,
          motion: "slow-zoom-in",
          scaleStart: 1.0,
          scaleEnd: 1.15,
          transitionIn: "cut",
        }
      : {
          startFrame: start,
          endFrame: end,
          slotIndex: (idx - 1) % 11,
          motion: "pendulum",
          pendulumAngleDeg: idx % 2 === 0 ? 15 : -15,
          transformOrigin: "bottom",
          scaleStart: 1.18,
          scaleEnd: 1.05,
          transitionIn: "flash",
          flashColor: "#FFFFFF",
          flashOpacity: 0.25,
          flashDurationFrames: 4,
        },
  ),
};

// 12. serene-cinematic-drift
const SERENE_BEATS = [0, 58, 95, 132, 169, 205, 242, 278];

const SERENE_TEMPLATE = makeV1Template({
  id: "serene-cinematic-drift",
  title: "Serene Cinematic Drift",
  subtitle: "8 Soft Video Cross-Fades",
  bpm: "90 BPM",
  category: "Cinematic",
  tag: "Video Only",
  duration: "10.4s",
  cutsCount: 8,
  maxSlots: 8,
  mediaType: "videos",
  requiredMediaLabel: "8 Videos",
  thumbnail: "/thumbnails/FTSerene Cinematic Drift.png",
  previewSnippet: "/a11.png",
  previewVideo: "/previews/FT Thumbnails/FTSerene-cinematic-drift.mp4",
  defaultMedia: buildDefaultVideos("serene-cinematic-drift", 8),
  audioName: "ReelAudio-11.mp3",
  badgeColor: "from-cyan-600 via-sky-600 to-blue-700",
  isFeatured: true,
  isTrending: false,
});

const SERENE_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "serene-cinematic-drift",
  compositionId: "SereneCinematicComposition",
  audioSrc: "/audio/ReelAudio-11.mp3",
  baseDurationFrames: 312,
  backgroundColor: "#000000",
  cuts: buildCutsFromBeatFrames(SERENE_BEATS, 312, (start, end, idx): BeatCutSpec => ({
    startFrame: start,
    endFrame: end,
    slotIndex: idx % 8,
    extraSlotIndices: idx > 0 ? [(idx - 1) % 8] : undefined,
    crossfadeInFrames: idx > 0 ? 12 : 0,
    motion: "slow-zoom-in",
    scaleStart: 1.0,
    scaleEnd: 1.06,
    transitionIn: "cut",
  })),
};

// 13. grand-horizon-flow
const GRAND_HORIZON_BEATS = [
  0, 80, 110, 143, 173, 202, 231, 262, 291, 323, 354, 383, 413,
];

const GRAND_HORIZON_TEMPLATE = makeV1Template({
  id: "grand-horizon-flow",
  title: "Grand Horizon Flow",
  subtitle: "13 Cinematic Cross-Faded Clips",
  bpm: "85 BPM",
  category: "Cinematic",
  tag: "Video Only",
  duration: "14.7s",
  cutsCount: 13,
  maxSlots: 13,
  mediaType: "videos",
  requiredMediaLabel: "13 Videos",
  thumbnail: "/thumbnails/FTGrand Horizon Flow.png",
  previewSnippet: "/a12.png",
  previewVideo: "/previews/FT Thumbnails/FTGrand-horizon-flow.mp4",
  defaultMedia: buildDefaultVideos("grand-horizon-flow", 13),
  audioName: "ReelAudio-12.mp3",
  badgeColor: "from-amber-600 via-orange-500 to-rose-600",
  isFeatured: true,
  isTrending: false,
});

const GRAND_HORIZON_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "grand-horizon-flow",
  compositionId: "GrandHorizonFlowComposition",
  audioSrc: "/audio/ReelAudio-12.mp3",
  baseDurationFrames: 441,
  backgroundColor: "#000000",
  cuts: buildCutsFromBeatFrames(GRAND_HORIZON_BEATS, 441, (start, end, idx) => ({
    startFrame: start,
    endFrame: end,
    slotIndex: idx % 13,
    extraSlotIndices: idx > 0 ? [(idx - 1) % 13] : undefined,
    crossfadeInFrames: idx > 0 ? 12 : 0,
    motion: "slow-zoom-in",
    scaleStart: 1.0,
    scaleEnd: 1.07,
    transitionIn: "cut",
  })),
};

// 14. frostlight-flicker
const FROSTLIGHT_BEATS = [
  0, 4, 13, 21, 29, 46, 64, 80, 97, 115, 132, 149, 166, 183, 201, 218, 234, 252,
  269, 286,
];

const FROSTLIGHT_TEMPLATE = makeV1Template({
  id: "frostlight-flicker",
  title: "Frostlight Flicker",
  subtitle: "20 Warm Festive Snaps",
  bpm: "105 BPM",
  category: "Beat Sync",
  tag: "Golden Glow",
  duration: "10.1s",
  cutsCount: 20,
  maxSlots: 10,
  mediaType: "photos",
  requiredMediaLabel: "10 Photos",
  thumbnail: "/thumbnails/FTFrostlight Flicker.png",
  previewSnippet: "/a14.png",
  previewVideo: "/previews/FT Thumbnails/FTFrostlight-flicker.mp4",
  defaultMedia: buildDefaultPhotos("frostlight-flicker", 10),
  audioName: "ReelAudio-14.mp3",
  badgeColor: "from-amber-500 via-rose-500 to-red-500",
  isFeatured: true,
  isTrending: false,
});

const FROSTLIGHT_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "frostlight-flicker",
  compositionId: "FrostlightFlickerComposition",
  audioSrc: "/audio/ReelAudio-14.mp3",
  baseDurationFrames: 303,
  backgroundColor: "#000000",
  defaultFlashColor: "#fef08a",
  cuts: buildCutsFromBeatFrames(FROSTLIGHT_BEATS, 303, (start, end, idx) => {
    const dur = end - start;
    if (dur < 10) {
      return {
        startFrame: start,
        endFrame: end,
        slotIndex: idx % 10,
        motion: "static",
        scaleStart: 1.05,
        scaleEnd: 1.0,
        transitionIn: "flash",
        flashColor: "#fef08a",
        flashOpacity: 0.4,
        flashDurationFrames: 2,
      };
    }
    return {
      startFrame: start,
      endFrame: end,
      slotIndex: idx % 10,
      motion: "punch-in",
      transitionIn: "flash",
      flashColor: "#fef08a",
      flashOpacity: 0.25,
      flashDurationFrames: 6,
    };
  }),
};

// 15. chill-pulse
const CHILL_PULSE_BEATS = [
  0, 14, 27, 42, 55, 70, 83, 97, 111, 125, 138, 151, 165, 179, 192, 206,
];

const CHILL_PULSE_TEMPLATE = makeV1Template({
  id: "chill-pulse",
  title: "Chill Pulse",
  subtitle: "16 Smooth Groovy Beats",
  bpm: "110 BPM",
  category: "Trends",
  tag: "Calm Flow",
  duration: "7.2s",
  cutsCount: 16,
  maxSlots: 8,
  mediaType: "photos",
  requiredMediaLabel: "8 Photos",
  thumbnail: "/thumbnails/FTChill Pulse.png",
  previewSnippet: "/a15.png",
  previewVideo: "/previews/FT Thumbnails/FTChill-pulse.mp4",
  defaultMedia: buildDefaultPhotos("chill-pulse", 8),
  audioName: "ReelAudio-15.mp3",
  badgeColor: "from-teal-500 via-emerald-500 to-cyan-500",
  isFeatured: true,
  isTrending: false,
});

const CHILL_PULSE_SPEC: TemplateSpecV1 = {
  schemaVersion: 1,
  minEngineVersion: 1,
  fps: 30,
  width: 1080,
  height: 1920,
  id: "chill-pulse",
  compositionId: "ChillPulseComposition",
  audioSrc: "/audio/ReelAudio-15.mp3",
  baseDurationFrames: 217,
  backgroundColor: "#000000",
  cuts: buildCutsFromBeatFrames(CHILL_PULSE_BEATS, 217, (start, end, idx) => ({
    startFrame: start,
    endFrame: end,
    slotIndex: idx % 8,
    motion: "punch-in",
    scaleStart: 1.08,
    scaleEnd: 1.0,
    transitionIn: "cut",
  })),
};

export const FEATURED_V1_ENTRIES: V1TemplateEntry[] = [
  { template: TRANQUIL_RUSH_TEMPLATE, spec: TRANQUIL_RUSH_SPEC },
  { template: VIBE_SYNC_TEMPLATE, spec: VIBE_SYNC_SPEC },
  { template: RETRO_DISCO_TEMPLATE, spec: RETRO_DISCO_SPEC },
  { template: RAPID_DUMP_TEMPLATE, spec: RAPID_DUMP_SPEC },
  { template: SEAMLESS_SWAP_TEMPLATE, spec: SEAMLESS_SWAP_SPEC },
  { template: GROOVE_SWAP_TEMPLATE, spec: GROOVE_SWAP_SPEC },
  { template: SPEED_RAMP_DRIFT_TEMPLATE, spec: SPEED_RAMP_DRIFT_SPEC },
  { template: MINIMAL_CINEMATIC_TEMPLATE, spec: MINIMAL_CINEMATIC_SPEC },
  { template: SNOW_DROP_TEMPLATE, spec: SNOW_DROP_SPEC },
  { template: MIXED_MEDIA_TEMPLATE, spec: MIXED_MEDIA_SPEC },
  { template: PENDULUM_TEMPLATE, spec: PENDULUM_SPEC },
  { template: SERENE_TEMPLATE, spec: SERENE_SPEC },
  { template: GRAND_HORIZON_TEMPLATE, spec: GRAND_HORIZON_SPEC },
  { template: FROSTLIGHT_TEMPLATE, spec: FROSTLIGHT_SPEC },
  { template: CHILL_PULSE_TEMPLATE, spec: CHILL_PULSE_SPEC },
];
