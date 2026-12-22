/**
 * Shared guard helpers for preview components that interact with native media
 * SharedObjects and React Native layout callbacks.
 */

const LAYOUT_EPSILON = 0.5;

/**
 * Executes a side effect against a native Expo SharedObject (such as an audio
 * or video player) without throwing if the object was already released during
 * rapid cut switches or unmount.
 */
export function runSafely(fn: () => void): boolean {
  try {
    fn();
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns whether two layout measurements match within sub-pixel tolerance.
 */
export function isSameLayoutDimension(a: number, b: number): boolean {
  return Math.abs(a - b) < LAYOUT_EPSILON;
}

/**
 * Returns whether two 2D layout boxes match within sub-pixel tolerance.
 */
export function isSameLayoutSize(
  a: { width: number; height: number },
  b: { width: number; height: number },
): boolean {
  return isSameLayoutDimension(a.width, b.width) &&
    isSameLayoutDimension(a.height, b.height);
}
