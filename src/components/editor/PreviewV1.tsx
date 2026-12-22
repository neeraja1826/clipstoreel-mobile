// v1 preview: single canvas, same drawing function as export.
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Canvas, Picture, Skia, type SkImage } from "@shopify/react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import { drawTemplateFrame } from "../../engine/drawTemplateFrame";
import { loadVacchindiammaFlower } from "../../engine/legacy/vacchindiammaFlower";
import { getV1ActiveMediaAtFrame } from "../../engine/v1/v1SceneDispatcher";
import { getVideoSourceTimeSeconds } from "../../features/editor/mediaTiming";
import { isVideoMedia, resolveMediaUri } from "../../services/media";
import { useSkiaFontsLoaded } from "../../engine/skiaFonts";
import { useStills, VideoSource } from "./LayerFrameRendererV2";

function readVideoFrame(
  frames: Map<string, SharedValue<SkImage | null>>,
  id: string,
) {
  try {
    return frames.get(id)?.value ?? null;
  } catch {
    return null;
  }
}

type Props = {
  spec: Parameters<typeof drawTemplateFrame>[1]["spec"];
  frame: number;
  mediaUris: (string | null)[];
  mediaTypes: ("image" | "video")[];
  mediaTrimRanges: ({ trimStartMs?: number | null; trimEndMs?: number | null } | null)[];
  featureVideoUri?: string | null;
  textValues: Record<string, string>;
  playing: boolean;
  seekToken: string;
};

export default function PreviewV1({
  spec,
  frame,
  mediaUris,
  mediaTypes,
  mediaTrimRanges,
  featureVideoUri,
  textValues,
  playing,
  seekToken,
}: Props) {
  const [width, setWidth] = useState(0);
  const fontsLoaded = useSkiaFontsLoaded();
  void fontsLoaded;
  const [flowerImage, setFlowerImage] = useState<SkImage | null>(null);
  const [frames] = useState(() => new Map<string, SharedValue<SkImage | null>>());

  const resolvedFeatureUri = useMemo(
    () =>
      resolveMediaUri(
        featureVideoUri ?? spec.featureVideo?.defaultVideoUrl ?? null,
      ),
    [featureVideoUri, spec.featureVideo?.defaultVideoUrl],
  );
  const featureIsVideo = Boolean(
    resolvedFeatureUri &&
      (isVideoMedia(resolvedFeatureUri) || Boolean(spec.featureVideo)),
  );

  const fixedAssets = useMemo(
    () =>
      (spec.fixedMediaAssets ?? [])
        .map((raw) => ({
          raw,
          uri: resolveMediaUri(raw),
        }))
        .filter((item): item is { raw: string; uri: string } => Boolean(item.uri)),
    [spec.fixedMediaAssets],
  );

  const stills = useStills(
    mediaUris.map((uri, i) => (mediaTypes[i] === "video" ? null : uri)),
  );
  const featureStills = useStills([
    resolvedFeatureUri && !featureIsVideo ? resolvedFeatureUri : null,
  ]);
  const fixedStillUris = useMemo(
    () => fixedAssets.map((a) => (isVideoMedia(a.uri) ? null : a.uri)),
    [fixedAssets],
  );
  const fixedStills = useStills(fixedStillUris);

  useEffect(() => {
    if (spec.id !== "vacchindiamma") return;
    let active = true;
    void loadVacchindiammaFlower()
      .then((image) => {
        if (active) setFlowerImage(image);
      })
      .catch((error) =>
        console.warn("[vacchindiamma] flower asset failed to load", error),
      );
    return () => {
      active = false;
    };
  }, [spec.id]);

  const activeRequests = useMemo(
    () => getV1ActiveMediaAtFrame(spec, frame),
    [spec, frame],
  );

  const videos = useMemo(() => {
    const activeById = new Map<string, number>();
    for (const req of activeRequests) {
      activeById.set(req.id, req.sourceFrame);
    }

    const out: Array<{ id: string; uri: string; active: boolean; startMs: number }> = [];

    if (resolvedFeatureUri && featureIsVideo) {
      const srcFrame = activeById.get("feature");
      if (srcFrame === undefined) return out;
      out.push({
        id: "feature",
        uri: resolvedFeatureUri,
        active: true,
        startMs: (srcFrame / Math.max(1, spec.fps)) * 1000,
      });
    }

    for (const asset of fixedAssets) {
      if (!isVideoMedia(asset.uri)) continue;
      const id = `fixed:${asset.raw}`;
      const srcFrame = activeById.get(id);
      if (srcFrame === undefined) continue;
      out.push({
        id,
        uri: asset.uri,
        active: true,
        startMs: (srcFrame / Math.max(1, spec.fps)) * 1000,
      });
    }

    mediaUris.forEach((uri, slotIndex) => {
      if (!uri || mediaTypes[slotIndex] !== "video") return;
      const id = String(slotIndex);
      const srcFrame = activeById.get(id);
      if (srcFrame === undefined) return;
      const rawTrim = mediaTrimRanges[slotIndex];
      const trimRange = rawTrim
        ? {
            trimStartMs: rawTrim.trimStartMs ?? 0,
            trimEndMs: rawTrim.trimEndMs ?? null,
          }
        : null;
      out.push({
        id,
        uri,
        active: true,
        startMs: getVideoSourceTimeSeconds(srcFrame, spec.fps, trimRange) * 1000,
      });
    });

    return out;
  }, [
    activeRequests,
    featureIsVideo,
    fixedAssets,
    mediaTrimRanges,
    mediaTypes,
    mediaUris,
    resolvedFeatureUri,
    spec.fps,
  ]);

  const hasActiveVideos = useMemo(
    () => videos.some((v) => v.active),
    [videos],
  );
  const [, redraw] = useState(0);
  const needsRedraw = !playing && hasActiveVideos;
  useEffect(() => {
    if (!needsRedraw) return;
    const id = setInterval(() => redraw((n) => n + 1), 100);
    return () => clearInterval(id);
  }, [needsRedraw]);

  let picture = null;
  if (width > 0) {
    const images = mediaUris.map(
      (_, i) => readVideoFrame(frames, String(i)) ?? stills[i] ?? null,
    );
    const featureVideoImage =
      readVideoFrame(frames, "feature") ?? featureStills[0] ?? null;
    const fixedMediaImages: Record<string, SkImage | null> = {};
    fixedAssets.forEach((asset, index) => {
      fixedMediaImages[asset.raw] =
        readVideoFrame(frames, `fixed:${asset.raw}`) ?? fixedStills[index] ?? null;
    });

    const scale = width / spec.width;
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(
      Skia.XYWHRect(0, 0, width, spec.height * scale),
    );
    canvas.scale(scale, scale);
    try {
      drawTemplateFrame(canvas, {
        spec,
        frame,
        images,
        featureVideoImage,
        fixedMediaImages,
        flowerImage,
        textValues,
      });
    } catch (error) {
      console.warn("[preview] draw failed at frame", frame, error);
    }
    picture = recorder.finishRecordingAsPicture();
  }

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {videos.map((v) => (
        <VideoSource
          key={`${v.id}:${v.uri}`}
          id={v.id}
          uri={v.uri}
          active={v.active}
          startMs={v.startMs}
          playing={playing}
          seekToken={seekToken}
          frames={frames}
        />
      ))}
      <Canvas style={StyleSheet.absoluteFill}>
        {picture ? <Picture picture={picture} /> : null}
      </Canvas>
    </View>
  );
}
