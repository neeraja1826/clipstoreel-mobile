import type { VideoTrimRange } from "../../types/media";

export function getVideoSourceTimeSeconds(
  localFrame: number,
  fps: number,
  trimRange: VideoTrimRange | null | undefined,
): number {
  const startMs = Math.max(0, trimRange?.trimStartMs ?? 0);
  const localTimeMs = Math.max(0, (localFrame / fps) * 1_000);
  const endMs = trimRange?.trimEndMs;

  if (endMs !== null && endMs !== undefined && endMs > startMs) {
    return (startMs + (localTimeMs % (endMs - startMs))) / 1_000;
  }

  return (startMs + localTimeMs) / 1_000;
}
