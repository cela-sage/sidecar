import type { Answer } from "../types/question.ts";
import { filled } from "./filled.ts";
import { oneLine } from "./text.ts";

export interface AnswerItem {
  text: string;
  svg?: string;
}

const LABEL = "The answer, a few words";
const DESCRIPTION =
  "What happens once they press it, ten words at most, such as: Never costs them, but no maps at the trailhead. Left out where the answer says it all, such as a yes or a no";

const SVG =
  'A small drawing of it, where they choose by looking, such as ways a screen could look: one <svg viewBox="0 0 120 80"> with the classes any drawing here takes, and its words 14 letters a line at most. Every answer has one or none does. They press the drawing itself, so the label is the idea\'s name, and no picture of them all goes before';

const INPUT = {
  type: "object",
  additionalProperties: false,
  properties: {
    label: { type: "string", description: LABEL },
    description: { type: "string", description: DESCRIPTION },
    svg: { type: "string", description: SVG },
  },
  required: ["label"],
};

const itemOf = ({ description, label, svg }: Answer): string =>
  [
    `- ${oneLine(label)}`,
    ...(description ? [`  ${oneLine(description)}`] : []),
    ...(svg ? ["", "  ```svg", `  ${oneLine(svg)}`, "  ```"] : []),
  ].join("\n");

const ofItem = ({ svg, text }: AnswerItem): Answer => {
  const [label = "", ...rest] = text.split("\n");
  return { label: label.trim(), ...filled({ description: oneLine(rest.join(" ")), svg }) };
};

const lineOf = ({ description, label }: Answer): string => [label, description].filter(Boolean).join(": ");

export const Answers = { DESCRIPTION, INPUT, LABEL, SVG, itemOf, lineOf, ofItem };
