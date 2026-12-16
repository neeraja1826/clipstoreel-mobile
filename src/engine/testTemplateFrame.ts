import { drawTemplateFrame } from "./drawTemplateFrame";
import { createOffscreenFrameRenderer } from "./offscreenFrameRenderer";
import { loadSkiaImage } from "./loadSkiaImage";
import { readFramePixels } from "./readFramePixels";
import type { TemplateSpecV1 } from "./templateSpec";

export async function testTemplateFrame(
  spec: TemplateSpecV1,
  mediaUris: (string | null)[],
) {
  const images = await Promise.all(
    mediaUris.map(async (uri) => {
      if (!uri) return null;
      return loadSkiaImage(uri);
    }),
  );

  const renderer = createOffscreenFrameRenderer(
    spec.width,
    spec.height,
  );

  try {
    const result = renderer.render((canvas) => {
      drawTemplateFrame(canvas, {
        spec,
        frame: 0,
        images,
      });
    });

    const frameData = readFramePixels(result);

    console.log("FRAME DATA READY:", {
      width: frameData.width,
      height: frameData.height,
      success: true,
    });

    result.dispose();
  } finally {
    images.forEach((image) => image?.dispose());
    renderer.dispose();
  }
}
