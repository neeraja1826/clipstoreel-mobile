import { BlendMode, Skia, type SkImage } from "@shopify/react-native-skia";
import type { TemplateSpecV1 } from "../templateSpec";
import { getSpringProgress } from "../v1TextOverlay";
import {
  buildColorFilterMatrix,
  clamp,
  drawCoverImage,
  drawScreenFlash,
  getImageAt,
  lerp,
  safeSkColor,
  type SkiaCanvas,
} from "./v1SkiaPrimitives";

export type FeaturedRenderContext = {
  spec: TemplateSpecV1;
  frame: number;
  images: (SkImage | null)[];
  featureVideoImage?: SkImage | null;
};

const clearBlack = (canvas: SkiaCanvas, w: number, h: number) => {
  const p = Skia.Paint();
  p.setColor(safeSkColor("#000000"));
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), p);
  p.dispose();
};

function findCut(spec: TemplateSpecV1, frame: number) {
  const cuts = spec.cuts;
  let cutIndex = 0;
  for (let i = cuts.length - 1; i >= 0; i--) {
    if (frame >= cuts[i].startFrame) {
      cutIndex = i;
      break;
    }
  }
  const cut = cuts[cutIndex];
  const localFrame = Math.max(0, frame - cut.startFrame);
  const slotDuration = Math.max(1, cut.endFrame - cut.startFrame);
  return { cut, cutIndex, localFrame, slotDuration };
}

function drawBlurredUnderlayCut(
  canvas: SkiaCanvas,
  w: number,
  h: number,
  prevImg: SkImage | null,
  activeImg: SkImage | null,
  underlayOpacity: number,
  underlayScale: number,
  underlayBlur: number,
  fgOpacity: number,
  fgScale: number,
  fgRotateDeg = 0,
  fgTranslateY = 0,
) {
  if (underlayOpacity > 0.004 && prevImg) {
    drawCoverImage(canvas, prevImg, 0, 0, w, h, {
      opacity: underlayOpacity,
      scale: Math.max(1.04, underlayScale),
      blur: underlayBlur,
    });
  }
  drawCoverImage(canvas, activeImg, 0, 0, w, h, {
    opacity: fgOpacity,
    scale: fgScale,
    rotateDeg: fgRotateDeg,
    translateY: fgTranslateY,
  });
}

const FEATURED_RENDERERS: Record<
  string,
  (canvas: SkiaCanvas, ctx: FeaturedRenderContext) => void
> = {
  "tranquil-rush": (canvas, { spec, frame, images, featureVideoImage }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    if (cutIndex === 0) {
      const sc = lerp(1.0, 1.08, clamp(localFrame / 236, 0, 1));
      drawCoverImage(canvas, featureVideoImage ?? getImageAt(images, 0), 0, 0, w, h, {
        scale: sc,
      });
      return;
    }

    const active = getImageAt(images, cut.slotIndex);
    const sc = localFrame === 0 ? 1.03 : 1.0;
    const brightness = cutIndex % 2 === 0 ? 0.85 : 1.0;
    drawCoverImage(canvas, active, 0, 0, w, h, {
      scale: sc,
      matrix: brightness !== 1 ? buildColorFilterMatrix({ brightness }) : undefined,
    });
    if (cutIndex % 2 !== 0) {
      const flash = lerp(0.2, 0, clamp(localFrame / 2, 0, 1));
      drawScreenFlash(canvas, w, h, "#FFFFFF", flash, true);
    }
  },

  "vibe-sync": (canvas, { spec, frame, images, featureVideoImage }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    if (cutIndex === 0) {
      const sc = lerp(1.0, 1.15, clamp(localFrame / 66, 0, 1));
      drawCoverImage(canvas, featureVideoImage ?? getImageAt(images, 0), 0, 0, w, h, {
        scale: sc,
      });
      return;
    }

    const spr = getSpringProgress(localFrame, spec.fps, {
      damping: 12,
      stiffness: 200,
      mass: 1,
    });
    const sc = lerp(1.1, 1.0, spr);
    const contrast =
      cutIndex % 2 !== 0 ? lerp(1.3, 1.0, clamp(localFrame / 10, 0, 1)) : 1;
    drawCoverImage(canvas, getImageAt(images, cut.slotIndex), 0, 0, w, h, {
      scale: sc,
      matrix: contrast !== 1 ? buildColorFilterMatrix({ contrast }) : undefined,
    });
    if (cutIndex % 2 === 0) {
      drawScreenFlash(canvas, w, h, "#FFFFFF", lerp(0.3, 0, clamp(localFrame / 5, 0, 1)), true);
    }
  },

  "retro-disco-shift": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame, slotDuration } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    let sc = 1.0;
    let brightness = 1.0;
    let flash = 0;

    if (slotDuration > 40) {
      sc = lerp(1.0, 1.1, clamp(localFrame / slotDuration, 0, 1));
    } else if (slotDuration <= 15) {
      sc = localFrame === 0 ? 1.06 : 1.0;
      brightness = 1.05;
      if (cutIndex % 2 === 0) {
        flash = lerp(0.3, 0, clamp(localFrame / 3, 0, 1));
      }
    } else {
      const spr = getSpringProgress(localFrame, spec.fps, {
        damping: 14,
        stiffness: 140,
        mass: 0.7,
      });
      sc = lerp(1.08, 1.0, spr);
      brightness = lerp(1.05, 0.95, clamp(localFrame / slotDuration, 0, 1));
    }

    drawCoverImage(canvas, getImageAt(images, cut.slotIndex), 0, 0, w, h, {
      scale: sc,
      matrix: brightness !== 1 ? buildColorFilterMatrix({ brightness }) : undefined,
    });
    drawScreenFlash(canvas, w, h, "#FBCFE8", flash, true);
  },

  "rapid-photo-dump": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    const { cut, localFrame } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    const spr = getSpringProgress(localFrame, spec.fps, {
      damping: 14,
      stiffness: 180,
      mass: 0.6,
    });
    drawCoverImage(canvas, getImageAt(images, cut.slotIndex), 0, 0, w, h, {
      scale: lerp(1.06, 1.0, spr),
    });
    drawScreenFlash(canvas, w, h, "#FFFFFF", lerp(0.15, 0, clamp(localFrame / 3, 0, 1)), true);
  },

  "seamless-swap": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame, slotDuration } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    const activeImg = getImageAt(images, cut.slotIndex);
    const prevImg =
      cutIndex > 0 ? getImageAt(images, spec.cuts[cutIndex - 1].slotIndex) : null;

    let sc = 1.0;
    let opacity = 1.0;
    let flash = 0;
    let underlayScale = 1.0;
    let underlayOpacity = 0;
    let rotDeg = 0;

    if (slotDuration <= 4) {
      sc = localFrame === 0 ? 1.05 : 1.0;
      flash = localFrame === 0 ? 0.3 : 0;
    } else if (slotDuration >= 20) {
      const spr = getSpringProgress(localFrame, spec.fps, {
        damping: 14,
        stiffness: 120,
        mass: 0.8,
      });
      const punch = lerp(1.1, 1.0, spr);
      const drift = lerp(1.0, 1.03, clamp(localFrame / slotDuration, 0, 1));
      sc = punch * drift;
      if (localFrame < 5) {
        underlayScale = lerp(1.0, 1.05, localFrame / 5);
        underlayOpacity = lerp(0.5, 0, localFrame / 5);
        opacity = lerp(0.3, 1.0, clamp(localFrame / 4, 0, 1));
      }
      flash = lerp(0.4, 0, clamp(localFrame / 3, 0, 1));
    } else {
      const spr = getSpringProgress(localFrame, spec.fps, {
        damping: 12,
        stiffness: 180,
        mass: 0.6,
      });
      sc = lerp(1.08, 1.0, spr);
      rotDeg = lerp(cutIndex % 2 === 0 ? 1.5 : -1.5, 0, spr);
      if (localFrame < 3) {
        underlayOpacity = lerp(0.4, 0, localFrame / 3);
      }
      flash = lerp(0.2, 0, clamp(localFrame / 2, 0, 1));
    }

    drawBlurredUnderlayCut(
      canvas,
      w,
      h,
      prevImg,
      activeImg,
      underlayOpacity,
      underlayScale,
      8,
      opacity,
      sc,
      rotDeg,
    );
    drawScreenFlash(canvas, w, h, "#FFFFFF", flash, true);
  },

  "groove-swap": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame, slotDuration } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    const activeImg = getImageAt(images, cut.slotIndex);
    const prevImg =
      cutIndex > 0 ? getImageAt(images, spec.cuts[cutIndex - 1].slotIndex) : null;
    const spr = getSpringProgress(localFrame, spec.fps, {
      damping: 14,
      stiffness: 140,
      mass: 0.8,
    });
    const sc = lerp(1.1, 1.0, spr) * lerp(1.0, 1.02, clamp(localFrame / slotDuration, 0, 1));
    const flash = lerp(0.3, 0, clamp(localFrame / 4, 0, 1));
    const underlayOpacity = localFrame < 6 ? lerp(0.5, 0, localFrame / 6) : 0;
    const underlayScale = localFrame < 6 ? lerp(1.0, 1.05, localFrame / 6) : 1;
    const fgOpacity = localFrame < 6 ? lerp(0.3, 1.0, clamp(localFrame / 4, 0, 1)) : 1;

    drawBlurredUnderlayCut(
      canvas,
      w,
      h,
      prevImg,
      activeImg,
      underlayOpacity,
      underlayScale,
      6,
      fgOpacity,
      sc,
    );
    drawScreenFlash(canvas, w, h, "#FFFFFF", flash, true);
  },

  "speed-ramp-drift": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame, slotDuration } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    const activeImg = getImageAt(images, cut.slotIndex);
    const prevImg =
      cutIndex > 0 ? getImageAt(images, spec.cuts[cutIndex - 1].slotIndex) : null;

    let sc = 1.0;
    let opacity = 1.0;
    let flash = 0;
    let underlayScale = 1.0;
    let underlayOpacity = 0;
    let rotDeg = 0;

    if (slotDuration <= 3) {
      sc = localFrame === 0 ? 1.04 : 1.0;
      flash = localFrame === 0 ? 0.22 : 0;
    } else if (slotDuration >= 14) {
      const spr = getSpringProgress(localFrame, spec.fps, {
        damping: 14,
        stiffness: 120,
        mass: 0.8,
      });
      sc = lerp(1.14, 1.0, spr) * lerp(1.0, 1.03, clamp(localFrame / slotDuration, 0, 1));
      if (localFrame < 5) {
        underlayScale = lerp(1.0, 1.05, localFrame / 5);
        underlayOpacity = lerp(0.5, 0, localFrame / 5);
        opacity = lerp(0.35, 1.0, clamp(localFrame / 4, 0, 1));
      }
      flash = lerp(0.35, 0, clamp(localFrame / 3, 0, 1));
    } else {
      const spr = getSpringProgress(localFrame, spec.fps, {
        damping: 12,
        stiffness: 180,
        mass: 0.6,
      });
      sc = lerp(1.08, 1.0, spr);
      rotDeg = lerp(cutIndex % 2 === 0 ? 1.2 : -1.2, 0, spr);
      if (localFrame < 3 && slotDuration >= 6) {
        underlayOpacity = lerp(0.35, 0, localFrame / 3);
      }
      flash = lerp(0.18, 0, clamp(localFrame / 2, 0, 1));
    }

    drawBlurredUnderlayCut(
      canvas,
      w,
      h,
      prevImg,
      activeImg,
      underlayOpacity,
      underlayScale,
      8,
      opacity,
      sc,
      rotDeg,
    );
    drawScreenFlash(canvas, w, h, "#FFFFFF", flash, true);
  },

  "minimal-cinematic": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame, slotDuration } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    const activeImg = getImageAt(images, cut.slotIndex);
    const prevImg =
      cutIndex > 0 ? getImageAt(images, spec.cuts[cutIndex - 1].slotIndex) : null;

    let sc = 1.0;
    let opacity = 1.0;
    let flash = 0;
    let underlayScale = 1.0;
    let underlayOpacity = 0;
    let translateY = 0;

    if (slotDuration <= 2) {
      sc = 1.03;
      flash = 0.25;
    } else if (slotDuration >= 25) {
      const p = clamp(localFrame / slotDuration, 0, 1);
      sc = lerp(1.02, 1.08, p);
      translateY = (lerp(1.0, -1.0, p) / 100) * h;
      if (localFrame < 5) {
        underlayScale = lerp(1.0, 1.05, localFrame / 5);
        underlayOpacity = lerp(0.6, 0, localFrame / 5);
        opacity = lerp(0.4, 1.0, clamp(localFrame / 4, 0, 1));
      }
      flash = lerp(0.3, 0, clamp(localFrame / 3, 0, 1));
    } else {
      const spr = getSpringProgress(localFrame, spec.fps, {
        damping: 14,
        stiffness: 135,
        mass: 0.65,
      });
      sc = lerp(1.09, 1.0, spr) * lerp(1.0, 1.025, clamp(localFrame / slotDuration, 0, 1));
      if (localFrame < 4) {
        underlayScale = lerp(1.0, 1.04, localFrame / 4);
        underlayOpacity = lerp(0.45, 0, localFrame / 4);
        opacity = lerp(0.5, 1.0, clamp(localFrame / 3, 0, 1));
      }
      flash = lerp(0.22, 0, clamp(localFrame / 2, 0, 1));
    }

    drawBlurredUnderlayCut(
      canvas,
      w,
      h,
      prevImg,
      activeImg,
      underlayOpacity,
      underlayScale,
      6,
      opacity,
      sc,
      0,
      translateY,
    );
    drawScreenFlash(canvas, w, h, "#FFFFFF", flash, true);
  },

  "snow-drop-winter": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame, slotDuration } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    const activeImg = getImageAt(images, cut.slotIndex);
    const prevImg =
      cutIndex > 0 ? getImageAt(images, spec.cuts[cutIndex - 1].slotIndex) : null;

    let sc = 1.0;
    let opacity = 1.0;
    let flash = 0;
    let underlayScale = 1.0;
    let underlayOpacity = 0;
    let translateY = 0;

    if (slotDuration > 60) {
      const p = clamp(localFrame / slotDuration, 0, 1);
      sc = lerp(1.0, 1.15, p);
      translateY = (lerp(1.5, -1.5, p) / 100) * h;
    } else if (slotDuration <= 8) {
      sc = localFrame === 0 ? 1.06 : 1.0;
      flash = localFrame === 0 ? 0.35 : 0;
    } else {
      const spr = getSpringProgress(localFrame, spec.fps, {
        damping: 13,
        stiffness: 140,
        mass: 0.7,
      });
      sc = lerp(1.12, 1.0, spr);
      if (localFrame < 5) {
        underlayScale = lerp(1.0, 1.06, localFrame / 5);
        underlayOpacity = lerp(0.5, 0, localFrame / 5);
        opacity = lerp(0.4, 1.0, clamp(localFrame / 4, 0, 1));
      }
      flash = lerp(0.3, 0, clamp(localFrame / 3, 0, 1));
    }

    drawBlurredUnderlayCut(
      canvas,
      w,
      h,
      prevImg,
      activeImg,
      underlayOpacity,
      underlayScale,
      6,
      opacity,
      sc,
      0,
      translateY,
    );
    drawScreenFlash(canvas, w, h, "#E0F2FE", flash, true);
  },

  "mixed-media-flow": (canvas, { spec, frame, images, featureVideoImage }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    if (cutIndex === 8) {
      const sc = lerp(1.0, 1.15, clamp(localFrame / 72, 0, 1));
      drawCoverImage(canvas, featureVideoImage ?? getImageAt(images, 0), 0, 0, w, h, {
        scale: sc,
      });
      return;
    }

    const active = getImageAt(images, cut.slotIndex);
    if (cutIndex > 8) {
      drawCoverImage(canvas, active, 0, 0, w, h, {
        scale: localFrame === 0 ? 1.05 : 1.0,
      });
      drawScreenFlash(canvas, w, h, "#FFFFFF", localFrame === 0 ? 0.2 : 0, true);
    } else {
      const spr = getSpringProgress(localFrame, spec.fps, {
        damping: 14,
        stiffness: 160,
        mass: 0.6,
      });
      drawCoverImage(canvas, active, 0, 0, w, h, {
        scale: lerp(1.08, 1.0, spr),
      });
      drawScreenFlash(canvas, w, h, "#FFFFFF", lerp(0.15, 0, clamp(localFrame / 3, 0, 1)), true);
    }
  },

  "pendulum-flow": (canvas, { spec, frame, images, featureVideoImage }) => {
    const { width: w, height: h } = spec;
    const { cut, cutIndex, localFrame } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    if (cutIndex === 0) {
      drawCoverImage(canvas, featureVideoImage ?? getImageAt(images, 0), 0, 0, w, h, {
        scale: lerp(1.0, 1.15, clamp(localFrame / 72, 0, 1)),
        originYRatio: 1,
      });
      return;
    }

    const spr = getSpringProgress(localFrame, spec.fps, {
      damping: 12,
      stiffness: 140,
      mass: 0.6,
    });
    const startAngle = cutIndex % 2 === 0 ? 15 : -15;
    drawCoverImage(canvas, getImageAt(images, cut.slotIndex), 0, 0, w, h, {
      rotateDeg: lerp(startAngle, 0, spr),
      scale: lerp(1.18, 1.05, spr),
      originYRatio: 1,
    });
    drawScreenFlash(canvas, w, h, "#FFFFFF", lerp(0.25, 0, clamp(localFrame / 4, 0, 1)), true);
  },

  "serene-cinematic-drift": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    clearBlack(canvas, w, h);
    const starts = [0, 58, 95, 132, 169, 205, 242, 278];
    const crossfade = 12;
    starts.forEach((st, idx) => {
      const next = idx < starts.length - 1 ? starts[idx + 1] + crossfade : spec.baseDurationFrames;
      if (frame < st || frame >= next) return;
      const lf = frame - st;
      const op = idx === 0 ? 1 : clamp(lf / crossfade, 0, 1);
      const sc = lerp(1.0, 1.06, clamp(lf / 150, 0, 1));
      drawCoverImage(canvas, getImageAt(images, idx), 0, 0, w, h, {
        opacity: op,
        scale: sc,
      });
    });
  },

  "grand-horizon-flow": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    clearBlack(canvas, w, h);
    const starts = [0, 80, 110, 143, 173, 202, 231, 262, 291, 323, 354, 383, 413];
    const crossfade = 12;
    starts.forEach((st, idx) => {
      const next = idx < starts.length - 1 ? starts[idx + 1] + crossfade : spec.baseDurationFrames;
      if (frame < st || frame >= next) return;
      const lf = frame - st;
      const op = idx === 0 ? 1 : clamp(lf / crossfade, 0, 1);
      const sc = lerp(1.0, 1.07, clamp(lf / 150, 0, 1));
      drawCoverImage(canvas, getImageAt(images, idx), 0, 0, w, h, {
        opacity: op,
        scale: sc,
      });
    });
  },

  "frostlight-flicker": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    const { cut, localFrame, slotDuration } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    let sc = 1.0;
    let flash = 0;
    if (slotDuration < 10) {
      sc = localFrame === 0 ? 1.05 : 1.0;
      flash = localFrame === 0 ? 0.4 : 0;
    } else {
      const spr = getSpringProgress(localFrame, spec.fps, {
        damping: 14,
        stiffness: 130,
        mass: 0.8,
      });
      sc = lerp(1.08, 1.0, spr);
      flash = lerp(0.25, 0, clamp(localFrame / 6, 0, 1));
    }

    drawCoverImage(canvas, getImageAt(images, cut.slotIndex), 0, 0, w, h, { scale: sc });
    if (flash > 0.004) {
      const p = Skia.Paint();
      p.setColor(safeSkColor("#fef08a"));
      p.setAlphaf(flash);
      p.setBlendMode(BlendMode.Overlay);
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), p);
      p.dispose();
    }
  },

  "chill-pulse": (canvas, { spec, frame, images }) => {
    const { width: w, height: h } = spec;
    const { cut, localFrame } = findCut(spec, frame);
    clearBlack(canvas, w, h);

    const spr = getSpringProgress(localFrame, spec.fps, {
      damping: 16,
      stiffness: 120,
      mass: 0.9,
    });
    drawCoverImage(canvas, getImageAt(images, cut.slotIndex), 0, 0, w, h, {
      scale: lerp(1.08, 1.0, spr),
    });
  },
};

export function hasFeaturedV1SceneRenderer(templateId: string): boolean {
  return Boolean(FEATURED_RENDERERS[templateId]);
}

export function drawFeaturedV1Scene(
  canvas: SkiaCanvas,
  ctx: FeaturedRenderContext,
): boolean {
  const fn = FEATURED_RENDERERS[ctx.spec.id];
  if (!fn) return false;
  fn(canvas, ctx);
  return true;
}
