import * as ImagePicker from "expo-image-picker";
import type { SelectedMedia } from "../types/media";

export async function pickMedia(
  selectionLimit: number,
  mediaType: "photos" | "videos" | "mixed" = "mixed",
): Promise<SelectedMedia[]> {
  const permission =
    await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    throw new Error("Gallery permission is required to select media.");
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes:
      mediaType === "photos"
        ? ["images"]
        : mediaType === "videos"
          ? ["videos"]
          : ["images", "videos"],
    allowsMultipleSelection: true,
    selectionLimit,
    quality: 1,
    videoMaxDuration: 120,
  });

  if (result.canceled) return [];

  return result.assets.slice(0, selectionLimit).map((asset) => {
    const type = asset.type === "video" ? "video" : "image";
    return {
      id: asset.assetId ?? asset.uri,
      uri: asset.uri,
      type,
      fileName: asset.fileName ?? null,
      fileSize: asset.fileSize ?? null,
      width: asset.width,
      height: asset.height,
      duration: asset.duration ?? null,
      needsCropPrompt:
        type === "image" && asset.width > 0
          ? asset.height / asset.width < 1.2
          : false,
    };
  });
}
