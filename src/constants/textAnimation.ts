export const TEXT_ANIMATION = {
  entranceSpring: {
    damping: 16,
    stiffness: 210,
    mass: 0.7,
  },
  wordPopSpring: {
    damping: 9,
    stiffness: 180,
    mass: 0.6,
  },
  wordDelayFrames: 3,
  exitFadeFrames: 6,
} as const;

/**
 * Text overlay sizes (font sizes, paddings, offsets) are authored in logical
 * pixels for a frame of this width. Both the preview and the exporter scale
 * from this reference so overlays look identical on every screen and in the
 * exported video.
 */
export const TEXT_OVERLAY_REFERENCE_WIDTH = 360;
