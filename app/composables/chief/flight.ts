import { type CubicBezierPoints, usePreferredReducedMotion, useTransition } from "@vueuse/core";
import { mapValues, omit } from "es-toolkit";

export interface FlightStep {
  /** Milliseconds after the press. */
  at: number;
  ease: CubicBezierPoints;
  ms: number;
}

const SWIFT: CubicBezierPoints = [0.3, 0, 0.1, 1];
const LAND: CubicBezierPoints = [0, 0, 0.2, 1];
const GENTLE: CubicBezierPoints = [0.45, 0, 0.15, 1];

// One move out of the pill: it leaves its place, widens into the prompt and grows up into the chat, while the project steps back. What it texts unasked it grows into where it stands, `told` and then the words.
const OUT = {
  across: { at: 0, ease: SWIFT, ms: 280 },
  back: { at: 0, ease: SWIFT, ms: 320 },
  down: { at: 0, ease: SWIFT, ms: 280 },
  hint: { at: 0, ease: LAND, ms: 60 },
  keys: { at: 200, ease: LAND, ms: 120 },
  last: { at: 240, ease: LAND, ms: 220 },
  line: { at: 0, ease: SWIFT, ms: 240 },
  say: { at: 170, ease: LAND, ms: 180 },
  second: { at: 210, ease: LAND, ms: 220 },
  tall: { at: 170, ease: LAND, ms: 260 },
  told: { at: 0, ease: SWIFT, ms: 320 },
  wide: { at: 60, ease: SWIFT, ms: 260 },
  words: { at: 30, ease: LAND, ms: 90 },
} satisfies Record<string, FlightStep>;

export type FlightPart = keyof typeof OUT;

const HOME: Record<FlightPart, FlightStep> = {
  across: { at: 100, ease: GENTLE, ms: 460 },
  back: { at: 60, ease: GENTLE, ms: 500 },
  down: { at: 100, ease: GENTLE, ms: 460 },
  hint: { at: 290, ease: LAND, ms: 160 },
  keys: { at: 0, ease: LAND, ms: 100 },
  last: { at: 0, ease: LAND, ms: 140 },
  line: { at: 200, ease: GENTLE, ms: 300 },
  say: { at: 0, ease: LAND, ms: 120 },
  second: { at: 0, ease: LAND, ms: 140 },
  tall: { at: 0, ease: GENTLE, ms: 300 },
  told: { at: 0, ease: GENTLE, ms: 260 },
  wide: { at: 50, ease: GENTLE, ms: 330 },
  words: { at: 0, ease: LAND, ms: 140 },
};

export interface ChiefFlightOptions {
  /** It is called over the project. */
  isOut: () => boolean;
  /** It stands in its place and tells what it texts. */
  isTexting: () => boolean;
}

export interface ChiefFlight {
  /** It stands in its place beside Settings. */
  isHome: ComputedRef<boolean>;
  /** Every part is where it goes. */
  isLanded: ComputedRef<boolean>;
  /** How far each part is from its place in the pill, at 0, to its place over the project, at 1. */
  parts: ComputedRef<Record<FlightPart, number>>;
}

/** The way of Chief of Staff's pill over the project and back. Each part moves from wherever it is, so a press halfway turns it around. */
export const useChiefFlight = ({ isOut, isTexting }: ChiefFlightOptions): ChiefFlight => {
  const goals: Partial<Record<FlightPart, () => boolean>> = {
    hint: () => isOut() || isTexting(),
    say: isTexting,
    told: isTexting,
  };
  const motion = usePreferredReducedMotion();
  const isReduced = computed(() => motion.value === "reduce");
  const steps = mapValues(OUT, (_, part) => {
    const isGoing = goals[part] ?? isOut;
    const step = computed(() => (isGoing() ? OUT[part] : HOME[part]));
    return useTransition(() => Number(isGoing()), {
      delay: computed(() => step.value.at),
      disabled: isReduced,
      duration: computed(() => step.value.ms),
      easing: computed(() => step.value.ease),
    });
  });
  const parts = computed(() => mapValues(steps, ({ value }) => value));
  const isLanded = computed(() =>
    Object.values(omit(parts.value, ["hint", "say", "told"])).every((part) => part === Number(isOut())),
  );
  return { isHome: computed(() => isLanded.value && !isOut()), isLanded, parts };
};
