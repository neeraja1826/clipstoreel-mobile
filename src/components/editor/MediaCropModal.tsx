import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from "react-native-gesture-handler";
import Slider from "@react-native-community/slider";
import { LinearGradient } from "expo-linear-gradient";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import {
  Check,
  Crop,
  Move,
  RotateCcw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react-native";

type Props = {
  visible: boolean;
  uri: string | null;
  slotNumber: number;
  isLandscapeAutoPrompt?: boolean;
  queueRemaining?: number;
  onClose: () => void;
  onApply: (uri: string) => void;
};

const VIEW_WIDTH = 225;
const VIEW_HEIGHT = 400;

type CropOffset = { x: number; y: number };

export default function MediaCropModal({
  visible,
  uri,
  slotNumber,
  isLandscapeAutoPrompt = false,
  queueRemaining = 0,
  onClose,
  onApply,
}: Props) {
  const [imageSize, setImageSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!visible || !uri) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setImageSize(null);
    Image.getSize(
      uri,
      (width, height) => setImageSize({ width, height }),
      () => setImageSize(null),
    );
  }, [uri, visible]);

  const baseDimensions = useMemo(() => {
    if (!imageSize) return { width: VIEW_WIDTH, height: VIEW_HEIGHT };
    const scale = Math.max(
      VIEW_WIDTH / imageSize.width,
      VIEW_HEIGHT / imageSize.height,
    );
    return {
      width: imageSize.width * scale,
      height: imageSize.height * scale,
    };
  }, [imageSize]);

  const zoomRef = useRef(zoom);
  const offsetRef = useRef(offset);
  const dimensionsRef = useRef(baseDimensions);
  const panStartOffsetRef = useRef<CropOffset>(offset);
  const pinchStartZoomRef = useRef(zoom);
  zoomRef.current = zoom;
  offsetRef.current = offset;
  dimensionsRef.current = baseDimensions;

  const clampOffset = useCallback(
    (x: number, y: number, nextZoom = zoomRef.current) => {
      const width = dimensionsRef.current.width * nextZoom;
      const height = dimensionsRef.current.height * nextZoom;
      const maxX = Math.max(0, (width - VIEW_WIDTH) / 2);
      const maxY = Math.max(0, (height - VIEW_HEIGHT) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    [],
  );

  const panGesture = usePanGesture({
    runOnJS: true,
    maxPointers: 1,
    onBegin: () => {
      panStartOffsetRef.current = offsetRef.current;
    },
    onUpdate: ({ translationX, translationY }) => {
      const nextOffset = clampOffset(
        panStartOffsetRef.current.x + translationX,
        panStartOffsetRef.current.y + translationY,
      );
      offsetRef.current = nextOffset;
      setOffset(nextOffset);
    },
  });

  const pinchGesture = usePinchGesture({
    runOnJS: true,
    onBegin: () => {
      pinchStartZoomRef.current = zoomRef.current;
    },
    onUpdate: ({ scale }) => {
      const nextZoom = Math.max(
        1,
        Math.min(3, pinchStartZoomRef.current * scale),
      );
      const nextOffset = clampOffset(
        offsetRef.current.x,
        offsetRef.current.y,
        nextZoom,
      );
      zoomRef.current = nextZoom;
      offsetRef.current = nextOffset;
      setZoom(nextZoom);
      setOffset(nextOffset);
    },
  });

  const cropGesture = useSimultaneousGestures(panGesture, pinchGesture);

  const reset = () => {
    zoomRef.current = 1;
    offsetRef.current = { x: 0, y: 0 };
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const stepZoom = (delta: number) => {
    const next = Math.max(
      1,
      Math.min(3, Number((zoomRef.current + delta).toFixed(2))),
    );
    const nextOffset = clampOffset(offsetRef.current.x, offsetRef.current.y, next);
    zoomRef.current = next;
    offsetRef.current = nextOffset;
    setZoom(next);
    setOffset(nextOffset);
  };

  const applyCrop = async () => {
    if (!uri || !imageSize) return;
    setProcessing(true);
    try {
      const scale = Math.max(
        VIEW_WIDTH / imageSize.width,
        VIEW_HEIGHT / imageSize.height,
      );
      const scaleWithZoom = scale * zoom;
      const cropWidth = VIEW_WIDTH / scaleWithZoom;
      const cropHeight = VIEW_HEIGHT / scaleWithZoom;
      const originX = Math.max(
        0,
        Math.min(
          imageSize.width - cropWidth,
          (imageSize.width - cropWidth) / 2 - offset.x / scaleWithZoom,
        ),
      );
      const originY = Math.max(
        0,
        Math.min(
          imageSize.height - cropHeight,
          (imageSize.height - cropHeight) / 2 - offset.y / scaleWithZoom,
        ),
      );

      const result = await manipulateAsync(
        uri,
        [
          {
            crop: {
              originX,
              originY,
              width: cropWidth,
              height: cropHeight,
            },
          },
          { resize: { width: 1080, height: 1920 } },
        ],
        { compress: 0.92, format: SaveFormat.JPEG },
      );
      onApply(result.uri);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <LinearGradient
                colors={["#f59e0b", "#f43f5e"]}
                style={styles.headerIcon}
              >
                <Crop size={15} color="#ffffff" />
              </LinearGradient>
              <View style={styles.headerTextWrap}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>Crop & Frame (9:16)</Text>
                  <View style={styles.slotBadge}>
                    <Text style={styles.slotBadgeText}>Slot {slotNumber}</Text>
                  </View>
                </View>
                <Text style={styles.subtitle}>
                  Drag to pan, pinch or slide to zoom
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close crop modal"
            >
              <X size={16} color="#52525b" />
            </Pressable>
          </View>

          {isLandscapeAutoPrompt && (
            <View style={styles.landscapeNotice}>
              <Sparkles size={14} color="#d97706" />
              <Text style={styles.landscapeNoticeText}>
                Wide photo detected. Slide left or right to keep your subject centered.
              </Text>
            </View>
          )}

          {/* 9:16 Crop Stage with Rule-of-Thirds Overlay */}
          <View style={styles.stageOuter}>
            <GestureHandlerRootView style={styles.cropStage}>
              <GestureDetector gesture={cropGesture}>
                <View style={StyleSheet.absoluteFill} collapsable={false}>
                  {!!uri && (
                    <Image
                      source={{ uri }}
                      resizeMode="cover"
                      style={[
                        styles.cropImage,
                        {
                          width: baseDimensions.width * zoom,
                          height: baseDimensions.height * zoom,
                          transform: [
                            { translateX: offset.x },
                            { translateY: offset.y },
                          ],
                        },
                      ]}
                    />
                  )}

                  <View style={styles.gridOverlay} pointerEvents="none">
                    <View style={[styles.gridLineV, { left: "33.33%" }]} />
                    <View style={[styles.gridLineV, { left: "66.66%" }]} />
                    <View style={[styles.gridLineH, { top: "33.33%" }]} />
                    <View style={[styles.gridLineH, { top: "66.66%" }]} />
                  </View>

                  <View style={styles.dragHintPill} pointerEvents="none">
                    <Move size={10} color="#ffffff" />
                    <Text style={styles.dragHintText}>Drag to pan</Text>
                  </View>

                  <View style={styles.frameBorder} pointerEvents="none" />
                </View>
              </GestureDetector>
            </GestureHandlerRootView>
          </View>

          {/* Zoom Controls */}
          <View style={styles.zoomBar}>
            <Pressable
              onPress={() => stepZoom(-0.15)}
              style={styles.zoomStepBtn}
              accessibilityLabel="Zoom out"
            >
              <ZoomOut size={15} color="#3f3f46" />
            </Pressable>
            <Slider
              style={styles.slider}
              minimumValue={1}
              maximumValue={3}
              step={0.05}
              value={zoom}
              onValueChange={(value) => {
                const nextOffset = clampOffset(
                  offsetRef.current.x,
                  offsetRef.current.y,
                  value,
                );
                zoomRef.current = value;
                offsetRef.current = nextOffset;
                setZoom(value);
                setOffset(nextOffset);
              }}
              minimumTrackTintColor="#f43f5e"
              maximumTrackTintColor="#e4e4e7"
              thumbTintColor="#f43f5e"
            />
            <Pressable
              onPress={() => stepZoom(0.15)}
              style={styles.zoomStepBtn}
              accessibilityLabel="Zoom in"
            >
              <ZoomIn size={15} color="#3f3f46" />
            </Pressable>
            <View style={styles.zoomReadout}>
              <Text style={styles.zoomReadoutText}>{zoom.toFixed(1)}x</Text>
            </View>
            <Pressable
              onPress={reset}
              style={styles.resetBtn}
              accessibilityLabel="Reset framing"
            >
              <RotateCcw size={14} color="#52525b" />
            </Pressable>
          </View>

          {/* Footer Actions */}
          <View style={styles.actions}>
            <Pressable onPress={onClose} style={styles.skipButton}>
              <Text style={styles.skipText}>
                {isLandscapeAutoPrompt ? "Skip" : "Cancel"}
              </Text>
            </Pressable>

            <Pressable
              onPress={applyCrop}
              disabled={processing || !imageSize}
              style={[
                styles.primaryWrap,
                (processing || !imageSize) && styles.disabled,
              ]}
            >
              <LinearGradient
                colors={["#f59e0b", "#f43f5e", "#ef4444"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryGradient}
              >
                {processing ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Check size={15} color="#ffffff" />
                )}
                <Text style={styles.primaryText}>
                  {processing
                    ? "Applying..."
                    : queueRemaining > 0
                      ? `Apply & Next (${queueRemaining})`
                      : "Apply Crop"}
                </Text>
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    backgroundColor: "rgba(9, 9, 11, 0.8)",
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 24,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f4f4f5",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  headerIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextWrap: {
    flex: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: "800",
    color: "#09090b",
  },
  slotBadge: {
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fecdd3",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  slotBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#e11d48",
  },
  subtitle: {
    marginTop: 1,
    fontSize: 11.5,
    color: "#71717a",
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#f4f4f5",
    alignItems: "center",
    justifyContent: "center",
  },
  landscapeNotice: {
    marginHorizontal: 16,
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  landscapeNoticeText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: "600",
    color: "#92400e",
  },
  stageOuter: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    backgroundColor: "#fafafa",
  },
  cropStage: {
    width: VIEW_WIDTH,
    height: VIEW_HEIGHT,
    borderRadius: 18,
    backgroundColor: "#09090b",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  cropImage: {
    position: "absolute",
  },
  gridOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  gridLineV: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: "rgba(255, 255, 255, 0.28)",
  },
  gridLineH: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.28)",
  },
  dragHintPill: {
    position: "absolute",
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(9, 9, 11, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dragHintText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#ffffff",
  },
  frameBorder: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.7)",
  },
  zoomBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#f4f4f5",
    backgroundColor: "#ffffff",
  },
  zoomStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#f4f4f5",
    alignItems: "center",
    justifyContent: "center",
  },
  slider: {
    flex: 1,
    height: 30,
  },
  zoomReadout: {
    backgroundColor: "#f4f4f5",
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 7,
  },
  zoomReadoutText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#3f3f46",
  },
  resetBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#f4f4f5",
    alignItems: "center",
    justifyContent: "center",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 6,
  },
  skipButton: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e4e4e7",
    backgroundColor: "#ffffff",
  },
  skipText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#52525b",
  },
  primaryWrap: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  primaryGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  primaryText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#ffffff",
  },
  disabled: {
    opacity: 0.5,
  },
});
