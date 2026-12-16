import AsyncStorage from "@react-native-async-storage/async-storage";

export interface SavedBrandOutroPreset {
  styleType: string;
  logoUri: string | null;
  contactText: string;
  socialHandle: string;
  customBgColor: string;
  gradientIndex: number;
  transitionType: "cut" | "fade" | "slice" | "circle" | "slide";
  logoAnim: "spring" | "drop" | "spin" | "fade";
  textAnim: "slideUp" | "scale" | "fade";
  animSpeed: number;
  contactTextSize: number;
  socialTextSize: number;
  logoScaleMultiplier: number;
  logoOffsetY: number;
  bgDimOpacity: number;
  savedAt: string;
}

const STORAGE_PREFIX = "clipsToReel:savedBrandOutro:v1:";

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export async function loadSavedBrandOutro(
  userId: string | null | undefined,
): Promise<SavedBrandOutroPreset | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(getStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedBrandOutroPreset>;
    if (!parsed || typeof parsed.styleType !== "string") return null;
    return parsed as SavedBrandOutroPreset;
  } catch {
    return null;
  }
}

export async function saveBrandOutroPreset(
  userId: string,
  input: Omit<SavedBrandOutroPreset, "savedAt">,
): Promise<SavedBrandOutroPreset> {
  const preset: SavedBrandOutroPreset = {
    ...input,
    savedAt: new Date().toISOString(),
  };
  try {
    await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(preset));
  } catch {
    const withoutLogo = { ...preset, logoUri: null };
    await AsyncStorage.setItem(
      getStorageKey(userId),
      JSON.stringify(withoutLogo),
    ).catch(() => {});
    return withoutLogo;
  }
  return preset;
}

export async function clearSavedBrandOutro(
  userId: string | null | undefined,
): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.removeItem(getStorageKey(userId));
  } catch {
    // Ignore storage errors
  }
}
