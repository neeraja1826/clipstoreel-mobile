# Changes

## Crashes / errors fixed
- `Skia.Path.RRect` does not exist in Skia 2.x -> framed-card layout crashed in preview AND export (FrameRenderer.tsx, drawTemplateFrame.ts). Now `Skia.Path.Make().addRRect()`.
- Native `getScaledFrameAtTime` stretched videos to the export size; now aspect-preserving and rotation-aware (MyModuleModule.kt).
- Native cleanup errors replaced the real encoder error, so HEVC -> AVC fallback never ran (MyModuleModule.kt).
- Export: backend-relative media/audio/overlay URLs now resolved like the preview; remote videos downloaded locally; failures at any stage clean up temp files and Skia objects; cancel now works while frames render; `content:` copies keep a proper extension.
- Layer drawing is exception-safe (save/restore + disposals in finally) and invalid colors no longer throw.
- Removed `URL.origin` / `URLSearchParams.set` dependence; removed per-tick audio console logging.

## Preview fixes
- Audio-driven timeline updated every 500 ms (expo-audio default) -> now frame-rate updates.
- Pause no longer jumps back to frame 0; scrubbing now seeks the audio too.
- Outro timer no longer runs side effects inside a React state updater.
- v1 canvas was drawn unscaled (cropped); now scaled to the preview. v1 text overlays scale from a reference width so they match export.
- Edit page preview shows the template media immediately (was blank until "Preview").
- Slider includes outro frames.

## Export parity (legacy v1 templates)
Export now draws camera flash, golden sunlight, film burn, emerald/crimson/theme auras, scanlines, end fade and text overlays, sharing constants/maths with the preview (engine/v1Effects.ts, engine/v1TextOverlay.ts).

## Quality picker
Tapping Export always asks Low / Medium / High (720p / 1080p / 1440x2560, defined in constants/exportProfiles.ts), then continues to the existing access / audio flow.
