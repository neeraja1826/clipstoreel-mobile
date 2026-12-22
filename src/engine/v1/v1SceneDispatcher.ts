import type { SkImage } from "@shopify/react-native-skia";
import type { BeatCutSpec, TemplateSpecV1 } from "../templateSpec";
import { getFrameState, getPreviousCutState } from "../frameMath";
import {
  getVacchindiammaVideoFrames,
} from "../legacy/vacchindiamma";
import { CUSTOM_V1_RENDERERS_A } from "./v1CustomRenderers";
import { CUSTOM_V1_RENDERERS_B } from "./v1CustomRenderersB";
import { drawFeaturedV1Scene, hasFeaturedV1SceneRenderer } from "./featuredV1Renderer";
import type { SkiaCanvas } from "./v1SkiaPrimitives";

const ALL_CUSTOM_RENDERERS = {
  ...CUSTOM_V1_RENDERERS_A,
  ...CUSTOM_V1_RENDERERS_B,
};

export function hasCustomV1SceneRenderer(templateId: string): boolean {
  return Boolean(ALL_CUSTOM_RENDERERS[templateId]);
}

export function drawCustomV1Scene(
  canvas: SkiaCanvas,
  options: {
    spec: TemplateSpecV1;
    frame: number;
    images: (SkImage | null)[];
    featureVideoImage?: SkImage | null;
    fixedMediaImages?: Record<string, SkImage | null>;
    textValues: Record<string, string>;
  },
): boolean {
  if (
    drawFeaturedV1Scene(canvas, {
      spec: options.spec,
      frame: options.frame,
      images: options.images,
      featureVideoImage: options.featureVideoImage,
    })
  ) {
    return true;
  }
  const renderer = ALL_CUSTOM_RENDERERS[options.spec.id];
  if (!renderer) return false;
  renderer(canvas, options);
  return true;
}

export type ActiveSlotRequest = {
  /** Index inside images array (0..maxSlots-1, or "feature", or fixed src key) */
  id: string;
  slotIndex: number | null;
  fixedMediaSrc?: string;
  usesFeatureVideo?: boolean;
  sourceFrame: number;
};

/**
 * Computes which media sources (user slots, feature video, or fixed video) are
 * visible at a given timeline frame for V1 live preview and export frame extraction.
 */
export function getV1ActiveMediaAtFrame(
  spec: TemplateSpecV1,
  frame: number,
): ActiveSlotRequest[] {
  if (spec.id === "vacchindiamma") {
    return getVacchindiammaVideoFrames(frame).map((item) => ({
      id: String(item.slotIndex),
      slotIndex: item.slotIndex,
      sourceFrame: item.sourceFrame,
    }));
  }

  const cut: BeatCutSpec | undefined =
    spec.cuts.find((c) => frame >= c.startFrame && frame < c.endFrame) ??
    (frame >= spec.baseDurationFrames ? spec.cuts[spec.cuts.length - 1] : undefined);

  if (!cut) return [];

  const localFrame = Math.max(0, frame - cut.startFrame);
  const requests: ActiveSlotRequest[] = [];

  if (cut.fixedMediaSrc) {
    requests.push({
      id: `fixed:${cut.fixedMediaSrc}`,
      slotIndex: null,
      fixedMediaSrc: cut.fixedMediaSrc,
      sourceFrame: localFrame,
    });
  } else if (cut.usesFeatureVideo) {
    requests.push({
      id: "feature",
      slotIndex: null,
      usesFeatureVideo: true,
      sourceFrame: localFrame,
    });
  } else {
    requests.push({
      id: String(cut.slotIndex),
      slotIndex: cut.slotIndex,
      sourceFrame: localFrame,
    });
  }

  if (cut.extraSlotIndices?.length) {
    for (const extra of cut.extraSlotIndices) {
      if (requests.some((r) => r.slotIndex === extra)) continue;
      requests.push({
        id: String(extra),
        slotIndex: extra,
        sourceFrame: localFrame,
      });
    }
  }

  if (spec.id === "beast") {
    if (frame < 6) return [];
    if (frame < 123) {
      const lastVisibleSlot = frame < 30 ? 0 : frame < 48 ? 1 : 2;
      return requests.filter(
        (request) =>
          request.slotIndex !== null && request.slotIndex <= lastVisibleSlot,
      );
    }
    return requests.filter((request) => request.slotIndex === cut.slotIndex);
  }

  // Include previous cut during transitions, crossfades, and blurred-underlay cuts
  const state = getFrameState(spec, frame);
  if (
    state &&
    state.localFrame < 24 &&
    (cut.transitionIn === "diagonal-wipe" ||
      cut.crossfadeInFrames ||
      hasCustomV1SceneRenderer(spec.id) ||
      hasFeaturedV1SceneRenderer(spec.id))
  ) {
    const prev = getPreviousCutState(spec, state.cutIndex);
    if (prev && !requests.some((r) => r.slotIndex === prev.slotIndex)) {
      requests.push({
        id: String(prev.slotIndex),
        slotIndex: prev.slotIndex,
        sourceFrame: prev.localFrame,
      });
    }
  }

  return requests;
}
