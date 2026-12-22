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
import {
  V1_EFFECT_STYLE,
  getV1CutEffects,
} from "../../engine/v1Effects";

type MediaKind = "image" | "video";

type Props = {
  spec: TemplateSpecV1;
  mediaUris: (string | null)[];
  mediaTypes: MediaKind[];
  frame: number;
  /**
   * Size of the on-screen canvas in logical pixels. The spec is authored in
   * spec.width x spec.height units, so the whole scene is scaled to fit.
   */
  viewWidth?: number;
  viewHeight?: number;
};

function MediaCell({
  cell,
  uri,
}: {
  cell: LayoutCell;
  uri: string | null;
}) {
  const image = useImage(uri || null);

  if (
    !image ||
    !Number.isFinite(cell.width) ||
    !Number.isFinite(cell.height) ||
    cell.width <= 0 ||
    cell.height <= 0 ||
    image.width() <= 0 ||
    image.height() <= 0
  ) {
    return null;
  }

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

export default function FrameRenderer({
  spec,
  mediaUris,
  mediaTypes,
  frame,
  viewWidth,
  viewHeight,
}: Props) {
  const WIDTH = spec.width;
  const HEIGHT = spec.height;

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
    if (
      state?.cut.transitionIn !== "diagonal-wipe" ||
      WIDTH <= 0 ||
      HEIGHT <= 0
    ) {
      return null;
    }

    const progress = state.transition.wipeProgress ?? 150;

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
    state?.cut.transitionIn,
    state?.transition.wipeProgress,
    WIDTH,
    HEIGHT,
  ]);

  const cardPaddingX = WIDTH * FRAMED_CARD_STYLE.horizontalPaddingRatio;
  const cardPaddingY = HEIGHT * FRAMED_CARD_STYLE.verticalPaddingRatio;
  const cardWidth = WIDTH - cardPaddingX * 2;
  const cardHeight = HEIGHT - cardPaddingY * 2;
  const cardRadius =
    WIDTH * FRAMED_CARD_STYLE.cornerRadiusPerReferenceWidth;
  const cardBorderWidth =
    WIDTH * FRAMED_CARD_STYLE.borderWidthPerReferenceWidth;

  const framedCardClip = useMemo(() => {
    if (cardWidth <= 0 || cardHeight <= 0) return undefined;
    // A rounded rect can be used as a clip directly; no path object needed.
    return Skia.RRectXY(
      Skia.XYWHRect(cardPaddingX, cardPaddingY, cardWidth, cardHeight),
      cardRadius,
      cardRadius,
    );
  }, [cardHeight, cardPaddingX, cardPaddingY, cardRadius, cardWidth]);

  if (!state || WIDTH <= 0 || HEIGHT <= 0) {
    return (
      <Rect
        x={0}
        y={0}
        width={Math.max(1, WIDTH)}
        height={Math.max(1, HEIGHT)}
        color={spec.backgroundColor || "#000000"}
      />
    );
  }

  const { cut, motion, transition } = state;
  const effects = getV1CutEffects(spec, cut, frame);
  const {
    cameraFlashOpacity,
    goldenSunlightOpacity,
    filmBurnOpacity,
    endFadeOpacity,
    themeAuraOpacity,
  } = effects;
  const showEmeraldAura = effects.emeraldAura;
  const showCrimsonNoir = effects.crimsonNoir;
  const showThemeAura = effects.themeAuraColor !== null;
  const showScanlines = effects.scanlines;

  const localFrame = frame - cut.startFrame;
  const duration = cut.endFrame - cut.startFrame;

  const goldenSunlightScale =
    1 +
    V1_EFFECT_STYLE.goldenSunlight.radiusScaleGrowth *
      effects.goldenSunlightGrowth;

  const filmBurnTranslateX = effects.filmBurnTranslateXRatio * WIDTH;
  const filmBurnScale = V1_EFFECT_STYLE.filmBurn.scale;
  const sceneScaleX = viewWidth && viewWidth > 0 ? viewWidth / WIDTH : 1;
  const sceneScaleY = viewHeight && viewHeight > 0 ? viewHeight / HEIGHT : 1;

  const filterMatrix = getFilterMatrixForFrame(
    cut.filter,
    localFrame,
    duration,
  );
  const previousBlurLayer =
    previousState &&
    Number.isFinite(previousState.transition.blur) &&
    previousState.transition.blur > 0 ? (
      <Paint>
        <Blur blur={previousState.transition.blur} />
      </Paint>
    ) : undefined;
  const transitionBlurLayer =
    Number.isFinite(transition.blur) && transition.blur > 0 ? (
      <Paint>
        <Blur blur={transition.blur} />
      </Paint>
    ) : undefined;
  const layout = cut.layout ?? "full";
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
    <Group transform={[{ scaleX: sceneScaleX }, { scaleY: sceneScaleY }]}>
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

          <Group clip={framedCardClip}>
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
          color={V1_EFFECT_STYLE.cameraFlashColor}
          opacity={cameraFlashOpacity}
        />
      )}

      {goldenSunlightOpacity > 0 && (
        <Group blendMode="screen">
          <Circle
            cx={WIDTH * 0.5}
            cy={HEIGHT * V1_EFFECT_STYLE.goldenSunlight.centerYRatio}
            r={Math.hypot(WIDTH, HEIGHT) * 0.5 * goldenSunlightScale}
            opacity={goldenSunlightOpacity}
          >
            <RadialGradient
              c={vec(
                WIDTH * 0.5,
                HEIGHT * V1_EFFECT_STYLE.goldenSunlight.centerYRatio,
              )}
              r={Math.hypot(WIDTH, HEIGHT) * 0.5 * goldenSunlightScale}
              colors={[...V1_EFFECT_STYLE.goldenSunlight.colors]}
              positions={[...V1_EFFECT_STYLE.goldenSunlight.positions]}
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
          origin={vec(
            WIDTH * V1_EFFECT_STYLE.filmBurn.centerXRatio,
            HEIGHT * V1_EFFECT_STYLE.filmBurn.centerYRatio,
          )}
        >
          <Circle
            cx={WIDTH * V1_EFFECT_STYLE.filmBurn.centerXRatio}
            cy={HEIGHT * V1_EFFECT_STYLE.filmBurn.centerYRatio}
            r={Math.hypot(WIDTH, HEIGHT) * 0.5}
            opacity={filmBurnOpacity}
          >
            <RadialGradient
              c={vec(
                WIDTH * V1_EFFECT_STYLE.filmBurn.centerXRatio,
                HEIGHT * V1_EFFECT_STYLE.filmBurn.centerYRatio,
              )}
              r={Math.hypot(WIDTH, HEIGHT) * 0.5}
              colors={[...V1_EFFECT_STYLE.filmBurn.colors]}
              positions={[...V1_EFFECT_STYLE.filmBurn.positions]}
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
              colors={[...V1_EFFECT_STYLE.emeraldAura.colors]}
              positions={[...V1_EFFECT_STYLE.emeraldAura.positions]}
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
              colors={[...V1_EFFECT_STYLE.crimsonNoir.colors]}
              positions={[...V1_EFFECT_STYLE.crimsonNoir.positions]}
            />
          </Circle>
        </Group>
      )}

      {showThemeAura && (
        <Circle
          cx={WIDTH * V1_EFFECT_STYLE.themeAura.centerXRatio}
          cy={HEIGHT * V1_EFFECT_STYLE.themeAura.centerYRatio}
          r={Math.max(WIDTH, HEIGHT) * V1_EFFECT_STYLE.themeAura.radiusScale}
          opacity={themeAuraOpacity}
        >
          <RadialGradient
            c={vec(
              WIDTH * V1_EFFECT_STYLE.themeAura.centerXRatio,
              HEIGHT * V1_EFFECT_STYLE.themeAura.centerYRatio,
            )}
            r={Math.max(WIDTH, HEIGHT) * V1_EFFECT_STYLE.themeAura.radiusScale}
            colors={[
              V1_EFFECT_STYLE.themeAura.innerColor,
              effects.themeAuraColor ?? V1_EFFECT_STYLE.themeAura.innerColor,
            ]}
            positions={[...V1_EFFECT_STYLE.themeAura.positions]}
          />
        </Circle>
      )}

      {showScanlines && (
        <Group>
          {Array.from(
            {
              length: Math.ceil(
                1 / V1_EFFECT_STYLE.scanlines.pitchRatio,
              ),
            },
            (_, index) => (
              <Rect
                key={`scanline-${index}`}
                x={0}
                y={index * HEIGHT * V1_EFFECT_STYLE.scanlines.pitchRatio}
                width={WIDTH}
                height={HEIGHT * V1_EFFECT_STYLE.scanlines.thicknessRatio}
                color={V1_EFFECT_STYLE.scanlines.color}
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
    </Group>
  );
}
