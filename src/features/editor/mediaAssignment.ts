import type { SelectedMedia } from "../../types/media";
import type { EditorSlot } from "./slotMapper";

export function assignMedia(
  slots: EditorSlot[],
  slotIndex: number,
  media: SelectedMedia
): EditorSlot[] {
  return slots.map((slot) =>
    slot.slotIndex === slotIndex
      ? {
          ...slot,
          media: {
            ...media,
            ...(media.type === "video"
              ? {
                  trimStartMs: media.trimStartMs ?? 0,
                  trimEndMs: media.trimEndMs ?? media.duration,
                }
              : {}),
            slotIndex,
            originalUri: media.originalUri ?? media.uri,
          },
        }
      : slot
  );
}

export function removeSlotMedia(
  slots: EditorSlot[],
  slotIndex: number
): EditorSlot[] {
  return slots.map((slot) =>
    slot.slotIndex === slotIndex
      ? { ...slot, media: null }
      : slot
  );
}

export function moveSlotMedia(
  slots: EditorSlot[],
  fromIndex: number,
  toIndex: number
): EditorSlot[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slots.length ||
    toIndex >= slots.length
  ) {
    return slots;
  }

  const updated = [...slots];
  const [moved] = updated.splice(fromIndex, 1);
  updated.splice(toIndex, 0, moved);

  return updated;
}
