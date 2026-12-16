import * as FileSystem from "expo-file-system/legacy";
import { ApiError, apiRequest } from "./api";
import type { SelectedMedia } from "../types/media";

export type DraftListItem = {
  id: string;
  template_id: string;
  title: string;
  thumbnail_url: string | null;
  media_count: number;
  created_at: string;
  updated_at: string;
};

export type DraftLimitItem = {
  id: string;
  template_id: string;
  title: string;
  updated_at: string;
};

export type DraftListResponse = {
  canUseDrafts: boolean;
  planTier: string;
  maxSlots: number;
  usedSlots: number;
  drafts: DraftListItem[];
};

type UploadUrlResponse = {
  draftId: string;
  uploads: Array<{
    key: string;
    path: string;
    signedUrl: string;
    token: string;
  }>;
};

type SaveDraftOptions = {
  draftId?: string;
  templateId: string;
  title: string;
  stateJson: Record<string, unknown>;
  media: SelectedMedia[];
  onProgress?: (label: string) => void;
};

export function extractDraftErrorCode(err: unknown): {
  code?: string;
  message: string;
  maxSlots?: number;
  drafts?: DraftLimitItem[];
} {
  if (err instanceof ApiError) {
    return {
      code: err.code,
      message: err.message,
      maxSlots:
        typeof err.data?.maxSlots === "number" ? err.data.maxSlots : undefined,
      drafts: Array.isArray(err.data?.drafts)
        ? (err.data.drafts as DraftLimitItem[])
        : undefined,
    };
  }
  return {
    message: err instanceof Error ? err.message : "Failed to save draft.",
  };
}

function getExtension(media: SelectedMedia): string {
  const fromName = media.fileName?.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  return media.type === "video" ? "mp4" : "jpg";
}

function getMimeType(media: SelectedMedia): string {
  const extension = getExtension(media);
  if (extension === "mp4" || extension === "m4v") return "video/mp4";
  if (extension === "mov") return "video/quicktime";
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  return "image/jpeg";
}

export function listDrafts() {
  return apiRequest<DraftListResponse>("/api/drafts");
}

export function getDraft(draftId: string) {
  return apiRequest<{
    draft: Record<string, unknown>;
    signedUrls: Record<string, string>;
  }>(`/api/drafts/${encodeURIComponent(draftId)}`);
}

export async function saveDraft({
  draftId,
  templateId,
  title,
  stateJson,
  media,
  onProgress,
}: SaveDraftOptions) {
  const pendingMedia = media
    .map((item, index) => ({
      item,
      slotIndex: item.slotIndex ?? index,
    }))
    .filter(({ item }) => !item.storagePath);

  const uploadFiles = pendingMedia.map(({ item, slotIndex }) => ({
    key: `slot_${slotIndex}`,
    extension: getExtension(item),
  }));

  let uploadResponse: UploadUrlResponse | null = null;
  if (uploadFiles.length > 0) {
    onProgress?.("Requesting secure upload links...");
    uploadResponse = await apiRequest<UploadUrlResponse>(
      "/api/drafts/upload-urls",
      {
        method: "POST",
        body: JSON.stringify({ draftId, files: uploadFiles }),
      },
    );

    for (let index = 0; index < uploadResponse.uploads.length; index += 1) {
      const upload = uploadResponse.uploads[index];
      const item = pendingMedia[index].item;
      onProgress?.(
        `Uploading media (${index + 1}/${uploadResponse.uploads.length})...`,
      );
      const result = await FileSystem.uploadAsync(
        upload.signedUrl,
        item.uri,
        {
          httpMethod: "PUT",
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
          headers: {
            "Content-Type": getMimeType(item),
            "x-upsert": "false",
          },
        },
      );

      if (result.status < 200 || result.status >= 300) {
        throw new Error(`Media upload failed (${result.status}).`);
      }
    }
  }

  const targetDraftId = uploadResponse?.draftId ?? draftId;
  const pathsBySlot = new Map<number, string>();
  for (const item of media) {
    if (item.storagePath && item.slotIndex !== undefined) {
      pathsBySlot.set(item.slotIndex, item.storagePath);
    }
  }
  if (uploadResponse) {
    for (const upload of uploadResponse.uploads) {
      const slotMatch = /^slot_(\d+)$/.exec(upload.key);
      if (slotMatch) {
        pathsBySlot.set(Number(slotMatch[1]), upload.path);
      }
    }
  }

  const storagePaths = Array.from(pathsBySlot.values());
  const thumbnailMedia = media.find((item) => item.type === "image");
  const thumbnailPath =
    thumbnailMedia?.slotIndex !== undefined
      ? pathsBySlot.get(thumbnailMedia.slotIndex) ?? null
      : null;

  onProgress?.("Saving draft to cloud...");
  return apiRequest<{
    ok: boolean;
    draft: Record<string, unknown>;
    usedSlots: number;
    maxSlots: number;
  }>("/api/drafts", {
    method: "POST",
    body: JSON.stringify({
      id: targetDraftId,
      templateId,
      title,
      stateJson,
      storagePaths,
      thumbnailPath,
    }),
  });
}

export function deleteDraft(draftId: string) {
  return apiRequest<{ ok: boolean }>(
    `/api/drafts/${encodeURIComponent(draftId)}`,
    { method: "DELETE" },
  );
}
