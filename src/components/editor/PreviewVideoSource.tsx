import { useEffect, useRef, useState } from "react";
import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import { useVideo, type SkImage } from "@shopify/react-native-skia";
import { useSharedValue } from "react-native-reanimated";
import { getVideoExport } from "../../../modules/video-export/src";
import { loadSkiaImage } from "../../engine/loadSkiaImage";

export type FrameHolder = {
  value: SkImage | null;
  read?: () => SkImage | null;
};
export type FrameHolders = Map<string, FrameHolder>;

export function readFrameValue(holder: FrameHolder | undefined) {
  try {
    return holder?.read?.() ?? holder?.value ?? null;
  } catch {
    return null;
  }
}

type VideoSourceProps = {
  id: string;
  uri: string;
  active: boolean;
  startMs: number;
  playing: boolean;
  seekToken: string;
  frames: FrameHolders;
};

const PLAY_WIDTH = 540;
const PAUSE_WIDTH = 900;
const clean = (uri: string) => uri.replace(/(?:#|%23)(?:video|image)$/i, "");
let pendingSessionClose: Promise<unknown> = Promise.resolve();

function hasNativeVideoExport(): boolean {
  try {
    return Boolean(getVideoExport());
  } catch {
    return false;
  }
}

function useLocalVideoUri(uri: string): string | null {
  const cleaned = clean(uri);
  const isRemote = /^https?:\/\//i.test(cleaned);
  const [localUri, setLocalUri] = useState<string | null>(
    isRemote ? null : cleaned,
  );

  useEffect(() => {
    if (!isRemote) {
      setLocalUri(cleaned);
      return;
    }
    const dir = FileSystem.cacheDirectory;
    if (!dir) {
      setLocalUri(cleaned);
      return;
    }
    let alive = true;
    const hash = Array.from(cleaned).reduce(
      (acc, ch) => ((acc * 31 + ch.charCodeAt(0)) | 0) >>> 0,
      0,
    );
    const target = `${dir}preview-vid-${hash}.mp4`;
    FileSystem.getInfoAsync(target)
      .then((info) =>
        info.exists
          ? target
          : FileSystem.downloadAsync(cleaned, target).then((res) => res.uri),
      )
      .then((resolved) => {
        if (alive) setLocalUri(resolved);
      })
      .catch(() => {
        if (alive) setLocalUri(cleaned);
      });
    return () => {
      alive = false;
    };
  }, [cleaned, isRemote]);

  return localUri;
}

export function VideoSource(props: VideoSourceProps) {
  const localUri = useLocalVideoUri(props.uri);
  if (!localUri) return null;
  if (Platform.OS === "android") {
    return hasNativeVideoExport() ? (
      <NativeVideoSource {...props} uri={localUri} />
    ) : null;
  }
  return <SkiaVideoSource {...props} uri={localUri} />;
}

function NativeVideoSource({
  id,
  uri,
  active,
  startMs,
  playing,
  frames,
}: VideoSourceProps) {
  const wanted = useRef(startMs);
  const isActive = useRef(active);
  const isPlaying = useRef(playing);
  const pump = useRef<() => void>(() => {});
  wanted.current = startMs;
  isActive.current = active;
  isPlaying.current = playing;

  useEffect(() => {
    let alive = true;
    let busy = false;
    let sessionId: string | null = null;
    let lastMs = -1e9;
    let lastMaxWidth = 0;
    let flip = 0;
    const holder: FrameHolder = { value: null };
    frames.set(id, holder);

    let native: ReturnType<typeof getVideoExport> | null = null;
    try {
      native = getVideoExport();
    } catch (error) {
      console.warn("[preview] native video frame extraction unavailable", error);
    }

    const dir = FileSystem.cacheDirectory;
    if (!dir) {
      console.warn("[preview] cache directory unavailable for video frames");
    }

    pump.current = () => {
      if (!alive || busy || !sessionId || !native || !dir || !isActive.current) return;
      const target = Math.max(0, wanted.current);
      const maxWidth = isPlaying.current ? PLAY_WIDTH : PAUSE_WIDTH;
      if (Math.abs(target - lastMs) < 25 && maxWidth === lastMaxWidth) return;

      busy = true;
      lastMs = target;
      lastMaxWidth = maxWidth;
      const outputPath = `${dir}preview-${id.replace(/[^a-z0-9]/gi, "_")}-${flip++ % 2}.jpg`;
      native.extractVideoFrame({
        sessionId,
        timeUs: Math.round(target * 1000),
        outputPath,
        maxWidth,
        maxHeight: Math.round((maxWidth * 16) / 9),
      })
        .then(() => loadSkiaImage(outputPath))
        .then((image) => {
          if (alive) holder.value = image;
        })
        .catch((error) => console.warn("[preview] video frame failed", error))
        .finally(() => {
          busy = false;
          if (alive) pump.current();
        });
    };

    if (native && dir) {
      void pendingSessionClose
        .catch(() => {})
        .then(() => {
          if (!alive) return null;
          return native!.openVideoFrameSession({ uri: clean(uri) });
        })
        .then((session) => {
          if (!session) return;
          if (!alive) {
            pendingSessionClose = native!
              .closeVideoFrameSession(session)
              .catch((error) =>
                console.warn("[preview] video session close failed", error),
              );
            return;
          }
          sessionId = session;
          pump.current();
        })
        .catch((error) => console.warn("[preview] video open failed", error));
    }

    return () => {
      alive = false;
      if (frames.get(id) === holder) frames.delete(id);
      pump.current = () => {};
      if (sessionId && native) {
        pendingSessionClose = native
          .closeVideoFrameSession(sessionId)
          .catch((error) =>
            console.warn("[preview] video session close failed", error),
          );
      }
    };
  }, [id, uri, frames]);

  useEffect(() => {
    pump.current();
  });

  return null;
}

function SkiaVideoSource({
  id,
  uri,
  active,
  startMs,
  playing,
  seekToken,
  frames,
}: VideoSourceProps) {
  const paused = useSharedValue(true);
  const seek = useSharedValue<number | null>(null);
  const { currentFrame } = useVideo(clean(uri), { paused, seek, volume: 0 });

  useEffect(() => {
    paused.value = !(playing && active);
  }, [playing, active, paused]);

  const target = playing ? (active ? 0 : -1) : Math.round(startMs);
  useEffect(() => {
    seek.value = startMs;
  }, [active, seekToken, target, seek, startMs]);

  useEffect(() => {
    const holder: FrameHolder = {
      value: null,
      read: () => currentFrame.value,
    };
    frames.set(id, holder);
    return () => {
      if (frames.get(id) === holder) frames.delete(id);
    };
  }, [id, currentFrame, frames]);

  return null;
}
