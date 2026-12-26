/**
 * One soft background colour for a cover: the average of its RGBA pixels,
 * weighted towards the colourful ones, with its lightness evened out.
 */
export function getAmbientColor(pixels: ArrayLike<number>): string | null {
  let red = 0;
  let green = 0;
  let blue = 0;
  let total = 0;

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const max = Math.max(r, g, b);
    // Near-black and grey pixels barely count, so they do not wash out the hue.
    const weight = 0.02 + ((max - Math.min(r, g, b)) / 255) ** 2;
    red += r * weight;
    green += g * weight;
    blue += b * weight;
    total += weight;
  }

  if (total === 0) {
    return null;
  }

  const r = red / total / 255;
  const g = green / total / 255;
  const b = blue / total / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const lightness = (max + min) / 2;
  const saturation =
    delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

  let hue = 0;
  if (delta !== 0) {
    if (max === r) {
      hue = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      hue = 60 * ((b - r) / delta + 2);
    } else {
      hue = 60 * ((r - g) / delta + 4);
    }
  }

  return `hsl(${Math.round((hue + 360) % 360)} ${Math.round(
    Math.min(saturation, 0.7) * 100,
  )}% 45%)`;
}
