import z from "zod";

const Target = z.object({
  at: z.string().min(1),
  text: z.string().optional(),
  nth: z.number().int().min(0).optional(),
});

export const Step = z.discriminatedUnion("do", [
  Target.extend({ do: z.literal("click"), button: z.enum(["left", "right"]).optional() }),
  Target.extend({ do: z.literal("hover") }),
  Target.extend({ do: z.literal("focus") }),
  // With no target it scrolls the scroller under the middle of the window, the one a person would wheel, and a target scrolls sideways on the x axis.
  Target.extend({
    at: z.string().min(1).optional(),
    axis: z.enum(["x", "y"]).optional(),
    do: z.literal("scroll"),
    to: z.union([z.literal("end"), z.number()]),
  }),
  // A choose presses its target and hands the file chooser it opens the files from disk, with no system dialog.
  Target.extend({ do: z.literal("choose"), files: z.array(z.string().min(1)).min(1) }),
  // A paste hands its target the files from disk, as a person pasting copied pictures would.
  Target.extend({ do: z.literal("paste"), files: z.array(z.string().min(1)).min(1) }),
  z.object({ do: z.literal("press"), key: z.string().min(1) }),
  z.object({ do: z.literal("type"), text: z.string() }),
  z.object({ do: z.literal("wait"), ms: z.number().int().positive() }),
]);
export type Step = z.infer<typeof Step>;
export type StepTarget = z.infer<typeof Target>;
export type StepOf = { [K in Step["do"]]: Extract<Step, { do: K }> };

export interface KeyStroke {
  key: string;
  code: string;
  keyCode: number;
  modifiers: number;
  text?: string;
}

const MODIFIER: Record<string, number> = { Alt: 1, Control: 2, Meta: 4, Mod: 4, Shift: 8 };
const SHIFT = 8;

const NAMED: Record<string, Omit<KeyStroke, "modifiers">> = {
  ArrowDown: { key: "ArrowDown", code: "ArrowDown", keyCode: 40 },
  ArrowLeft: { key: "ArrowLeft", code: "ArrowLeft", keyCode: 37 },
  ArrowRight: { key: "ArrowRight", code: "ArrowRight", keyCode: 39 },
  ArrowUp: { key: "ArrowUp", code: "ArrowUp", keyCode: 38 },
  Backspace: { key: "Backspace", code: "Backspace", keyCode: 8 },
  BracketLeft: { key: "[", code: "BracketLeft", keyCode: 219, text: "[" },
  BracketRight: { key: "]", code: "BracketRight", keyCode: 221, text: "]" },
  End: { key: "End", code: "End", keyCode: 35 },
  Enter: { key: "Enter", code: "Enter", keyCode: 13, text: "\r" },
  Escape: { key: "Escape", code: "Escape", keyCode: 27 },
  F12: { key: "F12", code: "F12", keyCode: 123 },
  F2: { key: "F2", code: "F2", keyCode: 113 },
  Home: { key: "Home", code: "Home", keyCode: 36 },
  Shift: { key: "Shift", code: "ShiftLeft", keyCode: 16 },
  Slash: { key: "/", code: "Slash", keyCode: 191, text: "/" },
  Space: { key: " ", code: "Space", keyCode: 32, text: " " },
  Tab: { key: "Tab", code: "Tab", keyCode: 9 },
};

const charOf = (name: string, isShifted: boolean): Omit<KeyStroke, "modifiers"> | undefined => {
  if (/^[a-z]$/i.test(name)) {
    const upper = name.toUpperCase();
    const key = isShifted ? upper : upper.toLowerCase();
    return { key, code: `Key${upper}`, keyCode: upper.charCodeAt(0), text: key };
  }
  if (/^\d$/.test(name)) return { key: name, code: `Digit${name}`, keyCode: 48 + Number(name), text: name };
  return undefined;
};

export const keyStrokeOf = (chord: string): KeyStroke => {
  const parts = chord.split("+");
  const name = parts.pop() ?? "";
  let modifiers = 0;
  for (const part of parts) {
    const bit = MODIFIER[part];
    if (!bit) throw new Error(`${part} in ${chord} is not a modifier: Alt, Control, Meta, Mod or Shift`);
    modifiers |= bit;
  }
  const found = NAMED[name] ?? charOf(name, (modifiers & SHIFT) > 0);
  if (!found) throw new Error(`${name} in ${chord} is not a key this tool knows`);
  const isChord = (modifiers & ~SHIFT) > 0;
  return { ...found, modifiers, text: isChord ? undefined : found.text };
};

const targetName = ({ at, text, nth }: StepTarget): string =>
  [at, text && `"${text}"`, nth && `#${nth}`].filter(Boolean).join(" ");

const DESCRIBE: { [K in keyof StepOf]: (one: StepOf[K]) => string } = {
  choose: (one) => `choose ${one.files.map((path) => path.split("/").at(-1)).join(", ")} through ${targetName(one)}`,
  click: (one) => `${one.button === "right" ? "right click" : "click"} ${targetName(one)}`,
  focus: (one) => `focus ${targetName(one)}`,
  hover: (one) => `hover ${targetName(one)}`,
  paste: (one) => `paste ${one.files.map((path) => path.split("/").at(-1)).join(", ")} into ${targetName(one)}`,
  press: (one) => `press ${one.key}`,
  scroll: (one) =>
    `scroll ${one.at ? targetName({ ...one, at: one.at }) : "the scroller under the middle"}${one.axis === "x" ? " sideways" : ""} to ${one.to}`,
  type: (one) => `type "${one.text}"`,
  wait: (one) => `wait ${one.ms} ms`,
};

const describeOf = <K extends keyof StepOf>(kind: K, step: StepOf[K]): string => DESCRIBE[kind](step);

export const describeStep = (step: Step): string => describeOf(step.do, step);
