import type { LookColor } from "../../types/look.ts";

const COLORS = [
  "pink",
  "orchid",
  "violet",
  "iris",
  "cobalt",
  "sky",
  "teal",
  "mint",
  "lime",
  "lemon",
  "amber",
  "clay",
] as const satisfies readonly LookColor[];

// As far from the ones before it as twelve allow, since the first few are all most projects use.
const GIVEN: readonly LookColor[] = [
  "amber",
  "sky",
  "pink",
  "lime",
  "violet",
  "teal",
  "lemon",
  "cobalt",
  "orchid",
  "mint",
  "clay",
  "iris",
];

export interface FreeColor {
  taken: readonly LookColor[];
  wanted?: LookColor;
}

const free = ({ taken, wanted }: FreeColor): LookColor => {
  const order = wanted ? [wanted, ...GIVEN] : GIVEN;
  const countOf = (color: LookColor): number => taken.filter((one) => one === color).length;
  const [first] = order.toSorted((one, other) => countOf(one) - countOf(other));
  return first ?? "amber";
};

export const Palette = { COLORS, free };
