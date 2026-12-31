// Small helpers for everything that is painted.
export function blank(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(width))
  canvas.height = Math.max(1, Math.ceil(height))
  return canvas
}
export const between = (value, low, high) => Math.max(low, Math.min(high, value))
// From 0 to 1 with a soft start and a soft end.
export const smooth = (value) => value * value * (3 - 2 * value)
// Random numbers between 0 and 1 that are the same every time.
export const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
