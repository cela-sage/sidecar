type Triple = readonly [number, number, number];

export interface OklabMixing {
  color: string;
  into: string;
  share: number;
}

const TO_CONES: readonly Triple[] = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];
const TO_LAB: readonly Triple[] = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
];
const FROM_LAB: readonly Triple[] = [
  [1, 0.3963377774, 0.2158037573],
  [1, -0.1055613458, -0.0638541728],
  [1, -0.0894841775, -1.291485548],
];
const FROM_CONES: readonly Triple[] = [
  [4.0767416621, -3.3077115913, 0.2309699292],
  [-1.2684380046, 2.6097574011, -0.3413193965],
  [-0.0041960863, -0.7034186147, 1.707614701],
];

const each = ([a, b, c]: Triple, change: (one: number) => number): Triple => [change(a), change(b), change(c)];

const times = (rows: readonly Triple[], [a, b, c]: Triple): Triple => {
  const [first = 0, second = 0, third = 0] = rows.map((row) => row[0] * a + row[1] * b + row[2] * c);
  return [first, second, third];
};

const linear = (part: number): number => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
const shown = (part: number): number => (part <= 0.0031308 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - 0.055);

const partOf = (hex: string, place: number): number =>
  linear(Number.parseInt(hex.slice(1 + place * 2, 3 + place * 2), 16) / 255);

const of = (hex: string): Triple =>
  times(TO_LAB, each(times(TO_CONES, [partOf(hex, 0), partOf(hex, 1), partOf(hex, 2)]), Math.cbrt));

const hexOf = (lab: Triple): string => {
  const parts = times(
    FROM_CONES,
    each(times(FROM_LAB, lab), (cone) => cone ** 3),
  );
  const two = (part: number): string =>
    Math.round(Math.min(Math.max(shown(Math.max(part, 0)), 0), 1) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${parts.map(two).join("")}`;
};

/** A colour moved in the space Ink mixes its own in, which CSS reads and a drawing outside a browser does not. */
const moved = (hex: string, move: (lab: Triple) => Triple): string => hexOf(move(of(hex)));

const mix = ({ color, into, share }: OklabMixing): string => {
  const other = of(into);
  return moved(color, ([l, a, b]) => [
    l * share + other[0] * (1 - share),
    a * share + other[1] * (1 - share),
    b * share + other[2] * (1 - share),
  ]);
};

export const Oklab = { mix, moved };
