import { Alert, Share } from "react-native";

export async function copyOrShareText(
  text: string,
  label: string = "Text",
): Promise<boolean> {
  if (!text) return false;

  try {
    // Check if global navigator.clipboard exists (e.g. web)
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to Share
  }

  try {
    await Share.share({ message: text, title: label });
    return true;
  } catch {
    Alert.alert(label, text);
    return false;
  }
}
