export type LayerEasing =
  | "linear"
  | "easeIn"
  | "easeOut"
  | "easeInOut"
  | "cubicOut"
  | "cubicInOut";

export type LayerBlendMode =
  | "normal"
  | "screen"
  | "multiply"
  | "overlay"
  | "lighten";

export interface KeyframePoint {
  frame: number;
  value: number;
  easing?: LayerEasing;
}

export type NumericTrack = number | KeyframePoint[];

export interface ClipPolygonKeyframe {
  frame: number;
  points: [number, number][];
  easing?: LayerEasing;
}

export interface ClipRectInset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ClipRectKeyframe extends ClipRectInset {
  frame: number;
  easing?: LayerEasing;
}

export type LayerClipPath =
  | { type: "polygon"; points: [number, number][] | ClipPolygonKeyframe[] }
  | { type: "rect"; inset: ClipRectInset | ClipRectKeyframe[] }
  | {
      type: "circle";
      radius: NumericTrack;
      cx?: NumericTrack;
      cy?: NumericTrack;
    };

export interface LayerFilterSpec {
  blur?: NumericTrack;
  saturation?: NumericTrack;
  brightness?: NumericTrack;
  contrast?: NumericTrack;
}

export interface LayerTransformSpec {
  x?: NumericTrack;
  y?: NumericTrack;
  width?: NumericTrack;
  height?: NumericTrack;
  scale?: NumericTrack;
  rotation?: NumericTrack;
  opacity?: NumericTrack;
  borderRadius?: NumericTrack;
}

export interface LayerBaseV2 {
  id: string;
  startFrame: number;
  endFrame: number;
  zIndex?: number;
  blendMode?: LayerBlendMode;
  transform?: LayerTransformSpec;
  clipPath?: LayerClipPath;
  filter?: LayerFilterSpec;
}

export interface MediaLayerV2 extends LayerBaseV2 {
  type: "media";
  slotIndex: number;
  mediaScale?: NumericTrack;
  mediaOffsetX?: NumericTrack;
  mediaOffsetY?: NumericTrack;
  objectPosition?: string;
}

export interface TextLayerV2 extends LayerBaseV2 {
  type: "text";
  textKey?: string;
  defaultText: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  strokeColor?: string;
  strokeWidth?: number;
  letterSpacing?: number;
  lineHeight?: number;
  textTransform?: "none" | "uppercase" | "lowercase";
  align?: "left" | "center" | "right";
  shadowColor?: string;
  shadowBlur?: number;
}

export interface ShapeLayerV2 extends LayerBaseV2 {
  type: "shape";
  fill?: string;
  gradient?: {
    angle?: number;
    stops: Array<{ color: string; offset: number }>;
  };
  shadowColor?: string;
  shadowBlur?: number;
}

export interface OverlayLayerV2 extends LayerBaseV2 {
  type: "overlay";
  src: string;
  mediaKind?: "image" | "video";
}

export type LayerSpecV2 =
  | MediaLayerV2
  | TextLayerV2
  | ShapeLayerV2
  | OverlayLayerV2;

export interface TemplateSpecV2 {
  schemaVersion: 2;
  minEngineVersion: number;
  fps: number;
  width: number;
  height: number;
  id: string;
  compositionId: string;
  audioSrc: string;
  baseDurationFrames: number;
  backgroundColor?: string;
  endFadeOutFrames?: number;
  layers: LayerSpecV2[];
  textControls?: {
    heading: string;
    subtitle?: string;
    accentColor: "amber" | "fuchsia";
    columns?: 2 | 3;
    showReset?: boolean;
    fields: Array<{
      key: string;
      label?: string;
      defaultValue: string;
      placeholder?: string;
      maxLength?: number;
      accent?: boolean;
      fullWidth?: boolean;
    }>;
  };
}

export type AnyTemplateSpec = import("./templateSpec").TemplateSpecV1 | TemplateSpecV2;

const VALID_LAYER_TYPES = new Set(["media", "text", "shape", "overlay"]);
const VALID_BLEND_MODES = new Set(["normal", "screen", "multiply", "overlay", "lighten"]);
const VALID_EASINGS = new Set([
  "linear",
  "easeIn",
  "easeOut",
  "easeInOut",
  "cubicOut",
  "cubicInOut",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateTrack(value: unknown, path: string): string | null {
  if (value === undefined || (typeof value === "number" && Number.isFinite(value))) {
    return null;
  }
  if (!Array.isArray(value)) return `${path} must be a number or keyframe array.`;
  let previousFrame = -Infinity;
  for (const [index, point] of value.entries()) {
    if (
      !isRecord(point) ||
      typeof point.frame !== "number" ||
      !Number.isFinite(point.frame) ||
      point.frame <= previousFrame ||
      typeof point.value !== "number" ||
      !Number.isFinite(point.value)
    ) {
      return `${path}[${index}] must have a finite, increasing frame and finite value.`;
    }
    if (
      point.easing !== undefined &&
      (typeof point.easing !== "string" || !VALID_EASINGS.has(point.easing))
    ) {
      return `${path}[${index}].easing is unsupported.`;
    }
    previousFrame = point.frame;
  }
  return null;
}

function validateTracks(
  value: unknown,
  fields: string[],
  path: string,
): string | null {
  if (value === undefined) return null;
  if (!isRecord(value)) return `${path} must be an object.`;
  for (const field of fields) {
    const error = validateTrack(value[field], `${path}.${field}`);
    if (error) return error;
  }
  return null;
}

function validatePointPairs(value: unknown, path: string): string | null {
  if (!Array.isArray(value) || value.length < 3) {
    return `${path} must contain at least three points.`;
  }
  for (const [index, point] of value.entries()) {
    if (
      !Array.isArray(point) ||
      point.length !== 2 ||
      !point.every((coordinate) =>
        typeof coordinate === "number" && Number.isFinite(coordinate),
      )
    ) {
      return `${path}[${index}] must be a finite [x, y] pair.`;
    }
  }
  return null;
}

function validateClipPath(value: unknown, path: string): string | null {
  if (value === undefined) return null;
  if (!isRecord(value)) return `${path} must be an object.`;
  if (value.type === "circle") {
    if (value.radius === undefined) return `${path}.radius is required.`;
    for (const field of ["radius", "cx", "cy"]) {
      const error = validateTrack(value[field], `${path}.${field}`);
      if (error) return error;
    }
    return null;
  }
  if (value.type === "polygon") {
    if (!Array.isArray(value.points) || value.points.length === 0) {
      return `${path}.points must be a non-empty array.`;
    }
    if (Array.isArray(value.points[0])) {
      return validatePointPairs(value.points, `${path}.points`);
    }
    let previousFrame = -Infinity;
    for (const [index, keyframe] of value.points.entries()) {
      if (
        !isRecord(keyframe) ||
        typeof keyframe.frame !== "number" ||
        !Number.isFinite(keyframe.frame) ||
        keyframe.frame <= previousFrame
      ) {
        return `${path}.points[${index}] has an invalid keyframe frame.`;
      }
      if (
        keyframe.easing !== undefined &&
        (typeof keyframe.easing !== "string" || !VALID_EASINGS.has(keyframe.easing))
      ) {
        return `${path}.points[${index}].easing is unsupported.`;
      }
      const error = validatePointPairs(keyframe.points, `${path}.points[${index}].points`);
      if (error) return error;
      previousFrame = keyframe.frame;
    }
    return null;
  }
  if (value.type === "rect") {
    const inset = value.inset;
    if (Array.isArray(inset)) {
      if (inset.length === 0) return `${path}.inset must not be empty.`;
      let previousFrame = -Infinity;
      for (const [index, keyframe] of inset.entries()) {
        if (
          !isRecord(keyframe) ||
          typeof keyframe.frame !== "number" ||
          !Number.isFinite(keyframe.frame) ||
          keyframe.frame <= previousFrame
        ) {
          return `${path}.inset[${index}] has an invalid keyframe frame.`;
        }
        if (
          keyframe.easing !== undefined &&
          (typeof keyframe.easing !== "string" || !VALID_EASINGS.has(keyframe.easing))
        ) {
          return `${path}.inset[${index}].easing is unsupported.`;
        }
        for (const side of ["top", "right", "bottom", "left"]) {
          if (typeof keyframe[side] !== "number" || !Number.isFinite(keyframe[side])) {
            return `${path}.inset[${index}].${side} must be finite.`;
          }
        }
        previousFrame = keyframe.frame;
      }
      return null;
    }
    if (!isRecord(inset)) return `${path}.inset must be an object or keyframe array.`;
    for (const side of ["top", "right", "bottom", "left"]) {
      if (typeof inset[side] !== "number" || !Number.isFinite(inset[side])) {
        return `${path}.inset.${side} must be finite.`;
      }
    }
    return null;
  }
  return `${path}.type is unsupported.`;
}

function validateLayer(layer: unknown, index: number): string | null {
  const path = `layers[${index}]`;
  if (!isRecord(layer)) return `${path} must be an object.`;
  if (typeof layer.id !== "string" || !layer.id.trim()) {
    return `${path}.id is required.`;
  }
  if (typeof layer.type !== "string" || !VALID_LAYER_TYPES.has(layer.type)) {
    return `${path}.type is unsupported.`;
  }
  if (
    typeof layer.startFrame !== "number" ||
    !Number.isFinite(layer.startFrame) ||
    layer.startFrame < 0 ||
    typeof layer.endFrame !== "number" ||
    !Number.isFinite(layer.endFrame) ||
    layer.endFrame <= layer.startFrame
  ) {
    return `${path} must have valid startFrame and endFrame values.`;
  }
  if (
    layer.blendMode !== undefined &&
    (typeof layer.blendMode !== "string" || !VALID_BLEND_MODES.has(layer.blendMode))
  ) {
    return `${path}.blendMode is unsupported.`;
  }
  if (
    layer.zIndex !== undefined &&
    (typeof layer.zIndex !== "number" || !Number.isFinite(layer.zIndex))
  ) {
    return `${path}.zIndex must be finite.`;
  }

  const trackErrors = [
    validateTracks(layer.transform, [
      "x", "y", "width", "height", "scale", "rotation", "opacity", "borderRadius",
    ], `${path}.transform`),
    validateTracks(layer.filter, ["blur", "saturation", "brightness", "contrast"], `${path}.filter`),
  ];
  const trackError = trackErrors.find(Boolean);
  if (trackError) return trackError;
  const clipError = validateClipPath(layer.clipPath, `${path}.clipPath`);
  if (clipError) return clipError;

  if (layer.type === "media") {
    if (
      typeof layer.slotIndex !== "number" ||
      !Number.isInteger(layer.slotIndex) ||
      layer.slotIndex < 0 ||
      layer.slotIndex > 100
    ) {
      return `${path}.slotIndex must be an integer from 0 to 100.`;
    }
    for (const field of ["mediaScale", "mediaOffsetX", "mediaOffsetY"]) {
      const error = validateTrack(layer[field], `${path}.${field}`);
      if (error) return error;
    }
    if (layer.objectPosition !== undefined && typeof layer.objectPosition !== "string") {
      return `${path}.objectPosition must be a string.`;
    }
  } else if (layer.type === "overlay") {
    if (typeof layer.src !== "string" || !layer.src.trim()) {
      return `${path}.src is required.`;
    }
    if (
      layer.mediaKind !== undefined &&
      layer.mediaKind !== "image" &&
      layer.mediaKind !== "video"
    ) {
      return `${path}.mediaKind is unsupported.`;
    }
  } else if (layer.type === "text") {
    if (typeof layer.defaultText !== "string") {
      return `${path}.defaultText must be a string.`;
    }
    for (const field of ["fontSize", "fontWeight", "strokeWidth", "letterSpacing", "lineHeight", "shadowBlur"]) {
      if (
        layer[field] !== undefined &&
        (typeof layer[field] !== "number" || !Number.isFinite(layer[field]))
      ) {
        return `${path}.${field} must be finite.`;
      }
    }
    for (const field of [
      "textKey", "fontFamily", "color", "strokeColor", "shadowColor",
    ]) {
      if (layer[field] !== undefined && typeof layer[field] !== "string") {
        return `${path}.${field} must be a string.`;
      }
    }
    if (
      layer.align !== undefined &&
      layer.align !== "left" &&
      layer.align !== "center" &&
      layer.align !== "right"
    ) {
      return `${path}.align is unsupported.`;
    }
    if (
      layer.textTransform !== undefined &&
      layer.textTransform !== "none" &&
      layer.textTransform !== "uppercase" &&
      layer.textTransform !== "lowercase"
    ) {
      return `${path}.textTransform is unsupported.`;
    }
  } else if (layer.type === "shape") {
    if (layer.fill !== undefined && typeof layer.fill !== "string") {
      return `${path}.fill must be a string.`;
    }
    if (layer.gradient !== undefined) {
      if (
        !isRecord(layer.gradient) ||
        !Array.isArray(layer.gradient.stops) ||
        layer.gradient.stops.length === 0
      ) {
        return `${path}.gradient.stops must be an array.`;
      }
      if (
        layer.gradient.angle !== undefined &&
        (typeof layer.gradient.angle !== "number" ||
          !Number.isFinite(layer.gradient.angle))
      ) {
        return `${path}.gradient.angle must be finite.`;
      }
      let previousOffset = -Infinity;
      for (const [stopIndex, stop] of layer.gradient.stops.entries()) {
        if (
          !isRecord(stop) ||
          typeof stop.color !== "string" ||
          typeof stop.offset !== "number" ||
          !Number.isFinite(stop.offset) ||
          stop.offset < 0 ||
          stop.offset > 1 ||
          stop.offset < previousOffset
        ) {
          return `${path}.gradient.stops[${stopIndex}] is invalid.`;
        }
        previousOffset = stop.offset;
      }
    }
    for (const field of ["shadowColor", "shadowBlur"]) {
      if (
        layer[field] !== undefined &&
        (field === "shadowColor"
          ? typeof layer[field] !== "string"
          : typeof layer[field] !== "number" || !Number.isFinite(layer[field]))
      ) {
        return `${path}.${field} is invalid.`;
      }
    }
  }
  return null;
}

export function validateTemplateSpecV2(
  value: unknown,
  supportedEngineVersion = TEMPLATE_SPEC_V2_ENGINE_VERSION,
): { ok: true; spec: TemplateSpecV2 } | { ok: false; error: string } {
  if (!isRecord(value)) return { ok: false, error: "TemplateSpec v2 must be an object." };
  if (value.schemaVersion !== 2) {
    return { ok: false, error: "TemplateSpec schemaVersion 2 is required." };
  }
  const fps = value.fps;
  const width = value.width;
  const height = value.height;
  const baseDurationFrames = value.baseDurationFrames;
  for (const field of ["fps", "width", "height", "baseDurationFrames"]) {
    if (typeof value[field] !== "number" || !Number.isFinite(value[field])) {
      return { ok: false, error: `TemplateSpec v2 ${field} must be finite.` };
    }
  }
  if (
    typeof fps !== "number" ||
    typeof width !== "number" ||
    typeof height !== "number" ||
    typeof baseDurationFrames !== "number"
  ) {
    return { ok: false, error: "TemplateSpec v2 dimensions and timing must be numeric." };
  }
  if (fps < 15 || fps > 60) {
    return { ok: false, error: "TemplateSpec v2 fps must be between 15 and 60." };
  }
  if (width < 360 || width > 4320 || height < 360 || height > 4320) {
    return { ok: false, error: "TemplateSpec v2 dimensions are outside the supported range." };
  }
  if (
    !Number.isInteger(baseDurationFrames) ||
    baseDurationFrames < 15 ||
    baseDurationFrames > 3600
  ) {
    return { ok: false, error: "TemplateSpec v2 duration is outside the supported range." };
  }
  if (
    typeof value.minEngineVersion !== "number" ||
    !Number.isFinite(value.minEngineVersion) ||
    value.minEngineVersion > supportedEngineVersion
  ) {
    return { ok: false, error: "This template requires a newer mobile rendering engine." };
  }
  if (typeof value.id !== "string" || !value.id.trim()) {
    return { ok: false, error: "TemplateSpec v2 id is required." };
  }
  if (typeof value.compositionId !== "string" || !value.compositionId.trim()) {
    return { ok: false, error: "TemplateSpec v2 compositionId is required." };
  }
  if (typeof value.audioSrc !== "string" || !value.audioSrc.trim()) {
    return { ok: false, error: "TemplateSpec v2 audioSrc is required." };
  }
  if (!Array.isArray(value.layers) || value.layers.length === 0 || value.layers.length > 300) {
    return { ok: false, error: "TemplateSpec v2 must contain between 1 and 300 layers." };
  }
  const layerIds = new Set<string>();
  for (const [index, layer] of value.layers.entries()) {
    const error = validateLayer(layer, index);
    if (error) return { ok: false, error };
    if (!isRecord(layer) || typeof layer.id !== "string") {
      return { ok: false, error: `layers[${index}].id is invalid.` };
    }
    const id = layer.id;
    if (layerIds.has(id)) return { ok: false, error: `Duplicate layer id "${id}".` };
    layerIds.add(id);
  }
  if (
    value.endFadeOutFrames !== undefined &&
    (typeof value.endFadeOutFrames !== "number" ||
      !Number.isFinite(value.endFadeOutFrames) ||
      value.endFadeOutFrames < 0)
  ) {
    return { ok: false, error: "TemplateSpec v2 endFadeOutFrames is invalid." };
  }
  if (
    value.backgroundColor !== undefined &&
    typeof value.backgroundColor !== "string"
  ) {
    return { ok: false, error: "TemplateSpec v2 backgroundColor must be a string." };
  }
  if (value.textControls !== undefined) {
    if (
      !isRecord(value.textControls) ||
      (value.textControls.heading !== undefined &&
        typeof value.textControls.heading !== "string") ||
      (value.textControls.accentColor !== undefined &&
        typeof value.textControls.accentColor !== "string") ||
      !Array.isArray(value.textControls.fields)
    ) {
      return { ok: false, error: "TemplateSpec v2 textControls is invalid." };
    }
    const fieldKeys = new Set<string>();
    for (const [index, field] of value.textControls.fields.entries()) {
      if (
        !isRecord(field) ||
        typeof field.key !== "string" ||
        !field.key.trim() ||
        typeof field.defaultValue !== "string"
      ) {
        return { ok: false, error: `textControls.fields[${index}] is invalid.` };
      }
      if (fieldKeys.has(field.key)) {
        return { ok: false, error: `Duplicate text control key "${field.key}".` };
      }
      fieldKeys.add(field.key);
    }
  }
  return { ok: true, spec: value as unknown as TemplateSpecV2 };
}

export const TEMPLATE_SPEC_V2_ENGINE_VERSION = 2;

export const TEMPLATE_SPEC_V2_RENDERING = {
  referenceWidth: 1080,
  defaults: {
    backgroundColor: "#000000",
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    scale: 1,
    rotation: 0,
    opacity: 1,
    borderRadius: 0,
    mediaScale: 1,
    mediaOffsetX: 0,
    mediaOffsetY: 0,
    blur: 0,
    saturation: 1,
    brightness: 1,
    contrast: 1,
    fontSize: 72,
    fontWeight: 900,
    textColor: "#FFFFFF",
    textAlign: "center" as const,
    textLineHeight: 1,
    gradientAngle: 90,
    shapeFill: "transparent",
  },
} as const;

export function evaluateNumericTrack(
  track: NumericTrack | undefined,
  frame: number,
  defaultValue: number,
): number {
  if (track === undefined) return defaultValue;
  if (typeof track === "number") return track;
  if (track.length === 0) return defaultValue;
  if (track.length === 1 || frame <= track[0].frame) return track[0].value;

  const last = track[track.length - 1];
  if (frame >= last.frame) return last.value;

  for (let index = 0; index < track.length - 1; index += 1) {
    const from = track[index];
    const to = track[index + 1];
    if (frame < from.frame || frame > to.frame) continue;

    const progress = (frame - from.frame) / Math.max(0.0001, to.frame - from.frame);
    const eased = applyLayerEasing(progress, to.easing ?? from.easing);
    return from.value + (to.value - from.value) * eased;
  }
  return last.value;
}

const RTL_TEXT_PATTERN =
  /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFB4F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LTR_TEXT_PATTERN =
  /[A-Za-z\u00C0-\u02B8\u1E00-\u1EFF\u2C60-\u2C7F\uA720-\uA7FF]/;
const NEUTRAL_TEXT_PATTERN =
  /[\p{N}\p{P}\p{M}\p{Z}\p{C}\p{S}\s]/u;

export function getTextDirection(text: string): "ltr" | "rtl" {
  for (const character of text) {
    if (NEUTRAL_TEXT_PATTERN.test(character)) continue;
    if (RTL_TEXT_PATTERN.test(character)) return "rtl";
    if (LTR_TEXT_PATTERN.test(character)) return "ltr";
  }
  return "ltr";
}

function applyLayerEasing(progress: number, easing: LayerEasing = "linear"): number {
  const t = Math.max(0, Math.min(1, progress));
  switch (easing) {
    case "easeIn":
      return t * t;
    case "easeOut":
      return 1 - (1 - t) * (1 - t);
    case "easeInOut":
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    case "cubicOut":
      return 1 - Math.pow(1 - t, 3);
    case "cubicInOut":
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    default:
      return t;
  }
}

export type EvaluatedClipPath =
  | { type: "polygon"; points: [number, number][] }
  | { type: "rect"; inset: ClipRectInset }
  | { type: "circle"; radius: number; cx: number; cy: number };

function interpolateKeyframes<T>(
  keyframes: Array<T & { frame: number; easing?: LayerEasing }>,
  frame: number,
  interpolateValue: (from: T, to: T, progress: number) => T,
): T | null {
  if (keyframes.length === 0) return null;
  if (keyframes.length === 1 || frame <= keyframes[0].frame) {
    return keyframes[0];
  }
  if (frame >= keyframes[keyframes.length - 1].frame) {
    return keyframes[keyframes.length - 1];
  }
  for (let index = 0; index < keyframes.length - 1; index += 1) {
    const from = keyframes[index];
    const to = keyframes[index + 1];
    if (frame < from.frame || frame > to.frame) continue;
    const progress = (frame - from.frame) /
      Math.max(0.0001, to.frame - from.frame);
    const eased = applyLayerEasing(progress, to.easing ?? from.easing);
    return interpolateValue(from, to, eased);
  }
  return keyframes[keyframes.length - 1];
}

export function evaluateClipPath(
  clip: LayerClipPath | undefined,
  frame: number,
): EvaluatedClipPath | null {
  if (!clip) return null;
  if (clip.type === "polygon") {
    const points = clip.points;
    const animated = points.length > 0 && !Array.isArray(points[0]);
    const selected = animated
      ? interpolateKeyframes(
          points as ClipPolygonKeyframe[],
          frame,
          (from, to, progress) => ({
            ...from,
            points: Array.from(
              { length: Math.min(from.points.length, to.points.length) },
              (_, index) => [
                from.points[index][0] +
                  (to.points[index][0] - from.points[index][0]) * progress,
                from.points[index][1] +
                  (to.points[index][1] - from.points[index][1]) * progress,
              ] as [number, number],
            ),
          }),
        )?.points
      : points as [number, number][];
    return selected?.length
      ? { type: "polygon", points: selected }
      : null;
  }
  if (clip.type === "rect") {
    const inset = clip.inset;
    const selected = Array.isArray(inset)
      ? interpolateKeyframes(
          inset as ClipRectKeyframe[],
          frame,
          (from, to, progress) => ({
            ...from,
            top: from.top + (to.top - from.top) * progress,
            right: from.right + (to.right - from.right) * progress,
            bottom: from.bottom + (to.bottom - from.bottom) * progress,
            left: from.left + (to.left - from.left) * progress,
          }),
        )
      : inset;
    return selected
      ? {
          type: "rect",
          inset: {
            top: selected.top,
            right: selected.right,
            bottom: selected.bottom,
            left: selected.left,
          },
        }
      : null;
  }
  return {
    type: "circle",
    radius: evaluateNumericTrack(clip.radius, frame, 100),
    cx: evaluateNumericTrack(clip.cx, frame, 50),
    cy: evaluateNumericTrack(clip.cy, frame, 50),
  };
}

export function getObjectPositionAnchors(position?: string): [number, number] {
  const [horizontal = "center", vertical = "center"] = (position ?? "center center")
    .trim()
    .split(/\s+/);
  const resolve = (value: string) => {
    if (value === "left" || value === "top") return 0;
    if (value === "right" || value === "bottom") return 1;
    if (value === "center") return 0.5;
    if (value.endsWith("%")) {
      const percent = Number(value.slice(0, -1));
      return Number.isFinite(percent)
        ? Math.max(0, Math.min(1, percent / 100))
        : 0.5;
    }
    return 0.5;
  };
  return [resolve(horizontal), resolve(vertical)];
}

export function getTemplateMediaSlotIndices(spec: AnyTemplateSpec): number[] {
  if (spec.schemaVersion === 1) {
    return [...new Set(spec.cuts.flatMap((cut) => [
      cut.slotIndex,
      ...(cut.extraSlotIndices ?? []),
    ]))].sort((a, b) => a - b);
  }
  return [...new Set(
    spec.layers
      .filter((layer): layer is MediaLayerV2 => layer.type === "media")
      .map((layer) => layer.slotIndex),
  )].sort((a, b) => a - b);
}
