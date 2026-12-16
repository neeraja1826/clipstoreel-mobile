import React, { useMemo } from "react";
import {
  Blur,
  Circle,
  ColorMatrix,
  Group,
  Image as SkiaImage,
  Paint,
  RadialGradient,
  Rect,
  RoundedRect,
  Skia,
  useImage,
  vec,
} from "@shopify/react-native-skia";

import type { TemplateSpecV1 } from "../../engine/templateSpec";
import { FRAMED_CARD_STYLE } from "../../constants/framedCard";
import {
  getFrameState,
  getPreviousCutState,
} from "../../engine/frameMath";
import { getFilterMatrixForFrame } from "../../engine/filterMatrices";
import {
  getLayoutCells,
  type LayoutCell,
} from "../../engine/layout";

type MediaKind = "image" | "video";

type Props = {
  spec: TemplateSpecV1;
  mediaUris: (string | null)[];
  mediaTypes: MediaKind[];
  frame: number;
};

function MediaCell({
  cell,
  uri,
}: {
  cell: LayoutCell;
  uri: string | null;
}) {
  const image = useImage(uri || "");

  if (!image) return null;

  return (
    <SkiaImage
      image={image}
      x={cell.x}
      y={cell.y}
      width={cell.width}
      height={cell.height}
      fit="cover"
    />
  );
}

function getCameraFlashOpacity(
  frame: number,
  duration: number,
  intensity: number,
): number {
  const dur = Math.max(4, duration);
  const k1 = dur * 0.18;

  if (frame > dur) return 0;

  const opacity =
    frame <= k1
      ? 0.95 + (0.45 - 0.95) * (frame / k1)
      : 0.45 * (1 - (frame - k1) / (dur - k1));

  return Math.max(0, Math.min(1, opacity * intensity));
}

function getGoldenSunlightOpacity(
  frame: number,
  duration: number,
  intensity: number,
): number {
  const dur = Math.max(4, duration);
  const k1 = dur * 0.18;
  const k2 = dur * 0.58;

  if (frame > dur) return 0;

  let opacity: number;

  if (frame <= k1) {
    opacity = 0.85 + (0.95 - 0.85) * (frame / k1);
  } else if (frame <= k2) {
    opacity = 0.95 + (0.38 - 0.95) * ((frame - k1) / (k2 - k1));
  } else {
    opacity = 0.38 * (1 - (frame - k2) / (dur - k2));
  }

  return Math.max(0, Math.min(1, opacity * intensity));
}

function getFilmBurnOpacity(
  frame: number,
  duration: number,
  intensity: number,
): number {
  const dur = Math.max(4, duration);
  const k1 = dur * 0.18;
  const k2 = dur * 0.58;

  if (frame > dur) return 0;

  let opacity: number;

  if (frame <= k1) {
    opacity = 0.70 + (0.92 - 0.70) * (frame / k1);
  } else if (frame <= k2) {
    opacity = 0.92 + (0.42 - 0.92) * ((frame - k1) / (k2 - k1));
  } else {
    opacity = 0.42 * (1 - (frame - k2) / (dur - k2));
  }

  return Math.max(0, Math.min(1, opacity * intensity));
}

export default function FrameRenderer({
  spec,
  mediaUris,
  mediaTypes,
  frame,
}: Props) {
  const WIDTH = spec.width;
  const HEIGHT = spec.height;
  const fadeFrames = spec.endFadeOutFrames ?? 0;

  const endFadeOpacity =
    fadeFrames > 0
      ? Math.max(
          0,
          Math.min(1, (frame - (spec.baseDurationFrames - fadeFrames)) / fadeFrames)
        )
      : 0;

  const state = useMemo(
    () => getFrameState(spec, frame),
    [spec, frame],
  );

  const previousState = useMemo(() => {
    if (
      !state ||
      state.cut.transitionIn !== "diagonal-wipe"
    ) {
      return null;
    }

    return getPreviousCutState(spec, state.cutIndex);
  }, [spec, state]);

  const diagonalWipePath = useMemo(() => {
    const progress = state?.transition.wipeProgress ?? 150;

    const x1 = (progress / 100) * WIDTH;
    const x2 = ((progress - 50) / 100) * WIDTH;

    const svgPath = `
    M 0 0
    L ${x1} 0
    L ${x2} ${HEIGHT}
    L 0 ${HEIGHT}
    Z
  `;

    return Skia.Path.MakeFromSVGString(svgPath);
  }, [
    state?.transition.wipeProgress,
    WIDTH,
    HEIGHT,
  ]);

  if (!state) {
    return (
      <Rect
        x={0}
        y={0}
        width={WIDTH}
        height={HEIGHT}
        color={spec.backgroundColor || "#000000"}
      />
    );
  }

  const { cut, motion, transition } = state;
  const showEmeraldAura = cut.filter === "emerald-aura";
  const showCrimsonNoir = cut.filter === "crimson-noir";
  const themeAuraOpacity = spec.themeAuraOpacity ?? 0.35;

  const showThemeAura = Boolean(
    spec.themeAuraColor && themeAuraOpacity > 0,
  );
  const showScanlines = spec.scanlines === true;

  const localFrame = frame - cut.startFrame;
  const duration = cut.endFrame - cut.startFrame;

  const lightFxDuration = Math.max(
    4,
    cut.lightFxFrames ?? Math.min(18, duration),
  );

  const lightFxIntensity = cut.lightFxIntensity ?? 0.95;

  const cameraFlashOpacity =
    cut.lightFx === "camera-flash"
      ? getCameraFlashOpacity(
          localFrame,
          lightFxDuration,
          lightFxIntensity,
        )
      : 0;

  const goldenSunlightOpacity =
    cut.lightFx === "golden-sunlight"
      ? getGoldenSunlightOpacity(
          localFrame,
          lightFxDuration,
          lightFxIntensity,
        )
      : 0;

  const goldenSunlightScale =
    1 + 0.25 * Math.min(1, localFrame / lightFxDuration);

  const filmBurnOpacity =
    cut.lightFx === "film-burn"
      ? getFilmBurnOpacity(
          localFrame,
          lightFxDuration,
          lightFxIntensity,
        )
      : 0;

  const filmBurnTranslateX =
    -25 + 60 * Math.min(1, localFrame / lightFxDuration);

  const filmBurnScale = 1.12;

  const filterMatrix = getFilterMatrixForFrame(
    cut.filter,
    localFrame,
    duration,
  );
  const previousBlurLayer =
    previousState && previousState.transition.blur > 0 ? (
      <Paint>
        <Blur blur={previousState.transition.blur} />
      </Paint>
    ) : undefined;
  const transitionBlurLayer =
    transition.blur > 0 ? (
      <Paint>
        <Blur blur={transition.blur} />
      </Paint>
    ) : undefined;
  const layout = cut.layout ?? "full";
  const cardPaddingX = WIDTH * FRAMED_CARD_STYLE.horizontalPaddingRatio;
  const cardPaddingY = HEIGHT * FRAMED_CARD_STYLE.verticalPaddingRatio;
  const cardWidth = WIDTH - cardPaddingX * 2;
  const cardHeight = HEIGHT - cardPaddingY * 2;
  const cardRadius =
    WIDTH * FRAMED_CARD_STYLE.cornerRadiusPerReferenceWidth;
  const cardBorderWidth =
    WIDTH * FRAMED_CARD_STYLE.borderWidthPerReferenceWidth;
  const cells = getLayoutCells(
    layout,
    cut.slotIndex,
    cut.extraSlotIndices ?? [],
    WIDTH,
    HEIGHT,
  );

  const scale = motion.scale * transition.extraScale;
  const translateX = motion.translateX + transition.translateX;
  const translateY = motion.translateY + transition.translateY;

  const fullTransform = [
    { translateX: WIDTH / 2 + translateX },
    { translateY: HEIGHT / 2 + translateY },
    { rotate: (motion.rotateDeg * Math.PI) / 180 },
    { scale },
    { translateX: -WIDTH / 2 },
    { translateY: -HEIGHT / 2 },
  ];

  const transitionTransform = [
    { translateX: WIDTH / 2 + transition.translateX },
    { translateY: HEIGHT / 2 + transition.translateY },
    { scale: transition.extraScale },
    { translateX: -WIDTH / 2 },
    { translateY: -HEIGHT / 2 },
  ];

  return (
    <>
      <Rect
        x={0}
        y={0}
        width={WIDTH}
        height={HEIGHT}
        color={
          state.cut.layout === "framed-card"
            ? FRAMED_CARD_STYLE.backgroundColor
            : spec.backgroundColor || "#000000"
        }
      />

      {previousState && (
        <Group
          opacity={previousState.transition.opacity}
          transform={
            (previousState.cut.layout ?? "full") === "full"
              ? [
                  {
                    translateX:
                      WIDTH / 2 +
                      previousState.motion.translateX +
                      previousState.transition.translateX,
                  },
                  {
                    translateY:
                      HEIGHT / 2 +
                      previousState.motion.translateY +
                      previousState.transition.translateY,
                  },
                  {
                    rotate:
                      (previousState.motion.rotateDeg * Math.PI) / 180,
                  },
                  {
                    scale:
                      previousState.motion.scale *
                      previousState.transition.extraScale,
                  },
                  { translateX: -WIDTH / 2 },
                  { translateY: -HEIGHT / 2 },
                ]
              : undefined
          }
        >
          <Group layer={previousBlurLayer}>
            <Group
              layer={
                <ColorMatrix
                  matrix={getFilterMatrixForFrame(
                    previousState.cut.filter,
                    previousState.localFrame,
                    previousState.duration,
                  )}
                />
              }
            >
              {getLayoutCells(
                previousState.cut.layout ?? "full",
                previousState.cut.slotIndex,
                previousState.cut.extraSlotIndices ?? [],
                WIDTH,
                HEIGHT,
              ).map((cell, index) => {
                if (
                  mediaTypes[cell.slotIndex] === "video"
                ) {
                  return null;
                }

                return (
                  <MediaCell
                    key={`previous-${cell.slotIndex}-${index}`}
                    cell={cell}
                    uri={mediaUris[cell.slotIndex] ?? null}
                  />
                );
              })}
            </Group>
          </Group>
        </Group>
      )}

      {layout === "framed-card" && (
        <Group
          opacity={transition.opacity}
          transform={transitionTransform}
          clip={
            cut.transitionIn === "diagonal-wipe" &&
            diagonalWipePath
              ? diagonalWipePath
              : undefined
          }
          layer={transitionBlurLayer}
        >
          <Group
            transform={[
              { translateX: (WIDTH * (1 - FRAMED_CARD_STYLE.backdropScale)) / 2 },
              { translateY: (HEIGHT * (1 - FRAMED_CARD_STYLE.backdropScale)) / 2 },
              { scale: FRAMED_CARD_STYLE.backdropScale },
            ]}
          >
            <Group layer={<ColorMatrix matrix={filterMatrix} />}>
              <Group
                layer={
                  <Paint>
                    <Blur
                      blur={
                        WIDTH *
                        FRAMED_CARD_STYLE.backdropBlurPerReferenceWidth
                      }
                    />
                  </Paint>
                }
              >
                {mediaTypes[cut.slotIndex] !== "video" && (
                  <MediaCell
                    cell={{
                      slotIndex: cut.slotIndex,
                      x: 0,
                      y: 0,
                      width: WIDTH,
                      height: HEIGHT,
                    }}
                    uri={mediaUris[cut.slotIndex] ?? null}
                  />
                )}
              </Group>
            </Group>
          </Group>

          <Rect
            x={0}
            y={0}
            width={WIDTH}
            height={HEIGHT}
            color="#000000"
            opacity={FRAMED_CARD_STYLE.backdropDimOpacity}
          />

          <Group
            clip={Skia.Path.RRect(
              Skia.RRectXY(
                Skia.XYWHRect(
                  cardPaddingX,
                  cardPaddingY,
                  cardWidth,
                  cardHeight,
                ),
                cardRadius,
                cardRadius,
              ),
            )}
          >
          {mediaTypes[cut.slotIndex] !== "video" && (
            <Group layer={<ColorMatrix matrix={filterMatrix} />}>
              <MediaCell
                cell={{
                  slotIndex: cut.slotIndex,
                  x: cardPaddingX,
                  y: cardPaddingY,
                  width: cardWidth,
                  height: cardHeight,
                }}
                uri={mediaUris[cut.slotIndex] ?? null}
              />
            </Group>
          )}
          </Group>

          <RoundedRect
            x={cardPaddingX}
            y={cardPaddingY}
            width={cardWidth}
            height={cardHeight}
            r={cardRadius}
            color={cut.auraColor ?? FRAMED_CARD_STYLE.borderColor}
            style="stroke"
            strokeWidth={cardBorderWidth}
          />
        </Group>
      )}

      {layout !== "framed-card" && (
        <Group
          opacity={transition.opacity}
          transform={
            layout === "full"
              ? fullTransform
              : transitionTransform
          }
          clip={
            cut.transitionIn === "diagonal-wipe" &&
            diagonalWipePath
              ? diagonalWipePath
              : undefined
          }
        >
          <Group layer={transitionBlurLayer}>
            <Group layer={<ColorMatrix matrix={filterMatrix} />}>
              {cells.map((cell, index) => {
                if (mediaTypes[cell.slotIndex] === "video") {
                  return null;
                }

                return (
                  <MediaCell
                    key={`${cell.slotIndex}-${index}`}
                    cell={cell}
                    uri={mediaUris[cell.slotIndex] ?? null}
                  />
                );
              })}
            </Group>
          </Group>
        </Group>
      )}

      {transition.flashOpacity > 0 && (
        <Rect
          x={0}
          y={0}
          width={WIDTH}
          height={HEIGHT}
          color={transition.flashColor}
          opacity={transition.flashOpacity}
        />
      )}

      {cameraFlashOpacity > 0 && (
        <Rect
          x={0}
          y={0}
          width={WIDTH}
          height={HEIGHT}
          color="#FFFFFF"
          opacity={cameraFlashOpacity}
        />
      )}

      {goldenSunlightOpacity > 0 && (
        <Group blendMode="screen">
          <Circle
            cx={WIDTH * 0.5}
            cy={HEIGHT * (806 / 1920)}
            r={Math.hypot(WIDTH, HEIGHT) * 0.5 * goldenSunlightScale}
            opacity={goldenSunlightOpacity}
          >
            <RadialGradient
              c={vec(WIDTH * 0.5, HEIGHT * (806 / 1920))}
              r={Math.hypot(WIDTH, HEIGHT) * 0.5 * goldenSunlightScale}
              colors={[
                "rgba(255,255,255,0.96)",
                "rgba(254,240,138,0.82)",
                "rgba(251,146,60,0.45)",
                "rgba(251,146,60,0)",
              ]}
              positions={[0, 0.32, 0.65, 1]}
            />
          </Circle>
        </Group>
      )}

      {filmBurnOpacity > 0 && (
        <Group
          blendMode="screen"
          transform={[
            { translateX: filmBurnTranslateX },
            { scale: filmBurnScale },
          ]}
          origin={vec(WIDTH * 0.25, HEIGHT * 0.35)}
        >
          <Circle
            cx={WIDTH * 0.25}
            cy={HEIGHT * 0.35}
            r={Math.hypot(WIDTH, HEIGHT) * 0.5}
            opacity={filmBurnOpacity}
          >
            <RadialGradient
              c={vec(WIDTH * 0.25, HEIGHT * 0.35)}
              r={Math.hypot(WIDTH, HEIGHT) * 0.5}
              colors={[
                "rgba(254,215,170,0.92)",
                "rgba(249,115,22,0.75)",
                "rgba(225,29,72,0.38)",
                "rgba(225,29,72,0)",
              ]}
              positions={[0, 0.38, 0.72, 1]}
            />
          </Circle>
        </Group>
      )}

      {showEmeraldAura && (
        <Group blendMode="screen">
          <Circle
            cx={WIDTH / 2}
            cy={HEIGHT / 2}
            r={Math.hypot(WIDTH, HEIGHT) / 2}
          >
            <RadialGradient
              c={vec(WIDTH / 2, HEIGHT / 2)}
              r={Math.hypot(WIDTH, HEIGHT) / 2}
              colors={[
                "rgba(16,185,129,0.06)",
                "rgba(16,185,129,0.06)",
                "rgba(6,78,59,0.52)",
              ]}
              positions={[0, 0.35, 1]}
            />
          </Circle>
        </Group>
      )}

      {showCrimsonNoir && (
        <Group>
          <Circle
            cx={WIDTH / 2}
            cy={HEIGHT / 2}
            r={Math.hypot(WIDTH, HEIGHT) / 2}
          >
            <RadialGradient
              c={vec(WIDTH / 2, HEIGHT / 2)}
              r={Math.hypot(WIDTH, HEIGHT) / 2}
              colors={[
                "rgba(220,38,38,0.08)",
                "rgba(220,38,38,0.08)",
                "rgba(69,10,10,0.55)",
              ]}
              positions={[0, 0.30, 1]}
            />
          </Circle>
        </Group>
      )}

      {showThemeAura && (
        <Circle
          cx={WIDTH * 0.5}
          cy={HEIGHT * 0.45}
          r={Math.max(WIDTH, HEIGHT) * 1.2}
          opacity={themeAuraOpacity}
        >
          <RadialGradient
            c={vec(WIDTH * 0.5, HEIGHT * 0.45)}
            r={Math.max(WIDTH, HEIGHT) * 1.2}
            colors={[
              "rgba(0,0,0,0)",
              spec.themeAuraColor!,
            ]}
            positions={[0.4, 1]}
          />
        </Circle>
      )}

      {showScanlines && (
        <Group>
          {Array.from(
            { length: Math.ceil(HEIGHT / 6) },
            (_, index) => (
              <Rect
                key={`scanline-${index}`}
                x={0}
                y={index * 6}
                width={WIDTH}
                height={2}
                color="rgba(0,0,0,0.16)"
              />
            ),
          )}
        </Group>
      )}

      {endFadeOpacity > 0 && (
        <Rect
          x={0}
          y={0}
          width={WIDTH}
          height={HEIGHT}
          color="black"
          opacity={endFadeOpacity}
        />
      )}
    </>
  );
}
