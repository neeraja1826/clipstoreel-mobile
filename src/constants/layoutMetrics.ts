export const LAYOUT_METRICS = {
  baseWidth: 1080,
  baseHeight: 1920,
  gapXRatio: 6 / 1080,
  gapYRatio: 6 / 1920,
} as const;

export function getLayoutGap(width: number, height: number) {
  return {
    x: width * LAYOUT_METRICS.gapXRatio,
    y: height * LAYOUT_METRICS.gapYRatio,
  };
}
