import z from "zod";
import { Json } from "../../../lib/json.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import { FaceIcon, type IconLine } from "../../../shared/utils/project/index.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Agent } from "../model/agent.ts";
import { IconStrokes, type IconStroke } from "./strokes.ts";

const Asked = z.object({
  told: z.string().trim().min(1).max(1000),
  /** What the icon stands for, such as the project's name. */
  name: z.string().default(""),
  now: FaceIcon.Shape.optional(),
  /** They saw the one now and want another. */
  isAgain: z.boolean().optional(),
});

type Asked = z.infer<typeof Asked>;

const TIMEOUT_MS = 2 * 60_000;

const SYSTEM = `You draw icons for Ink, a design system whose icons are each a few thin lines in one colour on a 16 by 16 grid, where x goes right and y goes down. You are told what to draw. Answer in JSON Lines and nothing else, no code fence, one stroke per line, the largest first:

{"circle":[x,y],"r":r}
{"box":[left,top],"to":[right,bottom],"round":2}
{"line":[[x,y],[x,y],…]}
{"line":[[x,y],{"by":[x,y],"to":[x,y]},…],"closed":true}
{"dot":[x,y]}

A line goes straight from point to point. In place of a point, {"by":…,"to":…} goes there along the arc of a circle that passes through by, so a mouth, a petal, a wave or a cheek is one of those. With "closed" it returns to its first point and its straight corners are rounded for you.

How an Ink icon is drawn:
- It is one thing, big and simple, known at a glance when it is 14 pixels wide. When what is asked holds several things, draw the one that says most and leave the rest out.
- It fills the area from 2.5 to 13.5 both ways, and its longer side is 10 or 11.
- Points sit on whole or half numbers.
- It has at most five strokes, and dots do not count. Two or three are better than five. Join what can be one line.
- Two lines either meet or stay at least 2 apart, because the icon is shown 16 pixels wide and a narrower gap closes up.
- Nothing is filled. A thing is shown by its outline and the one or two details that tell it from anything else, seen from the side that shows them best: a cat is its ears, a person is a head over shoulders, and hair, a hat or glasses say which person.
- It is what people already know from signs and phones, balanced left and right when the thing is.
- No letters and no numbers, not even inside a thing, unless a letter is all that is asked.

A cup of coffee:
{"line":[[3.5,6.5],[11.5,6.5],[11.5,10.5],{"by":[10.5,12.5],"to":[8.5,13.5]},[6.5,13.5],{"by":[4.5,12.5],"to":[3.5,10.5]}],"closed":true}
{"line":[[11.5,7.5],[12,7.5],{"by":[13.5,9],"to":[12,10.5]},[11.5,10.5]]}
{"line":[[6,2.5],[6,4.5]]}
{"line":[[9,2.5],[9,4.5]]}

A person:
{"circle":[8,5],"r":2.5}
{"line":[[3.5,13.5],[3.5,12.5],{"by":[4.2,10.7],"to":[6,10]},[10,10],{"by":[11.8,10.7],"to":[12.5,12.5]},[12.5,13.5]]}

A leaf:
{"line":[[3.5,12.5],{"by":[5,5.5],"to":[12.5,3.5]},{"by":[10.5,10.5],"to":[3.5,12.5]}],"closed":true}
{"line":[[2.5,13.5],[8.5,7.5]]}

A house:
{"line":[[2.5,7.5],[8,2.5],[13.5,7.5]]}
{"line":[[4,6.5],[4,13.5],[12,13.5],[12,6.5]]}
{"line":[[8,13.5],[8,10]]}

A cat:
{"line":[[3.5,2.5],[6.5,5],[9.5,5],[12.5,2.5],[12.5,9],{"by":[8,13.5],"to":[3.5,9]}],"closed":true}
{"line":[[6,8.5],[6,9]]}
{"line":[[10,8.5],[10,9]]}`;

interface IconAsking {
  asked: Asked;
  onLine?: (line: IconLine) => void;
  signal?: AbortSignal;
}

interface Attempt {
  faults: string[];
  lines: string[];
  strokes: IconStroke[];
}

const nowOf = ({ isAgain, now }: Asked): string[] => {
  if (!now || !FaceIcon.isDrawn(now)) return [];
  const shown = `This is the icon now, as an SVG path on the same grid: ${now}`;
  if (isAgain) return [`${shown}\nThey did not like it, so show the same thing in another way, bigger and simpler.`];
  return [`${shown}\nWhen they ask for a change to it, keep the rest.`];
};

const promptOf = (asked: Asked, last?: Attempt): string => {
  const { name, told } = asked;
  return [
    `Draw: ${told}`,
    ...(name ? [`It is the icon of ${name}, but draw what is asked and not the name.`] : []),
    ...nowOf(asked),
    ...(last ? [`You drew this:\n${last.lines.join("\n")}\n${last.faults.join(" ")} Draw it again, whole.`] : []),
  ].join("\n\n");
};

const attempt = async ({ asked, last, onLine, signal }: IconAsking & { last?: Attempt }): Promise<Attempt> => {
  const lines: string[] = [];
  const strokes: IconStroke[] = [];
  await Agent.opusLines({
    effort: "medium",
    prompt: promptOf(asked, last),
    system: SYSTEM,
    timeoutMs: TIMEOUT_MS,
    ...filled({ signal }),
    onLine: (line) => {
      const stroke = IconStrokes.Stroke.safeParse(Json.of(line));
      if (!stroke.success) return;
      lines.push(line);
      strokes.push(stroke.data);
      onLine?.({ icon: IconStrokes.sketch(strokes), kind: "drawing" });
    },
  });
  return { faults: IconStrokes.faultsOf(strokes), lines, strokes };
};

const drawn = async (asking: IconAsking): Promise<string> => {
  const first = await attempt(asking);
  const { strokes } = first.faults.length ? await attempt({ ...asking, last: first }) : first;
  const icon = strokes.length ? IconStrokes.path(strokes) : "";
  if (!FaceIcon.isDrawn(icon)) throw new Error("say it another way");
  return icon;
};

/** Has Claude draw what is told by Ink's rules, once more when the first drawing breaks one, and gives the icon as its path. */
const draw = (asked: Asked): Promise<string> =>
  drawn({ asked }).catch((error: unknown) => {
    throw new Refusal(`the icon was not drawn: ${errorText(error)}`);
  });

/** Draws it where someone is watching, who sees each line as it comes. */
const show = async ({ asked, onLine, signal }: Required<IconAsking>): Promise<void> => {
  const land = async (): Promise<void> => onLine({ icon: await drawn({ asked, onLine, signal }), kind: "drawn" });
  await land().catch((error: unknown) => {
    if (signal.aborted) return;
    console.error("[icon] a drawing", error);
    onLine({ failure: `the icon was not drawn: ${errorText(error)}`, kind: "failed" });
  });
};

export const IconDrawing = { Asked, draw, show };
