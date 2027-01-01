/** Turns the pixels of a cover into the colours of its spine. */

export interface CoverPalette {
  background: string;
  ink: string;
  accent: string;
  /** Centre of the most vivid part of the cover, in percent. */
  focusX: number;
  focusY: number;
}

type Rgb = [number, number, number];

const CLUSTERS = 6;
const ITERATIONS = 8;
const MIN_TITLE_CONTRAST = 4.5;
const LIGHT_INK: Rgb = [255, 250, 240];
const DARK_INK: Rgb = [22, 20, 22];

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function chroma(color: Rgb): number {
  return (Math.max(...color) - Math.min(...color)) / 255;
}

function toHex(color: Rgb): string {
  return `#${color
    .map((value) =>
      Math.round(Math.min(255, Math.max(0, value)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** Main colours with their share of the cover, largest first. */
function clusterColors(pixels: Rgb[]): { color: Rgb; share: number }[] {
  const step = Math.max(1, Math.floor(pixels.length / CLUSTERS));
  let centers = Array.from(
    { length: CLUSTERS },
    (_, index) => pixels[Math.min(pixels.length - 1, index * step)],
  );
  let sizes = new Array<number>(CLUSTERS).fill(0);

  for (let round = 0; round < ITERATIONS; round++) {
    const sums = centers.map(() => [0, 0, 0]);
    sizes = centers.map(() => 0);
    for (const pixel of pixels) {
      let best = 0;
      let bestDistance = Infinity;
      centers.forEach((center, index) => {
        const distance =
          (pixel[0] - center[0]) ** 2 +
          (pixel[1] - center[1]) ** 2 +
          (pixel[2] - center[2]) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      });
      sizes[best] += 1;
      pixel.forEach((value, channel) => {
        sums[best][channel] += value;
      });
    }
    centers = centers.map((center, index) =>
      sizes[index] > 0
        ? (sums[index].map((value) => value / sizes[index]) as Rgb)
        : center,
    );
  }

  return centers
    .map((color, index) => ({ color, share: sizes[index] / pixels.length }))
    .filter(({ share }) => share > 0)
    .sort((a, b) => b.share - a.share);
}

/** `data` is RGBA, row by row, as a canvas returns it. */
export function extractCoverPalette(
  data: ArrayLike<number>,
  width: number,
  height: number,
): CoverPalette {
  const at = (x: number, y: number): Rgb => {
    const offset = (y * width + x) * 4;
    return [data[offset], data[offset + 1], data[offset + 2]];
  };

  const pixels: Rgb[] = [];
  const edge: Rgb[] = [];
  const edgeEnd = Math.max(2, Math.round(width * 0.09));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = at(x, y);
      pixels.push(pixel);
      // The outermost column is often a scanning shadow.
      if (x >= 1 && x <= edgeEnd && y > 1 && y < height - 2) {
        edge.push(pixel);
      }
    }
  }

  // The spine continues the left edge of the cover.
  let background = [0, 1, 2].map((channel) =>
    median(edge.map((pixel) => pixel[channel])),
  ) as Rgb;
  const spread =
    edge.reduce(
      (total, pixel) =>
        total +
        (Math.abs(pixel[0] - background[0]) +
          Math.abs(pixel[1] - background[1]) +
          Math.abs(pixel[2] - background[2])) /
          3,
      0,
    ) / Math.max(1, edge.length);
  if (spread > 20 && luminance(background) < 0.35) {
    background = background.map((value) => value * 0.62) as Rgb;
  }

  const colors = clusterColors(pixels);
  const readable = colors
    .filter(({ color }) => contrast(color, background) >= MIN_TITLE_CONTRAST)
    .map(({ color, share }) => ({
      color,
      weight:
        contrast(color, background) ** 0.7 *
        (1 + 1.5 * chroma(color)) *
        share ** 0.18,
    }))
    .sort((a, b) => b.weight - a.weight);
  const plainInk =
    contrast(LIGHT_INK, background) > contrast(DARK_INK, background)
      ? LIGHT_INK
      : DARK_INK;
  const ink = readable[0]?.color ?? plainInk;

  const accent =
    [...colors].sort(
      (a, b) =>
        chroma(b.color) * Math.min(contrast(b.color, background), 4) -
        chroma(a.color) * Math.min(contrast(a.color, background), 4),
    )[0]?.color ?? ink;

  let focusX = 50;
  let focusY = 60;
  let bestVividness = -1;
  for (let fy = 0.25; fy <= 0.8; fy += 0.05) {
    for (let fx = 0.3; fx <= 0.7; fx += 0.1) {
      let total = 0;
      let count = 0;
      const top = Math.max(0, Math.floor((fy - 0.12) * height));
      const bottom = Math.min(height, Math.ceil((fy + 0.12) * height));
      const left = Math.max(0, Math.floor((fx - 0.18) * width));
      const right = Math.min(width, Math.ceil((fx + 0.18) * width));
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          total += chroma(at(x, y));
          count += 1;
        }
      }
      const vividness = total / Math.max(1, count);
      if (vividness > bestVividness + 0.001) {
        bestVividness = vividness;
        focusX = Math.round(fx * 100);
        focusY = Math.round(fy * 100);
      }
    }
  }

  return {
    background: toHex(background),
    ink: toHex(ink),
    accent: toHex(accent),
    focusX,
    focusY,
  };
}
