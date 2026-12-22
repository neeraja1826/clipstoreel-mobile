// Single-canvas preview: draws with the same function as export.
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Canvas, Picture, Skia, useVideo, type SkImage,
} from "@shopify/react-native-skia";
import { useSharedValue, type SharedValue } from "react-native-reanimated";
import {
  drawLayerTemplateFrame, isLayerMediaVideo, isLayerOverlayVideo,
} from "../../engine/drawLayerTemplateFrame";
import type { LayerSpecV2, TemplateSpecV2 } from "../../engine/templateSpecV2";
import { useSkiaFontsLoaded } from "../../engine/skiaFonts";
import { resolveMediaUri } from "../../services/media";

type Trim = { trimStartMs?: number | null; trimEndMs?: number | null } | null;
type Props = {
  spec: TemplateSpecV2;
  frame: number;
  mediaUris: (string | null)[];
  mediaTypes: ("image" | "video")[];
  mediaTrimRanges: Trim[];
  textValues: Record<string, string>;
  playing: boolean;
  seekToken: string;
};
type Frames = Map<string, SharedValue<SkImage | null>>;

const clean = (uri: string) => uri.replace(/(?:#|%23)(video|image)$/i, "");

// Phone photos are far larger than the preview needs
function shrink(image: SkImage | null, max = 1920) {
  if (!image) return null;
  const ratio = max / Math.max(image.width(), image.height());
  if (ratio >= 1) return image;
  const w = Math.round(image.width() * ratio), h = Math.round(image.height() * ratio);
  const surface = Skia.Surface.MakeOffscreen(w, h);
  if (!surface) return image;
  surface.getCanvas().drawImageRectCubic(image,
    Skia.XYWHRect(0, 0, image.width(), image.height()),
    Skia.XYWHRect(0, 0, w, h), 1 / 3, 1 / 3, Skia.Paint());
  surface.flush();
  return surface.makeImageSnapshot().makeNonTextureImage();
}

export function useStills(uris: (string | null)[]) {
  const [images, setImages] = useState<(SkImage | null)[]>([]);
  const key = JSON.stringify(uris);
  useEffect(() => {
    let alive = true;
    Promise.all(
      (JSON.parse(key) as (string | null)[]).map(async (uri) => {
        if (!uri) return null;
        try {
          const data = await Skia.Data.fromURI(clean(uri));
          return shrink(Skia.Image.MakeImageFromEncoded(data));
        } catch (error) {
          console.warn("[preview] image failed to load", uri, error);
          return null;
        }
      }),
    ).then((loaded) => alive && setImages(loaded));
    return () => { alive = false; };
  }, [key]);
  return images;
}

export function VideoSource({ id, uri, active, startMs, playing, seekToken, frames }: {
  id: string; uri: string; active: boolean; startMs: number;
  playing: boolean; seekToken: string; frames: Frames;
}) {
  const paused = useSharedValue(true);
  const seek = useSharedValue<number | null>(null);
  const { currentFrame } = useVideo(clean(uri), { paused, seek, volume: 0 });
  useEffect(() => { paused.value = !(playing && active); }, [playing, active, paused]);
  // While paused, follow the slider. While playing, seek only on entry or a user seek.
  const target = playing ? (active ? 0 : -1) : Math.round(startMs);
  useEffect(() => { seek.value = startMs; }, [active, seekToken, target, seek]);
  useEffect(() => {
    frames.set(id, currentFrame);
    return () => { frames.delete(id); };
  }, [id, currentFrame, frames]);
  return null;
}

export default function LayerFrameRendererV2({
  spec, frame, mediaUris, mediaTypes, mediaTrimRanges, textValues, playing, seekToken,
}: Props) {
  const [width, setWidth] = useState(0);
  const fontsLoaded = useSkiaFontsLoaded();
  void fontsLoaded;
  const [frames] = useState<Frames>(() => new Map());
  const images = useStills(mediaUris.map((uri, i) => (mediaTypes[i] === "video" ? null : uri)));

  const overlays = spec.layers.filter((l) => l.type === "overlay" && !isLayerOverlayVideo(l)) as
    Extract<LayerSpecV2, { type: "overlay" }>[];
  const overlayStills = useStills(overlays.map((l) => resolveMediaUri(l.src) || null));

  const videos = spec.layers.flatMap((layer) => {
    if (frame < layer.startFrame || frame >= layer.endFrame + 6) return [];
    const isMedia = layer.type === "media" && isLayerMediaVideo(layer, mediaTypes);
    if (!isMedia && !isLayerOverlayVideo(layer)) return [];
    const uri = layer.type === "media" ? mediaUris[layer.slotIndex]
      : layer.type === "overlay" ? resolveMediaUri(layer.src) : null;
    if (!uri) return [];
    const trim = layer.type === "media" ? mediaTrimRanges[layer.slotIndex] : null;
    const local = Math.max(0, frame - layer.startFrame);
    return [{
      id: layer.id, uri, active: frame >= layer.startFrame && frame < layer.endFrame,
      startMs: (trim?.trimStartMs ?? 0) + (local / spec.fps) * 1000,
    }];
  });

  // While paused, redraw so a newly decoded video frame shows after scrubbing
  const [, redraw] = useState(0);
  const needsRedraw = !playing && videos.length > 0;
  useEffect(() => {
    if (!needsRedraw) return;
    const id = setInterval(() => redraw((n) => n + 1), 100);
    return () => clearInterval(id);
  }, [needsRedraw]);

  let picture = null;
  if (width > 0) {
    const videoImages = new Map<string, SkImage>();
    frames.forEach((value, id) => {
      try {
        if (value.value) videoImages.set(id, value.value);
      } catch {
        // A video source can release its frame while the preview is redrawing.
      }
    });
    const overlayImages = new Map<string, SkImage>();
    overlays.forEach((l, i) => {
      const image = overlayStills[i];
      if (image) overlayImages.set(l.id, image);
    });
    const scale = width / spec.width;
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, spec.height * scale));
    canvas.scale(scale, scale);
    try {
      drawLayerTemplateFrame(canvas, { spec, frame, images, videoImages, overlayImages, textValues });
    } catch (error) {
      console.warn("[preview] draw failed at frame", frame, error);
    }
    picture = recorder.finishRecordingAsPicture();
  }

  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {videos.map((v) => (
        <VideoSource key={`${v.id}:${v.uri}`} {...v} playing={playing}
          seekToken={seekToken} frames={frames} />
      ))}
      <Canvas style={StyleSheet.absoluteFill}>
        {picture ? <Picture picture={picture} /> : null}
      </Canvas>
    </View>
  );
}
