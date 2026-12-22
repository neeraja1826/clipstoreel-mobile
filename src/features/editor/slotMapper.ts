import type { SelectedMedia, VideoTrimRange } from "../../types/media";
import { isVideoMedia, resolveMediaUriSafe } from "../../services/media";

export interface TemplateCut {
  slotIndex: number;
  extraSlotIndices?: number[];
}

export interface EditorSlot {
  slotIndex: number;
  media: SelectedMedia | null;
}

function getResolvedSlotCount(
  slots: EditorSlot[],
  defaultMedia: string[],
): number {
  return Math.max(
    defaultMedia.length,
    ...slots.map((slot) => slot.slotIndex + 1),
  );
}

/** Template default media may be a backend-relative path or carry a kind marker. */
function resolveDefaultMedia(value: string | undefined): string | null {
  return resolveMediaUriSafe(value);
}

export function buildEditorSlots(
  cuts: TemplateCut[],
  maxSlots: number
): EditorSlot[] {
  void cuts;
  return Array.from({ length: maxSlots }, (_, slotIndex) => ({
    slotIndex,
    media: null,
  }));
}

export function resolveEditorMediaUris(
  slots: EditorSlot[],
  defaultMedia: string[],
  repeatUserMedia: boolean,
): (string | null)[] {
  const uploaded = slots
    .filter((slot) => slot.media)
    .map((slot) => slot.media!);

  if (!repeatUserMedia || uploaded.length === 0) {
    return Array.from(
      { length: getResolvedSlotCount(slots, defaultMedia) },
      (_, index) =>
        slots.find((slot) => slot.slotIndex === index)?.media?.uri ||
        resolveDefaultMedia(defaultMedia[index]),
    );
  }

  let repeatIndex = 0;
  return Array.from(
    { length: getResolvedSlotCount(slots, defaultMedia) },
    (_, index) => {
      const selected = slots.find((slot) => slot.slotIndex === index)?.media;
      if (selected) return selected.uri;
      const repeated = uploaded[repeatIndex % uploaded.length];
      repeatIndex += 1;
      return repeated.uri;
    },
  );
}

export function resolveEditorMediaTypes(
  slots: EditorSlot[],
  defaultMedia: string[],
  repeatUserMedia: boolean,
): ("image" | "video")[] {
  const uploaded = slots
    .filter((slot) => slot.media)
    .map((slot) => slot.media!);

  if (!repeatUserMedia || uploaded.length === 0) {
    return Array.from(
      { length: getResolvedSlotCount(slots, defaultMedia) },
      (_, index) =>
        slots.find((slot) => slot.slotIndex === index)?.media?.type ??
        (isVideoMedia(defaultMedia[index]) ? "video" : "image"),
    );
  }

  let repeatIndex = 0;
  return Array.from(
    { length: getResolvedSlotCount(slots, defaultMedia) },
    (_, index) => {
      const selected = slots.find((slot) => slot.slotIndex === index)?.media;
      if (selected) return selected.type;
      const repeated = uploaded[repeatIndex % uploaded.length];
      repeatIndex += 1;
      return repeated.type;
    },
  );
}

function getVideoTrimRange(media: SelectedMedia | null): VideoTrimRange | null {
  if (!media || media.type !== "video") return null;

  const duration = media.duration && media.duration > 0
    ? media.duration
    : null;
  const requestedStart = Number.isFinite(media.trimStartMs)
    ? Math.max(0, media.trimStartMs ?? 0)
    : 0;
  const requestedEnd = Number.isFinite(media.trimEndMs)
    ? Math.max(0, media.trimEndMs ?? 0)
    : duration;
  const trimStartMs = duration === null
    ? requestedStart
    : Math.min(requestedStart, Math.max(0, duration - 100));
  const trimEndMs = requestedEnd === null
    ? duration
    : duration === null
      ? requestedEnd
      : Math.min(duration, requestedEnd);

  if (trimEndMs !== null && trimEndMs - trimStartMs < 100) {
    return {
      trimStartMs: 0,
      trimEndMs: duration,
    };
  }

  return { trimStartMs, trimEndMs };
}

export function resolveEditorMediaTrimRanges(
  slots: EditorSlot[],
  defaultMedia: string[],
  repeatUserMedia: boolean,
): (VideoTrimRange | null)[] {
  const uploaded = slots
    .filter((slot) => slot.media)
    .map((slot) => slot.media!);

  if (!repeatUserMedia || uploaded.length === 0) {
    return Array.from(
      { length: getResolvedSlotCount(slots, defaultMedia) },
      (_, index) =>
        getVideoTrimRange(
          slots.find((slot) => slot.slotIndex === index)?.media ?? null,
        ),
    );
  }

  let repeatIndex = 0;
  return Array.from({ length: getResolvedSlotCount(slots, defaultMedia) }, (_, index) => {
    const selected = slots.find((slot) => slot.slotIndex === index)?.media;
    if (selected) return getVideoTrimRange(selected);
    const repeated = uploaded[repeatIndex % uploaded.length];
    repeatIndex += 1;
    return getVideoTrimRange(repeated);
  });
}

export function moveSlotMedia(
  slots: EditorSlot[],
  fromIndex: number,
  toIndex: number,
): EditorSlot[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slots.length ||
    toIndex >= slots.length
  ) {
    return slots;
  }

  const next = [...slots];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
