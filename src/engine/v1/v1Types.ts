import type {
  BeatCutSpec,
  BeatFilterType,
  BeatLightFxType,
  BeatMotionType,
  BeatSplitLayout,
  BeatTransitionInType,
  TemplateSpecV1,
} from "../templateSpec";
import type { TemplateFeatureVideoConfig, TemplateItem } from "../../types/template";

export type V1TemplateEntry = {
  template: TemplateItem;
  spec: TemplateSpecV1;
};

export const buildDefaultPhotos = (id: string, count: number): string[] =>
  Array.from({ length: count }, (_, index) => `/defaults/${id}/${index + 1}.jpg`);

export const buildDefaultVideos = (id: string, count: number): string[] =>
  Array.from(
    { length: count },
    (_, index) => `/defaults/${id}/${index + 1}.mp4#video`,
  );

export const buildIndexedPngs = (id: string, count: number): string[] =>
  Array.from({ length: count }, (_, index) => `/defaults/${id}/${index + 1}.png`);

export function makeV1Template(
  fields: Omit<
    TemplateItem,
    | "engineType"
    | "schemaVersion"
    | "minEngineVersion"
    | "isMobileReady"
    | "displayOrder"
    | "updatedAt"
    | "keywords"
    | "slotLabels"
    | "igCaption"
    | "isPremium"
  > & {
    keywords?: string[];
    slotLabels?: string[];
    igCaption?: string;
    isPremium?: boolean;
    featureVideo?: TemplateFeatureVideoConfig;
  },
): TemplateItem {
  return {
    ...fields,
    keywords: fields.keywords ?? [],
    slotLabels: fields.slotLabels ?? [],
    igCaption: fields.igCaption ?? `${fields.title} ✨`,
    engineType: "json_v1",
    schemaVersion: 1,
    minEngineVersion: 1,
    isPremium: Boolean(fields.isPremium),
    isMobileReady: true,
    displayOrder: null,
    updatedAt: "",
  };
}

export function buildCutsFromBeatFrames(
  beatFrames: number[],
  baseDurationFrames: number,
  buildCut: (
    startFrame: number,
    endFrame: number,
    cutIndex: number,
  ) => BeatCutSpec,
): BeatCutSpec[] {
  return beatFrames.map((startFrame, cutIndex) => {
    const endFrame =
      cutIndex < beatFrames.length - 1
        ? beatFrames[cutIndex + 1]
        : baseDurationFrames;
    return buildCut(startFrame, endFrame, cutIndex);
  });
}

export type QuickCutOptions = {
  motion?: BeatMotionType;
  transitionIn?: BeatTransitionInType;
  filter?: BeatFilterType;
  layout?: BeatSplitLayout;
  flashColor?: string;
  flashOpacity?: number;
  flashDurationFrames?: number;
  flashBlendScreen?: boolean;
  lightFx?: BeatLightFxType;
  lightFxIntensity?: number;
  lightFxFrames?: number;
  crossfadeInFrames?: number;
  scaleStart?: number;
  scaleEnd?: number;
};
