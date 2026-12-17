
import React, { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { FilteredVideoView } from "../../../modules/video-export/src";

type Props = {
  uri: string;
  playing: boolean;
  muted?: boolean;
  onReady?: () => void;
  seekPositionSeconds?: number;
  seekToken?: string;
  trimStartSeconds?: number;
  trimEndSeconds?: number;
  filterMatrix?: number[];
  clipPath?: {
    type: "polygon" | "rect" | "circle";
    points?: number[][];
    inset?: {
      top: number;
      right: number;
      bottom: number;
      left: number;
    };

    radius?: number;
    cx?: number;
    cy?: number;
  } | null;
  objectPosition?: [number, number];
  filterType?: string;
  blur?: number;
  opacity?: number;
  flashColor?: string | null;
  flashOpacity?: number;
  endFadeOpacity?: number;
  frameWidth?: number;
  frameHeight?: number;
  framedCardConfig?: {
    horizontalPaddingRatio: number;
    verticalPaddingRatio: number;
    cornerRadiusPerReferenceWidth: number;
    borderWidthPerReferenceWidth: number;
    backdropBlurPerReferenceWidth: number;
    backdropBrightness: number;
    backdropScale: number;
    borderColor: string;
  } | null;
  wipeProgress?: number | null;
  cellRect?: number[];
};

function getVideoPlayerKey(player: object, uri: string): string {
  const sharedObjectId = Reflect.get(player, "__expo_shared_object_id__");
  return typeof sharedObjectId === "number"
    ? `${uri}:${sharedObjectId}`
    : uri;
}

export default function VideoMediaLayer({
  uri,
  playing,
  muted = true,
  onReady,
  seekPositionSeconds = 0,
  seekToken = "",
  trimStartSeconds = 0,
  trimEndSeconds,
  filterMatrix,
  clipPath,
  objectPosition,
  filterType,
  blur = 0,
  opacity = 1,
  flashColor,
  flashOpacity = 0,
  endFadeOpacity = 0,
  frameWidth = 1,
  frameHeight = 1,
  framedCardConfig,
  wipeProgress,
  cellRect,
}: Props) {
  const [nativeFailedUri, setNativeFailedUri] = useState<string | null>(null);

  if (
    Platform.OS === "android" &&
    FilteredVideoView &&
    nativeFailedUri !== uri
  ) {
    return (
      <FilteredVideoView
        uri={uri}
        playing={playing}
        muted={muted}
        seekPositionSeconds={seekPositionSeconds}
        seekToken={seekToken}
        trimStartSeconds={trimStartSeconds}
        trimEndSeconds={trimEndSeconds}
        filterMatrix={filterMatrix ?? []}
        clipPath={clipPath}
        objectPosition={objectPosition}
        filterType={filterType}
        blur={blur}
        opacity={opacity}
        flashColor={flashColor}
        flashOpacity={flashOpacity}
        endFadeOpacity={endFadeOpacity}
        frameWidth={frameWidth}
        frameHeight={frameHeight}
        framedCardConfig={framedCardConfig}
        wipeProgress={wipeProgress}
        cellRect={cellRect ?? [0, 0, 1, 1]}
        style={StyleSheet.absoluteFill}
        onVideoReady={onReady}
        onVideoError={(event: {
          nativeEvent?: { message?: string };
        }) => {
          const message =
            event.nativeEvent?.message ?? "Video playback failed.";
          console.error("VIDEO PREVIEW ERROR:", message);
          setNativeFailedUri(uri);
        }}
      />
    );
  }

  return (
    <ExpoVideoMediaLayer
      key={uri}
      uri={uri}
      playing={playing}
      muted={muted}
      onReady={onReady}
      seekPositionSeconds={seekPositionSeconds}
      seekToken={seekToken}
      trimStartSeconds={trimStartSeconds}
      trimEndSeconds={trimEndSeconds}
    />
  );
}

function ExpoVideoMediaLayer({
  uri,
  playing,
  muted = true,
  onReady,
  seekPositionSeconds = 0,
  seekToken = "",
  trimStartSeconds = 0,
  trimEndSeconds,
}: Props) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = trimEndSeconds == null;
    instance.muted = muted;
  });
  const seekPositionRef = useRef(seekPositionSeconds);
  seekPositionRef.current = seekPositionSeconds;

  useEffect(() => {
    if (!onReady) return;
    const sub = player.addListener("playingChange", ({ isPlaying }) => {
      if (isPlaying) onReady();
    });
    return () => sub.remove();
  }, [player, onReady]);

  useEffect(() => {
    player.currentTime = Math.max(
      trimStartSeconds,
      seekPositionRef.current,
    );
  }, [player, seekToken, trimStartSeconds]);

  useEffect(() => {
    if (playing) {
      player.play();
    } else {
      player.pause();
    }
  }, [playing, player]);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    player.loop = trimEndSeconds == null;
    if (
      !playing ||
      trimEndSeconds == null ||
      trimEndSeconds <= trimStartSeconds
    ) {
      return;
    }

    const interval = setInterval(() => {
      if (player.currentTime >= trimEndSeconds - 0.05) {
        player.currentTime = trimStartSeconds;
      }
    }, 100);
    return () => clearInterval(interval);
  }, [player, playing, trimEndSeconds, trimStartSeconds]);

  return (
    <View style={styles.container}>
      <VideoView
        key={getVideoPlayerKey(player, uri)}
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
  },
  video: {
    ...StyleSheet.absoluteFill,
  },
});
