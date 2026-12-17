import React, { useEffect, useMemo, useState } from "react";
import {
  Blur,
  Canvas,
  ColorMatrix,
  Group,
  Image as SkiaImage,
  LinearGradient,
  Paint,
  Paragraph,
  PaintStyle,
  Rect,
  useImage,
} from "@shopify/react-native-skia";
import { StyleSheet, View } from "react-native";
import type { TemplateSpecV2, LayerSpecV2 } from "../../engine/templateSpecV2";
import {
  evaluateClipPath,
  evaluateNumericTrack,
  getObjectPositionAnchors,
  TEMPLATE_SPEC_V2_RENDERING,
} from "../../engine/templateSpecV2";
import {
  createTextParagraph,
  getLayerClipPath,
  getLayerFilterMatrix,
} from "../../engine/drawLayerTemplateFrame";
import type { VideoTrimRange } from "../../types/media";
import { getVideoSourceTimeSeconds } from "../../features/editor/mediaTiming";
import VideoMediaLayer from "./VideoMediaLayer";

type Props = {
  spec: TemplateSpecV2;
  frame: number;
  mediaUris: (string | null)[];
  mediaTypes: ("image" | "video")[];
  mediaTrimRanges: (VideoTrimRange | null)[];
  textValues: Record<string, string>;
  playing: boolean;
  seekToken: string;
};

function isVideoOverlay(layer: Extract<LayerSpecV2, { type: "overlay" }>) {
  return layer.mediaKind === "video" ||
    /(?:#|%23)video$/i.test(layer.src) ||
    /\.(mp4|webm|mov|m4v)(\?|#|%23|$)/i.test(layer.src);
}

function getLayerText(
  layer: Extract<LayerSpecV2, { type: "text" }>,
  textValues: Record<string, string>,
) {
  const value = layer.textKey ? textValues[layer.textKey] : undefined;
  const text = typeof value === "string" ? value : layer.defaultText;
  if (layer.textTransform === "uppercase") return text.toUpperCase();
  if (layer.textTransform === "lowercase") return text.toLowerCase();
  return text;
}

function LayerNodeV2({
  spec,
  layer,
  frame,
  mediaUris,
  mediaTypes,
  mediaTrimRanges,
  textValues,
  playing,
  seekToken,
  frameWidth,
}: Props & {
  layer: LayerSpecV2;
  frameWidth: number;
}) {
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const defaults = TEMPLATE_SPEC_V2_RENDERING.defaults;
  const localFrame = frame - layer.startFrame;
  const transform = layer.transform ?? {};
  const left = evaluateNumericTrack(transform.x, localFrame, defaults.x);
  const top = evaluateNumericTrack(transform.y, localFrame, defaults.y);
  const width = evaluateNumericTrack(transform.width, localFrame, defaults.width);
  const height = evaluateNumericTrack(transform.height, localFrame, defaults.height);
  const scale = evaluateNumericTrack(transform.scale, localFrame, defaults.scale);
  const rotation = evaluateNumericTrack(transform.rotation, localFrame, defaults.rotation);
  const opacity = Math.max(
    0,
    Math.min(1, evaluateNumericTrack(transform.opacity, localFrame, defaults.opacity)),
  );
  const pixelScale = frameWidth / TEMPLATE_SPEC_V2_RENDERING.referenceWidth;
  const radius = Math.max(
    0,
    evaluateNumericTrack(transform.borderRadius, localFrame, defaults.borderRadius) * pixelScale,
  );

  const mediaVideo = layer.type === "media" &&
    mediaTypes[layer.slotIndex] === "video";
  const overlayVideo = layer.type === "overlay" && isVideoOverlay(layer);
  const source = layer.type === "media"
    ? mediaUris[layer.slotIndex]
    : layer.type === "overlay"
      ? layer.src.replace(/(?:#|%23)video$/i, "")
      : null;
  const isVideo = mediaVideo || overlayVideo;
  const imageUri = layer.type === "media"
    ? mediaVideo ? null : mediaUris[layer.slotIndex]
    : layer.type === "overlay" && !overlayVideo
      ? layer.src.replace(/(?:#|%23)image$/i, "")
      : null;
  const image = useImage(imageUri ?? "");
  const clip = useMemo(
    () => getLayerClipPath(layer.clipPath, localFrame, bounds.width, bounds.height),
    [bounds.height, bounds.width, layer.clipPath, localFrame],
  );
  const evaluatedClip = useMemo(
    () => evaluateClipPath(layer.clipPath, localFrame),
    [layer.clipPath, localFrame],
  );

  useEffect(() => () => clip?.dispose(), [clip]);

  const text = layer.type === "text"
    ? getLayerText(layer, textValues)
    : "";
  const textParagraph = useMemo(
    () =>
      layer.type === "text" && text
        ? createTextParagraph(
            layer,
            text,
            bounds.width,
            pixelScale,
            PaintStyle.Fill,
            layer.color ?? defaults.textColor,
            1,
            undefined,
            true,
          )
        : null,
    [bounds.width, defaults.textColor, layer, pixelScale, text],
  );
  const textStrokeParagraph = useMemo(
    () =>
      layer.type === "text" &&
      text &&
      layer.strokeWidth &&
      layer.strokeWidth > 0
        ? createTextParagraph(
            layer,
            text,
            bounds.width,
            pixelScale,
            PaintStyle.Stroke,
            layer.strokeColor ?? defaults.textColor,
            1,
          )
        : null,
    [bounds.width, defaults.textColor, layer, pixelScale, text],
  );
  useEffect(
    () => () => {
      textParagraph?.dispose();
      textStrokeParagraph?.dispose();
    },
    [textParagraph, textStrokeParagraph],
  );

  if (frame < layer.startFrame || frame >= layer.endFrame || opacity === 0) {
    return null;
  }

  const nodeStyle = {
    position: "absolute" as const,
    left: `${left}%`,
    top: `${top}%`,
    width: `${width}%`,
    height: `${height}%`,
    opacity,
    zIndex: layer.zIndex ?? 0,
    overflow: layer.type === "text" ? "visible" as const : "hidden" as const,
    borderRadius: radius,
    transform: [{ rotate: `${rotation}deg` }, { scale }],
    ...(isVideo && layer.blendMode && layer.blendMode !== "normal"
      ? { mixBlendMode: layer.blendMode }
      : {}),
  };

  const content = (() => {
    if (isVideo && source) {
      const trimRange = layer.type === "media"
        ? mediaTrimRanges[layer.slotIndex]
        : null;
      const mediaScale = layer.type === "media"
        ? evaluateNumericTrack(layer.mediaScale, localFrame, defaults.mediaScale)
        : 1;
      const mediaOffsetX = layer.type === "media"
        ? evaluateNumericTrack(layer.mediaOffsetX, localFrame, defaults.mediaOffsetX)
        : 0;
      const mediaOffsetY = layer.type === "media"
        ? evaluateNumericTrack(layer.mediaOffsetY, localFrame, defaults.mediaOffsetY)
        : 0;
      return (
        <View style={StyleSheet.absoluteFill}>
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                transform: [
                  { translateX: `${mediaOffsetX}%` },
                  { translateY: `${mediaOffsetY}%` },
                  { scale: mediaScale },
                ],
              },
            ]}
          >
            <VideoMediaLayer
              uri={source}
              playing={playing}
              muted
              seekPositionSeconds={layer.type === "media"
                ? getVideoSourceTimeSeconds(localFrame, spec.fps, trimRange)
                : localFrame / spec.fps}
              seekToken={`${seekToken}:${layer.id}`}
              trimStartSeconds={(trimRange?.trimStartMs ?? 0) / 1000}
              trimEndSeconds={trimRange?.trimEndMs != null
                ? trimRange.trimEndMs / 1000
                : undefined}
              clipPath={evaluatedClip}
              objectPosition={layer.type === "media"
                ? getObjectPositionAnchors(layer.objectPosition)
                : undefined}
              filterMatrix={getLayerFilterMatrix(layer, localFrame)}
              blur={evaluateNumericTrack(layer.filter?.blur, localFrame, defaults.blur) * pixelScale}
              frameWidth={bounds.width}
              frameHeight={bounds.height}
            />
          </View>
        </View>
      );
    }

    if (layer.type === "shape") {
      const gradient = layer.gradient;
      const radians = ((gradient?.angle ?? defaults.gradientAngle) * Math.PI) / 180;
      const dx = Math.sin(radians) * bounds.width / 2;
      const dy = -Math.cos(radians) * bounds.height / 2;
      const colors = gradient?.stops.map((stop) => stop.color);
      const locations = gradient?.stops.map((stop) => stop.offset);
      return (
        <>
          {layer.shadowColor && layer.shadowBlur ? (
            <Group layer={<Paint><Blur blur={layer.shadowBlur * pixelScale} mode="decal" /></Paint>}>
              <Rect
                x={0}
                y={0}
                width={bounds.width}
                height={bounds.height}
                color={layer.shadowColor}
              />
            </Group>
          ) : null}
          <Rect
            x={0}
            y={0}
            width={bounds.width}
            height={bounds.height}
            color={gradient?.stops[0]?.color ?? layer.fill ?? defaults.shapeFill}
          >
            {colors && colors.length >= 2 && (
              <LinearGradient
                start={{
                  x: bounds.width / 2 - dx,
                  y: bounds.height / 2 - dy,
                }}
                end={{
                  x: bounds.width / 2 + dx,
                  y: bounds.height / 2 + dy,
                }}
                colors={colors}
                positions={locations}
                mode="clamp"
              />
            )}
          </Rect>
        </>
      );
    }

    if (layer.type === "text" && textParagraph) {
      const top = (bounds.height - textParagraph.getHeight()) / 2;
      return (
        <>
          {textStrokeParagraph && (
            <Group transform={[{ translateY: top }]}>
              <Paragraph
                paragraph={textStrokeParagraph}
                x={0}
                y={0}
                width={bounds.width}
              />
            </Group>
          )}
          <Group transform={[{ translateY: top }]}>
            <Paragraph
              paragraph={textParagraph}
              x={0}
              y={0}
              width={bounds.width}
            />
          </Group>
        </>
      );
    }

    if (image) {
      const imageWidth = image.width();
      const imageHeight = image.height();
      const fitScale = Math.max(bounds.width / imageWidth, bounds.height / imageHeight);
      const renderedWidth = imageWidth * fitScale;
      const renderedHeight = imageHeight * fitScale;
      const objectPosition = layer.type === "media"
        ? layer.objectPosition
        : undefined;
      const [anchorX, anchorY] = getObjectPositionAnchors(objectPosition);
      const mediaScale = layer.type === "media"
        ? evaluateNumericTrack(layer.mediaScale, localFrame, 1)
        : 1;
      const offsetX = layer.type === "media"
        ? (evaluateNumericTrack(layer.mediaOffsetX, localFrame, 0) / 100) * bounds.width
        : 0;
      const offsetY = layer.type === "media"
        ? (evaluateNumericTrack(layer.mediaOffsetY, localFrame, 0) / 100) * bounds.height
        : 0;
      return (
        <Group
          transform={[
            { translateX: bounds.width / 2 + offsetX },
            { translateY: bounds.height / 2 + offsetY },
            { scale: mediaScale },
            { translateX: -bounds.width / 2 },
            { translateY: -bounds.height / 2 },
          ]}
        >
          <SkiaImage
            image={image}
            x={(bounds.width - renderedWidth) * anchorX}
            y={(bounds.height - renderedHeight) * anchorY}
            width={renderedWidth}
            height={renderedHeight}
            fit="fill"
          />
        </Group>
      );
    }
    return null;
  })();

  return (
    <View
      onLayout={({ nativeEvent }) => setBounds({
        width: nativeEvent.layout.width,
        height: nativeEvent.layout.height,
      })}
      style={nodeStyle}
    >
      {isVideo ? (
        content
      ) : (
        <Canvas style={StyleSheet.absoluteFill}>
          <Group
            blendMode={layer.blendMode === "normal" ? "srcOver" : layer.blendMode}
            clip={clip ?? undefined}
          >
            <Group
              layer={evaluateNumericTrack(layer.filter?.blur, localFrame, defaults.blur) > 0
                ? (
                    <Paint>
                      <Blur
                        blur={evaluateNumericTrack(layer.filter?.blur, localFrame, defaults.blur) * pixelScale}
                        mode="decal"
                      />
                    </Paint>
                  )
                : undefined}
            >
              <Group layer={<ColorMatrix matrix={getLayerFilterMatrix(layer, localFrame)} />}>
                {content}
              </Group>
            </Group>
          </Group>
        </Canvas>
      )}
    </View>
  );
}

export default function LayerFrameRendererV2({
  spec,
  frame,
  mediaUris,
  mediaTypes,
  mediaTrimRanges,
  textValues,
  playing,
  seekToken,
}: Props) {
  const [frameWidth, setFrameWidth] = useState(0);
  const activeLayers = spec.layers
    .filter((layer) => frame >= layer.startFrame && frame < layer.endFrame)
    .sort((left, right) => (left.zIndex ?? 0) - (right.zIndex ?? 0));
  const fadeFrames = spec.endFadeOutFrames ?? 0;
  const fadeOpacity = fadeFrames > 0
    ? Math.max(
        0,
        Math.min(
          1,
          (frame - (spec.baseDurationFrames - fadeFrames)) / fadeFrames,
        ),
      )
    : 0;

  return (
    <View
      onLayout={({ nativeEvent }) => setFrameWidth(nativeEvent.layout.width)}
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: spec.backgroundColor ?? TEMPLATE_SPEC_V2_RENDERING.defaults.backgroundColor },
      ]}
    >
      {activeLayers.map((layer) => (
        <LayerNodeV2
          key={layer.id}
          spec={spec}
          layer={layer}
          frame={frame}
          mediaUris={mediaUris}
          mediaTypes={mediaTypes}
          mediaTrimRanges={mediaTrimRanges}
          textValues={textValues}
          playing={playing}
          seekToken={seekToken}
          frameWidth={frameWidth}
        />
      ))}
      {fadeOpacity > 0 && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "#000000", opacity: fadeOpacity, zIndex: 1000000 },
          ]}
        />
      )}
    </View>
  );
}
