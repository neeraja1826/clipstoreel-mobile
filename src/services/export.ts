import * as MediaLibrary from "expo-media-library";
import * as FileSystem from "expo-file-system/legacy";
import { getVideoExport } from "../../modules/video-export/src";
import { createOffscreenFrameRenderer } from "../engine/offscreenFrameRenderer";
import { drawTemplateFrame } from "../engine/drawTemplateFrame";
import { encodeFrameToPng } from "../engine/encodeFrame";
import { loadSkiaImage } from "../engine/loadSkiaImage";
import type { TemplateSpecV1 } from "../engine/templateSpec";
import { getFrameState, getPreviousCutState } from "../engine/frameMath";
import { getLayoutCells } from "../engine/layout";
import { bytesToBase64 } from "../utils/base64";
import { apiRequest } from "./api";
import {
  EXPORT_CONTRACT,
  resolveExportProfile,
} from "../constants/exportProfiles";
import { normalizeLocalMediaUri } from "./media";
import type { MediaType, VideoTrimRange } from "../types/media";
import { getVideoSourceTimeSeconds } from "../features/editor/mediaTiming";

export type ExportAccess = {
  allowed: boolean;
  showWatermark: boolean;
  planTier: string;
  cleanCredits: number;
  watermarkedCredits: number;
  remainingCredits: number;
  isAdmin: boolean;
};

export async function checkExportAccess(templateId: string) {
  return apiRequest<ExportAccess>("/api/exports/check", {
    method: "POST",
    body: JSON.stringify({ templateId }),
  });
}

export async function consumeExportCredit(templateId: string) {
  return apiRequest<ExportAccess & { hadWatermark: boolean }>(
    "/api/exports/consume",
    {
      method: "POST",
      body: JSON.stringify({ templateId }),
    },
  );
}

export type ExportAudioSettings = {
  muteAudio?: boolean;
  muteMusic?: boolean;
  muteVideoAudio?: boolean;
  musicVolume?: number;
  videoAudioVolume?: number;
};

export type ExportResult = {
  fileName: string;
  codec: "avc" | "hevc";
  mimeType: string;
  width: number;
  height: number;
  fps: number;
  bitrate: number;
};

type ExportTemplateOptions = ExportAudioSettings & {
  templateId: string;
  title: string;
  spec: TemplateSpecV1;
  mediaUris: (string | null)[];
  mediaTypes: MediaType[];
  mediaTrimRanges?: (VideoTrimRange | null)[];
  onProgress?: (progress: number) => void;
  onJobCreated?: (jobId: string) => void;
};

export function cancelExport(jobId: string) {
  return getVideoExport().cancelExport(jobId);
}

export async function exportTemplate({
  templateId,
  title,
  spec,
  mediaUris,
  mediaTypes,
  mediaTrimRanges,
  muteVideoAudio = false,
  muteMusic = false,
  videoAudioVolume = EXPORT_CONTRACT.audio.defaultVideoVolume,
  musicVolume = EXPORT_CONTRACT.audio.defaultMusicVolume,
  muteAudio = false,
  onProgress,
  onJobCreated,
}: ExportTemplateOptions): Promise<ExportResult> {
  const VideoExport = getVideoExport();

  const permission = await MediaLibrary.requestPermissionsAsync(true);
  if (!permission.granted) {
    throw new Error("Media library permission is required to save the reel.");
  }

  const access = await checkExportAccess(templateId);
  if (!access.allowed) {
    throw new Error("Export access is unavailable.");
  }

  const outputFrameCount = Math.ceil(
    (spec.baseDurationFrames / spec.fps) * EXPORT_CONTRACT.fps,
  );
  if (!Number.isFinite(outputFrameCount) || outputFrameCount <= 0) {
    throw new Error("Template has an invalid frame rate or duration.");
  }

  const cacheDirectory = FileSystem.cacheDirectory;
  if (!cacheDirectory) throw new Error("Cache storage is unavailable.");

  const exportId = `${Date.now()}-${templateId}`;
  const jobId = `export-${exportId}`;
  onJobCreated?.(jobId);
  const frameDirectory = `${cacheDirectory}export-${exportId}/`;
  const outputPath =
    `${cacheDirectory}export-${exportId}.${EXPORT_CONTRACT.format}`;
  const audioPath =
    !muteAudio && !muteMusic && spec.audioSrc
      ? `${cacheDirectory}export-${exportId}.audio`
      : null;

  await FileSystem.makeDirectoryAsync(frameDirectory, { intermediates: true });

  const normalizedMediaUris = await Promise.all(
    mediaUris.map((uri) => normalizeLocalMediaUri(uri)),
  );

  const images = await Promise.all(
    normalizedMediaUris.map(async (uri, index) => {
      if (!uri || mediaTypes[index] === "video") return null;
      return loadSkiaImage(uri);
    }),
  );

  const renderer = createOffscreenFrameRenderer(spec.width, spec.height);
  const framePaths: string[] = [];
  const videoFrameSessions = new Map<string, string>();
  let actualVideoConfig:
    | Awaited<ReturnType<typeof VideoExport.encodeVideo>>
    | undefined;
  let outputSavedToLibrary = false;
  const videoAudioSegments = muteAudio || muteVideoAudio
    ? []
    : spec.cuts.flatMap((cut) => {
        const cells = getLayoutCells(
          cut.layout ?? "full",
          cut.slotIndex,
          cut.extraSlotIndices ?? [],
          spec.width,
          spec.height,
        );
        return cells.flatMap((cell) => {
          const uri = normalizedMediaUris[cell.slotIndex];
          if (mediaTypes[cell.slotIndex] !== "video" || !uri) return [];
          const trimRange = mediaTrimRanges?.[cell.slotIndex] ?? null;
          return [{
            uri,
            startTimeUs: Math.round(
              (cut.startFrame / spec.fps) * 1_000_000,
            ),
            endTimeUs: Math.round(
              (cut.endFrame / spec.fps) * 1_000_000,
            ),
            sourceStartTimeUs: Math.round(
              (trimRange?.trimStartMs ?? 0) * 1_000,
            ),
            ...(trimRange?.trimEndMs != null
              ? {
                  sourceEndTimeUs: Math.round(
                    trimRange.trimEndMs * 1_000,
                  ),
                }
              : {}),
          }];
        });
      });

  try {
    if (spec.audioSrc && audioPath) {
      const audioResult = await FileSystem.downloadAsync(
        spec.audioSrc,
        audioPath,
      );
      if (audioResult.status !== 200) {
        throw new Error(`Unable to download template audio (${audioResult.status}).`);
      }
    }

    for (let frame = 0; frame < outputFrameCount; frame += 1) {
      const timelineFrame = Math.floor(
        (frame * spec.fps) / EXPORT_CONTRACT.fps,
      );
      const state = getFrameState(spec, timelineFrame);
      const videoFrameImages: Awaited<ReturnType<typeof loadSkiaImage>>[] = [];
      const frameImages = [...images];
      const previousFrameImages = [...images];

      try {
        if (state) {
          const currentVideoFrameTimes = new Map<number, number>();
          const currentCells = getLayoutCells(
            state.cut.layout,
            state.cut.slotIndex,
            state.cut.extraSlotIndices ?? [],
            spec.width,
            spec.height,
          );
          for (const cell of currentCells) {
            if (mediaTypes[cell.slotIndex] === "video") {
              currentVideoFrameTimes.set(
                cell.slotIndex,
                getVideoSourceTimeSeconds(
                  state.localFrame,
                  spec.fps,
                  mediaTrimRanges?.[cell.slotIndex],
                ),
              );
            }
          }

          const previousVideoFrameTimes = new Map<number, number>();
          if (state.cut.transitionIn === "diagonal-wipe") {
            const previous = getPreviousCutState(spec, state.cutIndex);
            if (previous) {
              const previousCells = getLayoutCells(
                previous.cut.layout,
                previous.cut.slotIndex,
                previous.cut.extraSlotIndices ?? [],
                spec.width,
                spec.height,
              );
              for (const cell of previousCells) {
                if (mediaTypes[cell.slotIndex] === "video") {
                  previousVideoFrameTimes.set(
                    cell.slotIndex,
                    getVideoSourceTimeSeconds(
                      previous.localFrame,
                      spec.fps,
                      mediaTrimRanges?.[cell.slotIndex],
                    ),
                  );
                }
              }
            }
          }

          const renderVideoFrames = async (
            times: Map<number, number>,
            targetImages: (typeof frameImages),
            layer: "current" | "previous",
          ) => {
            for (const [slotIndex, timeSeconds] of times) {
              const uri = normalizedMediaUris[slotIndex];
              if (!uri) {
                throw new Error(
                  `Video media is missing for slot ${slotIndex + 1}.`,
                );
              }

              let sessionId = videoFrameSessions.get(uri);
              if (!sessionId) {
                sessionId = await VideoExport.openVideoFrameSession({ uri });
                videoFrameSessions.set(uri, sessionId);
              }

              const layerFramePath =
                `${frameDirectory}${layer}-video-` +
                `${String(frame).padStart(6, "0")}-${slotIndex}.png`;
              await VideoExport.extractVideoFrame({
                sessionId,
                timeUs: Math.round(timeSeconds * 1_000_000),
                outputPath: layerFramePath,
                maxWidth: spec.width,
                maxHeight: spec.height,
              });
              const videoImage = await loadSkiaImage(layerFramePath);
              videoFrameImages.push(videoImage);
              targetImages[slotIndex] = videoImage;
            }
          };

          await renderVideoFrames(
            currentVideoFrameTimes,
            frameImages,
            "current",
          );
          await renderVideoFrames(
            previousVideoFrameTimes,
            previousFrameImages,
            "previous",
          );
        }

        const rendered = renderer.render((canvas) => {
          drawTemplateFrame(canvas, {
            spec,
            frame: timelineFrame,
            images: frameImages,
            previousImages: previousFrameImages,
            showWatermark: access.showWatermark,
          });
        });

        const framePath = `${frameDirectory}${String(frame).padStart(6, "0")}.png`;
        try {
          const bytes = encodeFrameToPng(rendered);
          await FileSystem.writeAsStringAsync(framePath, bytesToBase64(bytes), {
            encoding: FileSystem.EncodingType.Base64,
          });
          framePaths.push(framePath);
        } finally {
          rendered.dispose();
        }
      } finally {
        videoFrameImages.forEach((image) => image.dispose());
      }

      onProgress?.(
        Math.round(((frame + 1) / outputFrameCount) * 85),
      );
    }

    const progressListener = VideoExport.addListener(
      "onExportProgress",
      (event) => {
        if (event.jobId !== jobId) return;
        onProgress?.(Math.round(85 + event.progress * 0.15));
      },
    );

    const exportProfile = resolveExportProfile(
      spec.width,
      spec.height,
      EXPORT_CONTRACT.fps,
    );

    let encodedPath: string;
    try {
      const encoded = await VideoExport.encodeVideo({
        jobId,
        framePaths,
        audioPath,
        videoAudioSegments,
        audioSampleRate: EXPORT_CONTRACT.audio.sampleRate,
        audioChannels: EXPORT_CONTRACT.audio.channels,
        audioBitrate: EXPORT_CONTRACT.audio.bitrate,
        videoAudioVolume: muteAudio ? 0 : videoAudioVolume,
        musicVolume: muteAudio || muteMusic ? 0 : musicVolume,
        limiterThreshold: EXPORT_CONTRACT.audio.limiterThreshold,
        duckingWindowMs: EXPORT_CONTRACT.audio.duckingWindowMs,
        duckingReleaseMs: EXPORT_CONTRACT.audio.duckingReleaseMs,
        outputPath,
        width: spec.width,
        height: spec.height,
        fps: exportProfile.fps,
        bitrate: exportProfile.bitrate,
        iFrameIntervalSeconds: exportProfile.iFrameIntervalSeconds,
      });
      encodedPath = encoded.outputPath;
      actualVideoConfig = encoded;
    } finally {
      progressListener.remove();
    }

    if (!actualVideoConfig) {
      throw new Error("The video encoder did not report its selected configuration.");
    }

    onProgress?.(100);

    await MediaLibrary.saveToLibraryAsync(encodedPath);
    outputSavedToLibrary = true;
    await consumeExportCredit(templateId);
    onProgress?.(100);
    return {
      fileName: `${title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "reel"}.mp4`,
      codec: actualVideoConfig.codec,
      mimeType: actualVideoConfig.mimeType,
      width: actualVideoConfig.width,
      height: actualVideoConfig.height,
      fps: actualVideoConfig.fps,
      bitrate: actualVideoConfig.bitrate,
    };
  } finally {
    try {
      await Promise.all(
        Array.from(videoFrameSessions.values(), (sessionId) =>
          VideoExport.closeVideoFrameSession(sessionId),
        ),
      );
    } finally {
      images.forEach((image) => image?.dispose());
      renderer.dispose();
      await FileSystem.deleteAsync(frameDirectory, { idempotent: true });
      if (audioPath) {
        await FileSystem.deleteAsync(audioPath, { idempotent: true });
      }
      if (outputSavedToLibrary) {
        await FileSystem.deleteAsync(outputPath, { idempotent: true });
      }

      const copiedMediaUris = normalizedMediaUris.filter(
        (uri, index): uri is string =>
          uri !== null && mediaUris[index]?.startsWith("content:") === true,
      );
      await Promise.all(
        copiedMediaUris.map((uri) =>
          FileSystem.deleteAsync(uri, { idempotent: true }),
        ),
      );
    }
  }
}
