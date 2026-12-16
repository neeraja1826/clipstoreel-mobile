import { getLayoutGap } from "../constants/layoutMetrics";

export type TemplateLayout =
  | "full"
  | "vertical-2"
  | "vertical-3"
  | "horizontal-2"
  | "grid-2x2"
  | "framed-card";

export type LayoutCell = {
  slotIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export function getLayoutCells(
  layout: TemplateLayout | undefined,
  primarySlot: number,
  extraSlots: number[] = [],
  width: number,
  height: number
): LayoutCell[] {
  const slots = [primarySlot, ...extraSlots];

  const gap = Math.round(getLayoutGap(width, height).x);
  const halfWidth = (width - gap) / 2;
  const thirdWidth = (width - gap * 2) / 3;
  const halfHeight = (height - gap) / 2;

  const positions: Record<
    string,
    Omit<LayoutCell, "slotIndex">[]
  > = {
    "vertical-2": [
      { x: 0, y: 0, width: halfWidth, height },
      { x: halfWidth + gap, y: 0, width: halfWidth, height },
    ],

    "vertical-3": [
      { x: 0, y: 0, width: thirdWidth, height },
      { x: thirdWidth + gap, y: 0, width: thirdWidth, height },
      { x: (thirdWidth + gap) * 2, y: 0, width: thirdWidth, height },
    ],

    "horizontal-2": [
      { x: 0, y: 0, width, height: halfHeight },
      { x: 0, y: halfHeight + gap, width, height: halfHeight },
    ],

    "grid-2x2": [
      { x: 0, y: 0, width: halfWidth, height: halfHeight },
      { x: halfWidth + gap, y: 0, width: halfWidth, height: halfHeight },
      { x: 0, y: halfHeight + gap, width: halfWidth, height: halfHeight },
      {
        x: halfWidth + gap,
        y: halfHeight + gap,
        width: halfWidth,
        height: halfHeight,
      },
    ],
  };

  if (
    layout === "full" ||
    layout === "framed-card" ||
    !layout
  ) {
    return [{
      slotIndex: primarySlot,
      x: 0,
      y: 0,
      width,
      height,
    }];
  }

  return (positions[layout] ?? []).flatMap(
    (position, index) => {
      const slotIndex = slots[index];

      if (slotIndex === undefined) return [];

      return [{ ...position, slotIndex }];
    }
  );
}
