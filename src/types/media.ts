export type MediaType = "image" | "video";

export interface VideoTrimRange {
  trimStartMs: number;
  trimEndMs: number | null;
}

export interface SelectedMedia {
  id: string;
  uri: string;
  type: MediaType;
  fileName: string | null;
  fileSize: number | null;
  width: number;
  height: number;
  duration: number | null;
  trimStartMs?: number;
  trimEndMs?: number | null;
  originalUri?: string;
  needsCropPrompt?: boolean;
  storagePath?: string | null;
  slotIndex?: number;
}

export interface MediaSlot {
  slotIndex: number;
  media: SelectedMedia | null;
}
