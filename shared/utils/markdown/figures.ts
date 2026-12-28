import type { ElementNode } from "comark";
import z from "zod";
import { Figures } from "../figure.ts";
import { Waiting } from "../wait.ts";
import { attached, type InkShape } from "./entry.ts";
import { PartsTold } from "./told.ts";

const Word = z.string().trim().min(1);

const ChartProps = z.strictObject({ as: z.enum(["bars", "line"]).optional(), main: Word.optional(), title: Word });
const StepsProps = z.strictObject({ now: Word.optional() });

const Chart = z.object({ ...ChartProps.shape, text: z.string() });
const Steps = z.object({ ...StepsProps.shape, text: z.string() });

const isChart = ([, attrs]: ElementNode): boolean => {
  const given = Chart.safeParse(attrs).data;
  return !!given && !!Figures.chart(given);
};

const isSteps = ([, attrs]: ElementNode): boolean => {
  const { now, text = "" } = Steps.safeParse(attrs).data ?? {};
  const steps = Figures.itemsOf(text) ?? [];
  return steps.length > 1 && (!now || steps.includes(now));
};

export const FIGURES = {
  chart: attached({
    ...PartsTold.PARTS.chart,
    fits: isChart,
    lines: "- Nov 3: 12",
    props: ChartProps,
  }),
  stat: attached({
    ...PartsTold.PARTS.stat,
    props: z.strictObject({ value: Word }),
  }),
  progress: attached({
    ...PartsTold.PARTS.progress,
    props: z.strictObject({ value: z.coerce.number().min(0).max(100) }),
  }),
  steps: attached({
    ...PartsTold.PARTS.steps,
    fits: isSteps,
    lines: "- step",
    props: StepsProps,
  }),
  status: attached({
    ...PartsTold.PARTS.status,
    bubble: "own",
    props: z.strictObject({ of: Word }),
  }),
  when: attached({
    ...PartsTold.PARTS.when,
    bubble: "own",
    fits: (node) => !!Waiting.partOf(node),
    lines: "- show: <words>",
    props: Waiting.Props,
  }),
} satisfies Record<string, InkShape>;
