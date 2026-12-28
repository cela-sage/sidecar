import type { ElementNode, Node } from "comark";
import z from "zod";
import { filled } from "../filled.ts";
import { Figures } from "../figure.ts";
import { PressNodes } from "./node.ts";

const Word = z.string().trim().min(1);

/** What a part is called in `$name`, where the user's words go. */
export const PressName = z.string().regex(/^[a-z][a-z0-9_]*$/);

export const ControlProps = {
  choice: z.strictObject({ name: PressName, label: Word.optional(), value: Word.optional() }),
  field: z.strictObject({ name: PressName, label: Word }),
  slider: z.strictObject({
    name: PressName,
    label: Word,
    min: z.coerce.number(),
    max: z.coerce.number(),
    step: z.coerce.number().positive().default(1),
    unit: Word.optional(),
    value: z.coerce.number().optional(),
  }),
  switch: z.strictObject({ name: PressName, label: Word, on: z.literal(true).optional() }),
};

interface Named {
  label?: string;
  name: string;
  value: string;
}

export type PressControl =
  | (Named & { kind: "choice"; options: string[] })
  | (Named & { kind: "field" })
  | (Named & { kind: "slider"; max: number; min: number; step: number; unit?: string })
  | (Named & { kind: "switch" });

type Kind = PressControl["kind"];

const LONGEST = 20_000;
const OFF = "off";
const ON = "on";

const Body = z.object({ text: z.string().default("") });

const textOf = ([, attrs]: ElementNode): string => Body.parse(attrs).text.trim();

const propsOf = <Shape extends z.ZodObject>(shape: Shape, [, attrs]: ElementNode): z.output<Shape> | undefined => {
  const { text: _text, ...props } = attrs;
  return shape.safeParse(props).data;
};

const choice = (node: ElementNode): PressControl | undefined => {
  const props = propsOf(ControlProps.choice, node);
  const options = Figures.itemsOf(textOf(node)) ?? [];
  const value = props?.value ?? options[0];
  if (!props || !value || options.length < 2 || !options.includes(value)) return undefined;
  return { kind: "choice", name: props.name, options, value, ...filled({ label: props.label }) };
};

const field = (node: ElementNode): PressControl | undefined => {
  const props = propsOf(ControlProps.field, node);
  return props && { kind: "field", ...props, value: textOf(node) };
};

const slider = (node: ElementNode): PressControl | undefined => {
  const props = propsOf(ControlProps.slider, node);
  if (!props || props.min >= props.max) return undefined;
  const { value = props.min, ...rest } = props;
  return value < props.min || value > props.max ? undefined : { kind: "slider", ...rest, value: String(value) };
};

const flip = (node: ElementNode): PressControl | undefined => {
  const props = propsOf(ControlProps.switch, node);
  return props && { kind: "switch", label: props.label, name: props.name, value: props.on ? ON : OFF };
};

const READS: Record<Kind, (node: ElementNode) => PressControl | undefined> = { choice, field, slider, switch: flip };

const isKind = (tag: string): tag is Kind => Object.hasOwn(READS, tag);

const controlOf = (node: ElementNode): PressControl | undefined => {
  const [tag] = node;
  return isKind(tag) ? READS[tag](node) : undefined;
};

const of = (nodes: Node[]): PressControl[] =>
  nodes.flatMap((node): PressControl[] => {
    if (!PressNodes.isElement(node) || node[0] === "blockquote") return [];
    const own = controlOf(node);
    return own ? [own] : of(PressNodes.childrenOf(node));
  });

const isHeld = (control: PressControl, value: string): boolean => {
  if (control.kind === "choice") return control.options.includes(value);
  if (control.kind === "switch") return value === ON || value === OFF;
  if (control.kind === "field") return value.length <= LONGEST;
  const number = Number(value);
  return !!value.trim() && number >= control.min && number <= control.max;
};

export const PressControls = { OFF, ON, controlOf, isHeld, of };
