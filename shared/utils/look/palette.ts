import z from "zod";
import type { LeadColor, LookColor } from "../../types/look.ts";
import type { ProjectLead } from "../../types/workstream/state.ts";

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

const Logo = z.templateLiteral(["#", z.string().regex(/[0-9a-fA-F]{6}/)]);

const Lead = z.union([z.enum(COLORS), Logo]);

const Given = z.union([z.literal("auto"), Lead]);

const wornBy = ({ color, picked }: Partial<ProjectLead>): LeadColor | undefined => picked ?? color;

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

export const Palette = { COLORS, Given, Lead, Logo, free, wornBy };
