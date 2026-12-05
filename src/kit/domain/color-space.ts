// Colours of other spaces as sRGB, the one space every reader of a kit's tokens knows. Pure.
// OKLCH goes through OKLab (Bjorn Ottosson's matrices) and the sRGB transfer function; what falls
// outside sRGB is clipped, channel by channel, to 0..1.

export type Srgb = {
  components: [number, number, number];
  alpha: number;
  hex: string;
};

const clip = (value: number): number => Math.min(1, Math.max(0, value));
/** Six places, far below one step of an 8-bit channel: the transfer gives 0.9999999999999999 for 1. */
const PLACES = 1e6;
const channel = (value: number): number => Math.round(clip(value) * PLACES) / PLACES;

function toSrgb(red: number, green: number, blue: number, alpha: number): Srgb {
  const components: [number, number, number] = [channel(red), channel(green), channel(blue)];
  const hex = components
    .map((channel) =>
      Math.round(channel * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
  return { components, alpha: clip(alpha), hex: `#${hex}` };
}

/** The sRGB transfer function, for a linear channel already inside 0..1. */
const encode = (linear: number): number => {
  const value = clip(linear);
  return value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
};

/** `l` from 0 to 1, `c` from 0, `h` in degrees (`'none'` reads as 0). */
export function oklchToSrgb(l: number, c: number, h: number | 'none', alpha = 1): Srgb {
  const angle = ((h === 'none' ? 0 : h) * Math.PI) / 180;
  const a = c * Math.cos(angle);
  const b = c * Math.sin(angle);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return toSrgb(
    encode(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short),
    encode(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short),
    encode(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short),
    alpha,
  );
}

/** `h` in degrees, `s` and `l` from 0 to 100. */
export function hslToSrgb(h: number, s: number, l: number, alpha = 1): Srgb {
  const hue = ((h % 360) + 360) % 360;
  const light = l / 100;
  const spread = (s / 100) * Math.min(light, 1 - light);
  const channel = (n: number): number => {
    const k = (n + hue / 30) % 12;
    return light - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return toSrgb(channel(0), channel(8), channel(4), alpha);
}
