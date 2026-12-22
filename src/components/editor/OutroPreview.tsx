import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Canvas, Picture, Skia } from "@shopify/react-native-skia";
import {
  drawOutroFrame,
  OUTRO_FRAME_COUNT,
  type OutroRenderData,
} from "../../engine/outroRenderer";
import { useSkiaFontsLoaded } from "../../engine/skiaFonts";
import { useStills } from "./LayerFrameRendererV2";

export type OutroStyle =
  | "none"
  | "classic"
  | "elegant-dark"
  | "aesthetic-pastel"
  | "modern-corporate"
  | "vibrant-gradient"
  | "glass"
  | "minimalist-light"
  | "split"
  | "bold"
  | "minimal"
  | "custom-color"
  | "gradient-preset";

type Props = {
  outroStyle: OutroStyle;
  outroData: OutroRenderData;
  progress: number;
  localFrame?: number;
  specWidth?: number;
  specHeight?: number;
  fps?: number;
};

export default function OutroPreview({
  outroStyle,
  outroData,
  progress,
  localFrame,
  specWidth = 1080,
  specHeight = 1920,
  fps = 30,
}: Props) {
  const [width, setWidth] = useState(0);
  const fontsLoaded = useSkiaFontsLoaded();
  void fontsLoaded;

  const [logoImage, bgImage] = useStills([
    outroData.logoUri,
    outroData.bgUri,
  ]);

  if (outroStyle === "none") return null;

  const resolvedFrame =
    typeof localFrame === "number" && Number.isFinite(localFrame)
      ? Math.max(0, Math.min(OUTRO_FRAME_COUNT - 1, Math.round(localFrame)))
      : Math.max(
          0,
          Math.min(
            OUTRO_FRAME_COUNT - 1,
            Math.round(Math.max(0, Math.min(1, progress)) * OUTRO_FRAME_COUNT),
          ),
        );

  let picture = null;
  if (width > 0) {
    const scale = width / Math.max(1, specWidth);
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(
      Skia.XYWHRect(0, 0, width, specHeight * scale),
    );
    canvas.scale(scale, scale);
    drawOutroFrame(canvas, {
      width: specWidth,
      height: specHeight,
      localFrame: resolvedFrame,
      outroStyle,
      outroData,
      logoImage,
      bgImage,
      fps,
    });
    picture = recorder.finishRecordingAsPicture();
  }

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Canvas style={StyleSheet.absoluteFill}>
        {picture ? <Picture picture={picture} /> : null}
      </Canvas>
    </View>
  );
}
