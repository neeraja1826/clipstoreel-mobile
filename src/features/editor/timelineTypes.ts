export interface TimelineCut {
  startFrame: number;
  endFrame: number;
  slotIndex: number;
  motion?: string;
  transitionIn?: string;
  filter?: string;
  layout?: string;
  extraSlotIndices?: number[];
}

export interface TimelineTextOverlay {
  id: string;
  startFrame: number;
  endFrame: number;
  textKey?: string;
  defaultText: string;
  subTextKey?: string;
  defaultSubText?: string;
  style?:
    | "cinematic-title"
    | "impact-slam"
    | "glitch-banner"
    | "minimal-pill"
    | "lower-third"
    | "lyric-serif-italic"
    | "cinematic-tracking"
    | "word-pop-spring";
  accentColor?: string;
  positionY?: "top" | "center" | "bottom";
}

export interface TimelineSpec {
  fps: number;
  width: number;
  height: number;
  baseDurationFrames: number;
  cuts: TimelineCut[];
  textOverlays?: TimelineTextOverlay[];
}

export interface TimelineSegment {
  id: string;
  startFrame: number;
  endFrame: number;
  durationFrames: number;
  startTimeMs: number;
  endTimeMs: number;
  slotIndex: number;
  motion: string;
  transitionIn: string;
  filter: string;
  layout: string;
  extraSlotIndices: number[];
}
