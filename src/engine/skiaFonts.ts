import { useEffect, useState } from "react";
import { Image } from "react-native";
import { Asset } from "expo-asset";
import { requireOptionalNativeModule } from "expo-modules-core";
import {
  Skia,
  type SkTypeface,
  type SkTypefaceFontProvider,
} from "@shopify/react-native-skia";

export const WEB_FONT_PRESETS = {
  "cormorant-italic": ["Cormorant Garamond", "EB Garamond", "Georgia", "serif"],
  "instrument-serif": ["Instrument Serif", "Playfair Display", "Georgia", "serif"],
  "playfair-italic": ["Playfair Display", "Georgia", "serif"],
  "alex-brush": ["Alex Brush", "cursive"],
  "great-vibes": ["Great Vibes", "cursive"],
  "cinzel-cinema": ["Cinzel", "serif"],
  "syne-bold": ["Syne", "sans-serif"],
  "dm-sans": ["DM Sans", "Inter", "sans-serif"],
  anton: ["Anton", "Impact", "Bebas Neue", "sans-serif"],
  "bebas-neue": ["Bebas Neue", "Anton", "Impact", "sans-serif"],
  inter: ["Inter", "DM Sans", "sans-serif"],
  montserrat: ["Montserrat", "Inter", "sans-serif"],
  georgia: ["Georgia", "Playfair Display", "serif"],
} as const;

export type WebFontPreset = keyof typeof WEB_FONT_PRESETS;

type FontEntry = {
  key: string;
  assetModule: number;
  families: string[];
  rnFamily?: string;
};

const BUNDLED_FONTS: FontEntry[] = [
  // Cormorant Garamond (Editorial calligraphic serif — Aise Kyun & BeatSync)
  {
    key: "CormorantGaramond-Regular",
    assetModule: require("../../assets/fonts/CormorantGaramond-Regular.ttf"),
    families: ["Cormorant Garamond", "EB Garamond"],
    rnFamily: "CormorantGaramond-Regular",
  },
  {
    key: "CormorantGaramond-Italic",
    assetModule: require("../../assets/fonts/CormorantGaramond-Italic.ttf"),
    families: ["Cormorant Garamond", "EB Garamond"],
    rnFamily: "CormorantGaramond-Italic",
  },
  {
    key: "CormorantGaramond-Medium",
    assetModule: require("../../assets/fonts/CormorantGaramond-Medium.ttf"),
    families: ["Cormorant Garamond", "EB Garamond"],
    rnFamily: "CormorantGaramond-Medium",
  },
  {
    key: "CormorantGaramond-MediumItalic",
    assetModule: require("../../assets/fonts/CormorantGaramond-MediumItalic.ttf"),
    families: ["Cormorant Garamond", "EB Garamond"],
    rnFamily: "CormorantGaramond-MediumItalic",
  },
  {
    key: "CormorantGaramond-Bold",
    assetModule: require("../../assets/fonts/CormorantGaramond-Bold.ttf"),
    families: ["Cormorant Garamond", "EB Garamond"],
    rnFamily: "CormorantGaramond-Bold",
  },

  // Instrument Serif (Viral editorial serif)
  {
    key: "InstrumentSerif-Regular",
    assetModule: require("../../assets/fonts/InstrumentSerif-Regular.ttf"),
    families: ["Instrument Serif"],
    rnFamily: "Instrument Serif",
  },
  {
    key: "InstrumentSerif-Italic",
    assetModule: require("../../assets/fonts/InstrumentSerif-Italic.ttf"),
    families: ["Instrument Serif"],
    rnFamily: "InstrumentSerif-Italic",
  },

  // Playfair Display (+ Georgia / Times / generic serif mapping)
  {
    key: "PlayfairDisplay-Regular",
    assetModule: require("../../assets/fonts/PlayfairDisplay-Regular.ttf"),
    families: ["Playfair Display", "Georgia", "Times New Roman", "Times", "serif"],
    rnFamily: "Playfair Display",
  },
  {
    key: "PlayfairDisplay-Italic",
    assetModule: require("../../assets/fonts/PlayfairDisplay-Italic.ttf"),
    families: ["Playfair Display", "Georgia", "Times New Roman", "Times", "serif"],
    rnFamily: "PlayfairDisplay-Italic",
  },
  {
    key: "PlayfairDisplay-Bold",
    assetModule: require("../../assets/fonts/PlayfairDisplay-Bold.ttf"),
    families: ["Playfair Display", "Georgia", "Times New Roman", "Times", "serif"],
    rnFamily: "PlayfairDisplay-Bold",
  },

  // Handwriting & Script
  {
    key: "AlexBrush-Regular",
    assetModule: require("../../assets/fonts/AlexBrush-Regular.ttf"),
    families: ["Alex Brush", "cursive"],
    rnFamily: "Alex Brush",
  },
  {
    key: "GreatVibes-Regular",
    assetModule: require("../../assets/fonts/GreatVibes-Regular.ttf"),
    families: [
      "Great Vibes",
      "Brush Script MT",
      "Segoe Script",
      "Snell Roundhand",
      "cursive",
    ],
    rnFamily: "Great Vibes",
  },

  // Cinzel (Cinematic tracking uppercase serif)
  {
    key: "Cinzel-Regular",
    assetModule: require("../../assets/fonts/Cinzel-Regular.ttf"),
    families: ["Cinzel"],
    rnFamily: "Cinzel",
  },
  {
    key: "Cinzel-SemiBold",
    assetModule: require("../../assets/fonts/Cinzel-SemiBold.ttf"),
    families: ["Cinzel"],
    rnFamily: "Cinzel-SemiBold",
  },
  {
    key: "Cinzel-Bold",
    assetModule: require("../../assets/fonts/Cinzel-Bold.ttf"),
    families: ["Cinzel"],
    rnFamily: "Cinzel-Bold",
  },

  // Syne (Velocity / editorial hype display sans)
  {
    key: "Syne-Bold",
    assetModule: require("../../assets/fonts/Syne-Bold.ttf"),
    families: ["Syne"],
    rnFamily: "Syne-Bold",
  },
  {
    key: "Syne-ExtraBold",
    assetModule: require("../../assets/fonts/Syne-ExtraBold.ttf"),
    families: ["Syne"],
    rnFamily: "Syne",
  },

  // DM Sans (Humanist quote / subtitle sans)
  {
    key: "DMSans-Regular",
    assetModule: require("../../assets/fonts/DMSans-Regular.ttf"),
    families: ["DM Sans"],
    rnFamily: "DM Sans",
  },
  {
    key: "DMSans-Italic",
    assetModule: require("../../assets/fonts/DMSans-Italic.ttf"),
    families: ["DM Sans"],
    rnFamily: "DMSans-Italic",
  },
  {
    key: "DMSans-Medium",
    assetModule: require("../../assets/fonts/DMSans-Medium.ttf"),
    families: ["DM Sans"],
    rnFamily: "DMSans-Medium",
  },
  {
    key: "DMSans-SemiBold",
    assetModule: require("../../assets/fonts/DMSans-SemiBold.ttf"),
    families: ["DM Sans"],
    rnFamily: "DMSans-SemiBold",
  },
  {
    key: "DMSans-Bold",
    assetModule: require("../../assets/fonts/DMSans-Bold.ttf"),
    families: ["DM Sans"],
    rnFamily: "DMSans-Bold",
  },

  // Inter (+ clean web sans-serif fallback stack)
  {
    key: "Inter-Regular",
    assetModule: require("../../assets/fonts/Inter-Regular.ttf"),
    families: [
      "Inter",
      "Product Sans",
      "Arial",
      "Helvetica",
      "Helvetica Neue",
      "-apple-system",
      "BlinkMacSystemFont",
      "Segoe UI",
      "system-ui",
      "sans-serif",
    ],
    rnFamily: "Inter",
  },
  {
    key: "Inter-Medium",
    assetModule: require("../../assets/fonts/Inter-Medium.ttf"),
    families: [
      "Inter",
      "Product Sans",
      "Arial",
      "Helvetica",
      "Helvetica Neue",
      "-apple-system",
      "BlinkMacSystemFont",
      "Segoe UI",
      "system-ui",
      "sans-serif",
    ],
    rnFamily: "Inter-Medium",
  },
  {
    key: "Inter-SemiBold",
    assetModule: require("../../assets/fonts/Inter-SemiBold.ttf"),
    families: [
      "Inter",
      "Product Sans",
      "Arial",
      "Helvetica",
      "Helvetica Neue",
      "-apple-system",
      "BlinkMacSystemFont",
      "Segoe UI",
      "system-ui",
      "sans-serif",
    ],
    rnFamily: "Inter-SemiBold",
  },
  {
    key: "Inter-Bold",
    assetModule: require("../../assets/fonts/Inter-Bold.ttf"),
    families: [
      "Inter",
      "Product Sans",
      "Arial",
      "Helvetica",
      "Helvetica Neue",
      "-apple-system",
      "BlinkMacSystemFont",
      "Segoe UI",
      "system-ui",
      "sans-serif",
    ],
    rnFamily: "Inter-Bold",
  },
  {
    key: "Inter-Black",
    assetModule: require("../../assets/fonts/Inter-Black.ttf"),
    families: [
      "Inter",
      "Product Sans",
      "Arial",
      "Helvetica",
      "Helvetica Neue",
      "-apple-system",
      "BlinkMacSystemFont",
      "Segoe UI",
      "system-ui",
      "sans-serif",
    ],
    rnFamily: "Inter-Black",
  },

  // Montserrat
  {
    key: "Montserrat-Bold",
    assetModule: require("../../assets/fonts/Montserrat-Bold.ttf"),
    families: ["Montserrat"],
    rnFamily: "Montserrat-Bold",
  },
  {
    key: "Montserrat-ExtraBold",
    assetModule: require("../../assets/fonts/Montserrat-ExtraBold.ttf"),
    families: ["Montserrat", "Arial Black"],
    rnFamily: "Montserrat-ExtraBold",
  },
  {
    key: "Montserrat-Black",
    assetModule: require("../../assets/fonts/Montserrat-Black.ttf"),
    families: ["Montserrat", "Arial Black"],
    rnFamily: "Montserrat",
  },

  // Display condensed impact fonts (Anton, Bebas Neue)
  {
    key: "Anton-Regular",
    assetModule: require("../../assets/fonts/Anton-Regular.ttf"),
    families: ["Anton", "Impact", "Arial Narrow", "Roboto Condensed", "Oswald"],
    rnFamily: "Anton",
  },
  {
    key: "BebasNeue-Regular",
    assetModule: require("../../assets/fonts/BebasNeue-Regular.ttf"),
    families: ["Bebas Neue", "Impact", "Arial Narrow"],
    rnFamily: "Bebas Neue",
  },
];

let cachedProvider: SkTypefaceFontProvider | undefined;
let loadingPromise: Promise<SkTypefaceFontProvider | undefined> | null = null;
const loadedListeners = new Set<() => void>();

async function resolveFontUri(assetModule: number): Promise<string | null> {
  try {
    const asset = Asset.fromModule(assetModule);
    await asset.downloadAsync();
    if (asset.localUri) return asset.localUri;
    if (asset.uri) return asset.uri;
  } catch {
    // Fallback to RN Image.resolveAssetSource below
  }

  try {
    const resolved = Image.resolveAssetSource(assetModule);
    if (resolved?.uri) return resolved.uri;
  } catch {
    // Ignore
  }
  return null;
}

async function registerRnFontsIfSupported() {
  try {
    if (!requireOptionalNativeModule("ExpoFontLoader")) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ExpoFont = require("expo-font") as {
      loadAsync?: (map: Record<string, number>) => Promise<void>;
    };
    if (typeof ExpoFont?.loadAsync !== "function") return;
    const rnFontMap: Record<string, number> = {};
    for (const entry of BUNDLED_FONTS) {
      if (entry.rnFamily) {
        rnFontMap[entry.rnFamily] = entry.assetModule;
      }
    }
    await ExpoFont.loadAsync(rnFontMap);
  } catch {
    // ExpoFontLoader is optional; Skia font registration continues independently.
  }
}

async function loadAllSkiaFonts(): Promise<SkTypefaceFontProvider | undefined> {
  const provider = Skia.TypefaceFontProvider.Make();
  const loadedEntries = await Promise.all(
    BUNDLED_FONTS.map(async (entry) => {
      try {
        const uri = await resolveFontUri(entry.assetModule);
        if (!uri) return null;
        const data = await Skia.Data.fromURI(uri);
        const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(data);
        if (!typeface) return null;
        return { entry, typeface };
      } catch (error) {
        console.warn(`[skiaFonts] failed to load ${entry.key}:`, error);
        return null;
      }
    }),
  );

  let registeredCount = 0;
  for (const item of loadedEntries) {
    if (!item) continue;
    const tf: SkTypeface = item.typeface;
    for (const family of item.entry.families) {
      provider.registerFont(tf, family);
    }
    registeredCount++;
  }

  if (registeredCount === 0) {
    return undefined;
  }

  cachedProvider = provider;
  void registerRnFontsIfSupported();
  loadedListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore listener errors
    }
  });
  return provider;
}

export function getSkiaFontProvider(): SkTypefaceFontProvider | undefined {
  return cachedProvider;
}

export function ensureSkiaFontsLoaded(): Promise<SkTypefaceFontProvider | undefined> {
  if (cachedProvider) return Promise.resolve(cachedProvider);
  if (!loadingPromise) {
    loadingPromise = loadAllSkiaFonts().catch((error) => {
      console.warn("[skiaFonts] initialization failed:", error);
      loadingPromise = null;
      return undefined;
    });
  }
  return loadingPromise;
}

export function useSkiaFontsLoaded(): boolean {
  const [ready, setReady] = useState(() => Boolean(cachedProvider));

  useEffect(() => {
    if (cachedProvider) {
      setReady(true);
      return;
    }
    let active = true;
    const onLoaded = () => {
      if (active && cachedProvider) setReady(true);
    };
    loadedListeners.add(onLoaded);
    void ensureSkiaFontsLoaded().then((provider) => {
      if (active && provider) setReady(true);
    });
    return () => {
      active = false;
      loadedListeners.delete(onLoaded);
    };
  }, []);

  return ready;
}

export function parseCssFontFamilies(fontFamily?: string | null): string[] | undefined {
  if (!fontFamily) return undefined;
  const families = fontFamily
    .split(",")
    .map((family) => family.trim().replace(/^['"]|['"]$/g, ""))
    .filter(Boolean);
  return families.length > 0 ? families : undefined;
}
