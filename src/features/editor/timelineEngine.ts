import type {
  TimelineSpec,
  TimelineSegment,
} from "./timelineTypes";

export function buildTimeline(
  spec: TimelineSpec
): TimelineSegment[] {
  if (spec.fps <= 0) {
    throw new Error("Invalid template FPS.");
  }

  if (spec.width <= 0 || spec.height <= 0) {
    throw new Error("Invalid template dimensions.");
  }

  if (spec.baseDurationFrames <= 0) {
    throw new Error("Invalid template duration.");
  }

  const sortedCuts = [...spec.cuts].sort(
    (a, b) => a.startFrame - b.startFrame
  );

  let previousEndFrame = 0;

  return sortedCuts.map((cut, index) => {
    if (
      cut.startFrame < 0 ||
      cut.endFrame <= cut.startFrame ||
      cut.endFrame > spec.baseDurationFrames
    ) {
      throw new Error(`Invalid timeline cut at index ${index}.`);
    }

    if (cut.startFrame < previousEndFrame) {
      throw new Error(`Overlapping timeline cuts at index ${index}.`);
    }

    previousEndFrame = cut.endFrame;

    const durationFrames = cut.endFrame - cut.startFrame;

    return {
      id: `cut-${index}`,
      startFrame: cut.startFrame,
      endFrame: cut.endFrame,
      durationFrames,
      startTimeMs: (cut.startFrame / spec.fps) * 1000,
      endTimeMs: (cut.endFrame / spec.fps) * 1000,
      slotIndex: cut.slotIndex,
      motion: cut.motion ?? "static",
      transitionIn: cut.transitionIn ?? "cut",
      filter: cut.filter ?? "none",
      layout: cut.layout ?? "full",
      extraSlotIndices: cut.extraSlotIndices ?? [],
    };
  });
}

export function getTimelineDurationMs(
  spec: TimelineSpec
): number {
  return (spec.baseDurationFrames / spec.fps) * 1000;
}

export function getActiveSegment(
  segments: TimelineSegment[],
  frame: number
): TimelineSegment | null {
  return (
    segments.find(
      (segment) =>
        frame >= segment.startFrame &&
        frame < segment.endFrame
    ) ?? null
  );
}
