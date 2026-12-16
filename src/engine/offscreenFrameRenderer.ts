import { Skia } from "@shopify/react-native-skia";

export type FrameDrawCallback = (
  canvas: ReturnType<
    NonNullable<
      ReturnType<typeof Skia.Surface.MakeOffscreen>
    >["getCanvas"]
  >
) => void;

export function createOffscreenFrameRenderer(
  width: number,
  height: number,
) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error("Invalid frame dimensions");
  }

  const surface = Skia.Surface.MakeOffscreen(width, height);

  if (!surface) {
    throw new Error("Unable to create offscreen Skia surface");
  }

  let disposed = false;

  return {
    render(draw: FrameDrawCallback) {
      if (disposed) {
        throw new Error("Offscreen renderer has been disposed");
      }

      const canvas = surface.getCanvas();

      canvas.clear(Skia.Color("#000000"));
      draw(canvas);

      surface.flush();

      return surface.makeImageSnapshot();
    },

    dispose() {
      if (disposed) return;

      disposed = true;
      surface.dispose();
    },
  };
}
