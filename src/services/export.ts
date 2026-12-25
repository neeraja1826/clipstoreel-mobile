import * as MediaLibrary from "expo-media-library/legacy";
import * as FileSystem from "expo-file-system/legacy";
import { getVideoExport } from "../../modules/video-export/src";
import type { SkImage } from "@shopify/react-native-skia";
import { createOffscreenFrameRenderer } from "../engine/offscreenFrameRenderer";
import { drawTemplateFrame } from "../engine/drawTemplateFrame";
import {
  drawLayerTemplateFrame,
  isLayerMediaVideo,
  isLayerOverlayVideo,
} from "../engine/drawLayerTemplateFrame";
import { ImageFormat } from "@shopify/react-native-skia";
import { loadSkiaImage } from "../engine/loadSkiaImage";
import type { AnyTemplateSpec, TemplateSpecV2 } from "../engine/templateSpecV2";
import { getFrameState, getPreviousCutState } from "../engine/frameMath";
import { getLayoutCells } from "../engine/layout";
import { apiRequest } from "./api";
import {
  EXPORT_CONTRACT,
  resolveExportProfile,
} from "../constants/exportProfiles";
import { normalizeLocalMediaUri, resolveMediaUriSafe } from "./media";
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

export type ExportQuality = "4k" | "2k" | "1080p";

const QUALITY_TARGET_WIDTH: Record<ExportQuality, number> = {
  "4k": 2160,
  "2k": 1440,
  "1080p": 1080,
};

const QUALITY_BITRATE: Record<ExportQuality, number> = {
  "4k": 18_000_000,
  "2k": 10_000_000,
  "1080p": 6_000_000,
};

function getExportQualityConfig(
  quality: ExportQuality = "1080p",
  baseWidth: number,
  baseHeight: number,
) {
  const width = QUALITY_TARGET_WIDTH[quality];
  const height = Math.round((width * baseHeight) / Math.max(1, baseWidth) / 2) * 2;
  return { width, height, bitrate: QUALITY_BITRATE[quality] };
}

type ExportTemplateOptions = ExportAudioSettings & {
  templateId: string;
  title: string;
  spec: AnyTemplateSpec;
  mediaUris: (string | null)[];
  mediaTypes: MediaType[];
  mediaTrimRanges?: (VideoTrimRange | null)[];
  textValues?: Record<string, string>;
  quality?: ExportQuality;
  onProgress?: (progress: number) => void;
  onJobCreated?: (jobId: string) => void;
};

const cancelledJobs = new Set<string>();

class ExportCancelledError extends Error {
  code = "VIDEO_EXPORT_CANCELLED";

  constructor() {
    super("Video export was cancelled.");
    this.name = "ExportCancelledError";
  }
}

/**
 * Cancels an export at any stage. The JS render loop checks the flag between
 * frames, and the native encoder is asked to stop if it is already running.
 */
export async function cancelExport(jobId: string) {
  cancelledJobs.add(jobId);
  try {
    await getVideoExport().cancelExport(jobId);
  } catch {
    // The native job may not exist yet (still rendering frames in JS).
  }
}

function throwIfCancelled(jobId: string) {
  if (cancelledJobs.has(jobId)) throw new ExportCancelledError();
}

type AudioSegment = {
  uri: string;
  startTimeUs: number;
  endTimeUs: number;
  sourceStartTimeUs: number;
  sourceEndTimeUs?: number;
};

function toSegment(
  uri: string,
  startFrame: number,
  endFrame: number,
  fps: number,
  trimRange: VideoTrimRange | null | undefined,
): AudioSegment {
  return {
    uri,
    startTimeUs: Math.round((startFrame / fps) * 1_000_000),
    endTimeUs: Math.round((endFrame / fps) * 1_000_000),
    sourceStartTimeUs: Math.round((trimRange?.trimStartMs ?? 0) * 1_000),
    ...(trimRange?.trimEndMs != null
      ? { sourceEndTimeUs: Math.round(trimRange.trimEndMs * 1_000) }
      : {}),
  };
}

/** Collects the timeline ranges whose source video audio must be mixed in. */
function buildVideoAudioSegments(
  spec: AnyTemplateSpec,
  mediaUris: (string | null)[],
  mediaTypes: MediaType[],
  mediaTrimRanges: (VideoTrimRange | null)[] | undefined,
): AudioSegment[] {
  if (spec.schemaVersion === 1) {
    return spec.cuts.flatMap((cut) =>
      getLayoutCells(
        cut.layout ?? "full",
        cut.slotIndex,
        cut.extraSlotIndices ?? [],
        spec.width,
        spec.height,
      ).flatMap((cell) => {
        const uri = mediaUris[cell.slotIndex];
        if (mediaTypes[cell.slotIndex] !== "video" || !uri) return [];
        return [
          toSegment(
            uri,
            cut.startFrame,
            cut.endFrame,
            spec.fps,
            mediaTrimRanges?.[cell.slotIndex],
          ),
        ];
      }),
    );
  }

  return spec.layers.flatMap((layer) => {
    if (layer.type !== "media") return [];
    const uri = mediaUris[layer.slotIndex];
    if (mediaTypes[layer.slotIndex] !== "video" || !uri) return [];
    return [
      toSegment(
        uri,
        layer.startFrame,
        layer.endFrame,
        spec.fps,
        mediaTrimRanges?.[layer.slotIndex],
      ),
    ];
  });
}

function getExtension(uri: string, fallback: string) {
  const match = /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(uri);
  return match ? match[1].toLowerCase() : fallback;
}

export async function exportTemplate({
  templateId,
  title,
  spec,
  mediaUris,
  mediaTypes,
  mediaTrimRanges,
  textValues = {},
  muteVideoAudio = true,
  muteMusic = false,
  videoAudioVolume = EXPORT_CONTRACT.audio.defaultVideoVolume,
  musicVolume = EXPORT_CONTRACT.audio.defaultMusicVolume,
  muteAudio = false,
  quality = "1080p",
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

  const exportId = `${Date.now()}-${templateId.replace(/[^a-z0-9_-]/gi, "_")}`;
  const jobId = `export-${exportId}`;
  onJobCreated?.(jobId);
  const frameDirectory = `${cacheDirectory}export-${exportId}/`;
  const outputPath =
    `${cacheDirectory}export-${exportId}.${EXPORT_CONTRACT.format}`;
  // Template audio may be a backend-relative path, exactly like in the preview.
  const audioSource = resolveMediaUriSafe(spec.audioSrc);
  const audioPath =
    !muteAudio && !muteMusic && audioSource
      ? `${cacheDirectory}export-${exportId}.audio`
      : null;

  // Everything that must be released/deleted lives outside the try block so a
  // failure at any stage (loading, rendering, encoding) cleans up fully.
  const images: (SkImage | null)[] = [];
  const overlayImages = new Map<string, SkImage>();
  const videoFrameSessions = new Map<string, string>();
  const temporaryFiles: string[] = [];
  let renderer: ReturnType<typeof createOffscreenFrameRenderer> | null = null;
  let normalizedMediaUris: (string | null)[] = [];
  let outputSavedToLibrary = false;
  const framePaths: string[] = [];

  const downloadToCache = async (uri: string, extension: string) => {
    const destination =
      `${cacheDirectory}export-${exportId}-dl-${temporaryFiles.length}.${extension}`;
    temporaryFiles.push(destination);
    const result = await FileSystem.downloadAsync(uri, destination);
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`Unable to download media (${result.status}).`);
    }
    return destination;
  };

  const getVideoSession = async (uri: string) => {
    let sessionId = videoFrameSessions.get(uri);
    if (!sessionId) {
      sessionId = await VideoExport.openVideoFrameSession({ uri });
      videoFrameSessions.set(uri, sessionId);
    }
    return sessionId;
  };

  try {
    await FileSystem.makeDirectoryAsync(frameDirectory, { intermediates: true });

    // Resolve backend-relative URLs, copy content:// URIs to the cache and make
    // remote videos local so per-frame seeking does not hit the network.
    normalizedMediaUris = await Promise.all(
      mediaUris.map(async (rawUri, index) => {
        const isVideo = mediaTypes[index] === "video";
        const uri = resolveMediaUriSafe(rawUri);
        if (!uri) return null;
        if (/^https?:/i.test(uri) && isVideo) {
          return downloadToCache(uri, getExtension(uri, "mp4"));
        }
        return normalizeLocalMediaUri(uri, isVideo ? "mp4" : "jpg");
      }),
    );
    throwIfCancelled(jobId);

    for (const [index, uri] of normalizedMediaUris.entries()) {
      images.push(
        !uri || mediaTypes[index] === "video" ? null : await loadSkiaImage(uri),
      );
    }

    const overlayVideoSources = new Map<string, string>();
    if (spec.schemaVersion === 2) {
      for (const layer of spec.layers) {
        if (layer.type !== "overlay") continue;
        const source = resolveMediaUriSafe(layer.src);
        if (!source) continue;
        if (isLayerOverlayVideo(layer)) {
          overlayVideoSources.set(
            layer.id,
            /^https?:/i.test(source)
              ? await downloadToCache(source, getExtension(source, "mp4"))
              : source,
          );
        } else {
          overlayImages.set(layer.id, await loadSkiaImage(source));
        }
      }
    }

    if (audioSource && audioPath) {
      const audioResult = await FileSystem.downloadAsync(audioSource, audioPath);
      if (audioResult.status < 200 || audioResult.status >= 300) {
        throw new Error(`Unable to download template audio (${audioResult.status}).`);
      }
    }
    throwIfCancelled(jobId);

    const videoAudioSegments = muteAudio || muteVideoAudio
      ? []
      : buildVideoAudioSegments(
          spec,
          normalizedMediaUris,
          mediaTypes,
          mediaTrimRanges,
        );

    renderer = createOffscreenFrameRenderer(spec.width, spec.height);

    const renderStarted = Date.now();
    let pendingWrite: Promise<unknown> = Promise.resolve(null);
    let writeError: unknown = null;
    for (let frame = 0; frame < outputFrameCount; frame += 1) {
      throwIfCancelled(jobId);
      const timelineFrame = Math.floor(
        (frame * spec.fps) / EXPORT_CONTRACT.fps,
      );
      const videoFrameImages: SkImage[] = [];
      const frameImages = [...images];
      const frameVideoImages = new Map<string, SkImage>();
      const previousFrameImages = [...images];
      const frameOverlayImages = new Map(overlayImages);
      const fixedMediaImages: Record<string, SkImage | null> = {};

      const extractFrameImage = async (
        uri: string,
        timeSeconds: number,
        framePath: string,
      ) => {
        const sessionId = await getVideoSession(uri);
        await VideoExport.extractVideoFrame({
          sessionId,
          timeUs: Math.max(0, Math.round(timeSeconds * 1_000_000)),
          outputPath: framePath,
          maxWidth: spec.width,
          maxHeight: spec.height,
        });
        const videoImage = await loadSkiaImage(framePath);
        videoFrameImages.push(videoImage);
        return videoImage;
      };

      try {
        if (spec.schemaVersion === 1) {
          const state = getFrameState(spec, timelineFrame);
          if (state) {
            if (state.cut.fixedMediaSrc) {
              const fixedUri = resolveMediaUri(state.cut.fixedMediaSrc);
              if (fixedUri) {
                fixedMediaImages[state.cut.fixedMediaSrc] = await extractFrameImage(
                  fixedUri,
                  state.localFrame / spec.fps,
                  `${frameDirectory}fixed-${String(frame).padStart(6, "0")}.jpg`,
                );
              }
            }
            const collectTimes = (
              cut: { layout?: Parameters<typeof getLayoutCells>[0]; slotIndex: number; extraSlotIndices?: number[] },
              localFrame: number,
            ) => {
              const times = new Map<number, number>();
              for (const cell of getLayoutCells(
                cut.layout,
                cut.slotIndex,
                cut.extraSlotIndices ?? [],
                spec.width,
                spec.height,
              )) {
                if (mediaTypes[cell.slotIndex] === "video") {
                  times.set(
                    cell.slotIndex,
                    getVideoSourceTimeSeconds(
                      localFrame,
                      spec.fps,
                      mediaTrimRanges?.[cell.slotIndex],
                    ),
                  );
                }
              }
              return times;
            };

            const renderVideoFrames = async (
              times: Map<number, number>,
              targetImages: (SkImage | null)[],
              layer: "current" | "previous",
            ) => {
              for (const [slotIndex, timeSeconds] of times) {
                const uri = normalizedMediaUris[slotIndex];
                if (!uri) {
                  throw new Error(
                    `Video media is missing for slot ${slotIndex + 1}.`,
                  );
                }
                targetImages[slotIndex] = await extractFrameImage(
                  uri,
                  timeSeconds,
                  `${frameDirectory}${layer}-video-` +
                    `${String(frame).padStart(6, "0")}-${slotIndex}.png`,
                );
              }
            };

            await renderVideoFrames(
              collectTimes(state.cut, state.localFrame),
              frameImages,
              "current",
            );
            if (state.cut.transitionIn === "diagonal-wipe") {
              const previous = getPreviousCutState(spec, state.cutIndex);
              if (previous) {
                await renderVideoFrames(
                  collectTimes(previous.cut, previous.localFrame),
                  previousFrameImages,
                  "previous",
                );
              }
            }
          }
        } else {
          const v2Spec = spec as TemplateSpecV2;
          const activeLayers = v2Spec.layers
            .map((layer, layerIndex) => ({ layer, layerIndex }))
            .filter(
              ({ layer }) =>
                timelineFrame >= layer.startFrame &&
                timelineFrame < layer.endFrame,
            );

          for (const { layer, layerIndex } of activeLayers) {
            if (layer.type === "media" && isLayerMediaVideo(layer, mediaTypes)) {
              const uri = normalizedMediaUris[layer.slotIndex];
              if (!uri) {
                throw new Error(
                  `Video media is missing for slot ${layer.slotIndex + 1}.`,
                );
              }
              const safeLayerId = layer.id.replace(/[^a-z0-9_-]/gi, "_");
              frameVideoImages.set(
                layer.id,
                await extractFrameImage(
                  uri,
                  getVideoSourceTimeSeconds(
                    timelineFrame - layer.startFrame,
                    spec.fps,
                    mediaTrimRanges?.[layer.slotIndex],
                  ),
                  `${frameDirectory}layer-video-${String(frame).padStart(6, "0")}-` +
                    `${safeLayerId}-${layerIndex}.png`,
                ),
              );
            } else if (layer.type === "overlay" && isLayerOverlayVideo(layer)) {
              const uri = overlayVideoSources.get(layer.id);
              if (!uri) continue;
              frameOverlayImages.set(
                layer.id,
                await extractFrameImage(
                  uri,
                  (timelineFrame - layer.startFrame) / spec.fps,
                  `${frameDirectory}overlay-video-${String(frame).padStart(6, "0")}-${layerIndex}.png`,
                ),
              );
            }
          }
        }

        const rendered = renderer.render((canvas) => {
          if (spec.schemaVersion === 1) {
            drawTemplateFrame(canvas, {
              spec,
              frame: timelineFrame,
              images: frameImages,
              previousImages: previousFrameImages,
              fixedMediaImages,
              textValues,
              showWatermark: access.showWatermark,
            });
          } else {
            drawLayerTemplateFrame(canvas, {
              spec,
              frame: timelineFrame,
              images: frameImages,
              videoImages: frameVideoImages,
              overlayImages: frameOverlayImages,
              textValues,
              showWatermark: access.showWatermark,
            });
          }
        });

        const framePath = `${frameDirectory}${String(frame).padStart(6, "0")}.jpg`;
        try {
          const base64 = rendered.encodeToBase64(ImageFormat.JPEG, 92);
          await pendingWrite;
          if (writeError) throw writeError;
          pendingWrite = FileSystem.writeAsStringAsync(framePath, base64, {
            encoding: FileSystem.EncodingType.Base64,
          }).catch((error) => { writeError = error; });
          framePaths.push(framePath);
        } finally {
          rendered.dispose();
        }
      } finally {
        videoFrameImages.forEach((image) => image.dispose());
        // Intermediate video frame PNGs are no longer needed once drawn.
        if (videoFrameImages.length > 0) {
          await FileSystem.readDirectoryAsync(frameDirectory)
            .then((names) =>
              Promise.all(
                names
                  .filter((name) => /^(?:current|previous|layer|overlay)-video-/.test(name))
                  .map((name) =>
                    FileSystem.deleteAsync(`${frameDirectory}${name}`, {
                      idempotent: true,
                    }),
                  ),
              ),
            )
            .catch(() => undefined);
        }
      }

      onProgress?.(Math.round(((frame + 1) / outputFrameCount) * 85));
      if (frame % 30 === 29) {
        console.log(`[export] ${frame + 1}/${outputFrameCount} frames, ${Math.round((Date.now() - renderStarted) / (frame + 1))} ms each`);
      }
    }

    throwIfCancelled(jobId);

    const progressListener = VideoExport.addListener(
      "onExportProgress",
      (event) => {
        if (event.jobId !== jobId) return;
        onProgress?.(Math.round(85 + event.progress * 0.15));
      },
    );

    await pendingWrite;
    if (writeError) throw writeError;

    const qualityConfig = getExportQualityConfig(
      quality,
      spec.width,
      spec.height,
    );
    const exportProfile = resolveExportProfile(
      qualityConfig.width,
      qualityConfig.height,
      EXPORT_CONTRACT.fps,
    );

    let encoded: Awaited<ReturnType<typeof VideoExport.encodeVideo>>;
    try {
      const encodeAt = (width: number, height: number, bitrate: number) => VideoExport.encodeVideo({
        jobId,
        framePaths,
        audioPath,
        videoAudioSegments,
        audioSampleRate: EXPORT_CONTRACT.audio.sampleRate,
        audioChannels: EXPORT_CONTRACT.audio.channels,
        audioBitrate: EXPORT_CONTRACT.audio.bitrate,
        videoAudioVolume: 0,
        musicVolume: muteAudio || muteMusic ? 0 : musicVolume,
        limiterThreshold: EXPORT_CONTRACT.audio.limiterThreshold,
        duckingWindowMs: EXPORT_CONTRACT.audio.duckingWindowMs,
        duckingReleaseMs: EXPORT_CONTRACT.audio.duckingReleaseMs,
        outputPath,
        width,
        height,
        fps: exportProfile.fps,
        bitrate,
        iFrameIntervalSeconds: exportProfile.iFrameIntervalSeconds,
      });
      try {
        encoded = await encodeAt(
          qualityConfig.width,
          qualityConfig.height,
          qualityConfig.bitrate,
        );
      } catch (error) {
        const unsupported = error instanceof Error && error.message.includes("No compatible");
        if (!unsupported || qualityConfig.width <= 1080) throw error;
        // This phone cannot encode above 1080p: reuse the rendered frames at 1080p
        encoded = await encodeAt(
          1080,
          Math.round((1080 * spec.height) / spec.width / 2) * 2,
          QUALITY_BITRATE["1080p"],
        );
      }
    } finally {
      progressListener.remove();
    }

    if (!encoded) {
      throw new Error("The video encoder did not report its selected configuration.");
    }

    throwIfCancelled(jobId);
    onProgress?.(100);

    await MediaLibrary.saveToLibraryAsync(encoded.outputPath);
    outputSavedToLibrary = true;
    await consumeExportCredit(templateId);
    return {
      fileName: `${title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "reel"}.mp4`,
      codec: encoded.codec,
      mimeType: encoded.mimeType,
      width: encoded.width,
      height: encoded.height,
      fps: encoded.fps,
      bitrate: encoded.bitrate,
    };
  } catch (error) {
    // Normalise a native cancellation to the same shape the editor checks.
    if (
      cancelledJobs.has(jobId) &&
      !(error instanceof ExportCancelledError)
    ) {
      throw new ExportCancelledError();
    }
    throw error;
  } finally {
    cancelledJobs.delete(jobId);
    const cleanup = async (action: () => Promise<unknown> | unknown) => {
      try {
        await action();
      } catch {
        // Cleanup must never mask the original export error.
      }
    };

    await cleanup(() =>
      Promise.all(
        Array.from(videoFrameSessions.values(), (sessionId) =>
          VideoExport.closeVideoFrameSession(sessionId),
        ),
      ),
    );
    images.forEach((image) => image?.dispose());
    overlayImages.forEach((image) => image.dispose());
    renderer?.dispose();
    await cleanup(() =>
      FileSystem.deleteAsync(frameDirectory, { idempotent: true }),
    );
    if (audioPath) {
      await cleanup(() => FileSystem.deleteAsync(audioPath, { idempotent: true }));
    }
    // The saved copy lives in the media library; a failed/cancelled export must
    // not leave a partial file in the cache either.
    await cleanup(() => FileSystem.deleteAsync(outputPath, { idempotent: true }));

    const copiedMediaUris = normalizedMediaUris.filter(
      (uri, index): uri is string =>
        uri !== null && mediaUris[index]?.startsWith("content:") === true,
    );
    await Promise.all(
      [...copiedMediaUris, ...temporaryFiles].map((uri) =>
        cleanup(() => FileSystem.deleteAsync(uri, { idempotent: true })),
      ),
    );
    void outputSavedToLibrary;
  }
}
