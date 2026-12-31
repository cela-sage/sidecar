import type { Answer } from "../types/question.ts";
import { filled } from "./filled.ts";
import { oneLine } from "./text.ts";

const LABEL = "The answer, a few words";
const DESCRIPTION =
  "What happens once they press it, ten words at most, such as: Never costs them, but no maps at the trailhead. Left out where the answer says it all, such as a yes or a no";

const INPUT = {
  type: "object",
  additionalProperties: false,
  properties: {
    label: { type: "string", description: LABEL },
    description: { type: "string", description: DESCRIPTION },
  },
  required: ["label"],
};

const itemOf = ({ description, label }: Answer): string =>
  [`- ${oneLine(label)}`, ...(description ? [`  ${oneLine(description)}`] : [])].join("\n");

const ofItem = (text: string): Answer => {
  const [label = "", ...rest] = text.split("\n");
  return { label: label.trim(), ...filled({ description: oneLine(rest.join(" ")) }) };
};

const lineOf = ({ description, label }: Answer): string => [label, description].filter(Boolean).join(": ");

export const Answers = { DESCRIPTION, INPUT, LABEL, itemOf, lineOf, ofItem };
