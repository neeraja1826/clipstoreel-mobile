import {
  requireNativeViewManager,
  requireOptionalNativeModule,
} from "expo-modules-core";
import type { ComponentType } from "react";
import type { StyleProp, ViewStyle } from "react-native";

export type VideoAudioSegment = {
  uri: string;
  startTimeUs: number;
  endTimeUs: number;
  sourceStartTimeUs?: number;
  sourceEndTimeUs?: number;
};

type MyModuleType = {
  testConnection(): Promise<string>;
  openVideoFrameSession(options: { uri: string }): Promise<string>;
  extractVideoFrame(options: {
    sessionId: string;
    timeUs: number;
    outputPath: string;
    maxWidth: number;
    maxHeight: number;
  }): Promise<string>;
  closeVideoFrameSession(sessionId: string): Promise<void>;
  encodeVideo(options: {
    jobId: string;
    framePaths: string[];
    audioPath: string | null;
    videoAudioSegments: VideoAudioSegment[];
    audioSampleRate: number;
    audioChannels: number;
    audioBitrate: number;
    musicVolume: number;
    videoAudioVolume: number;
    limiterThreshold: number;
    duckingWindowMs: number;
    duckingReleaseMs: number;
    outputPath: string;
    width: number;
    height: number;
    fps: number;
    bitrate: number;
    iFrameIntervalSeconds: number;
  }): Promise<{
    outputPath: string;
    codec: "avc" | "hevc";
    mimeType: string;
    width: number;
    height: number;
    fps: number;
    bitrate: number;
  }>;
  cancelExport(jobId: string): Promise<void>;
  addListener(
    eventName: "onExportProgress",
    listener: (event: {
      jobId: string;
      frame: number;
      totalFrames: number;
      progress: number;
    }) => void,
  ): { remove(): void };
};

const VideoExport = requireOptionalNativeModule<MyModuleType>("MyModule");

export type FilteredVideoViewProps = {
  uri: string;
  playing: boolean;
  muted: boolean;
  seekPositionSeconds: number;
  seekToken: string;
  trimStartSeconds?: number;
  trimEndSeconds?: number | null;
  filterMatrix: number[];
  clipPath?: {
    type: "polygon" | "rect" | "circle";
    points?: number[][];
    inset?: {
      top: number;
      right: number;
      bottom: number;
      left: number;
    };
    radius?: number;
    cx?: number;
    cy?: number;
  } | null;
  objectPosition?: number[];
  filterType?: string;
  blur: number;
  opacity: number;
  flashColor?: string | null;
  flashOpacity: number;
  endFadeOpacity: number;
  frameWidth: number;
  frameHeight: number;
  framedCardConfig?: {
    horizontalPaddingRatio: number;
    verticalPaddingRatio: number;
    cornerRadiusPerReferenceWidth: number;
    borderWidthPerReferenceWidth: number;
    backdropBlurPerReferenceWidth: number;
    backdropBrightness: number;
    backdropScale: number;
    borderColor: string;
  } | null;
  wipeProgress?: number | null;
  cellRect: number[];
  style?: StyleProp<ViewStyle>;
  onVideoReady?: () => void;
  onVideoError?: (event: { nativeEvent?: { message?: string } }) => void;
};

export const FilteredVideoView: ComponentType<FilteredVideoViewProps> | null =
  VideoExport
    ? requireNativeViewManager<FilteredVideoViewProps>(
        "MyModule",
        "FilteredVideoView",
      )
    : null;

export function getVideoExport(): MyModuleType {
  if (!VideoExport) {
    throw new Error(
      "Native video export is unavailable. Rebuild the app with the custom Expo module.",
    );
  }

  return VideoExport;
}