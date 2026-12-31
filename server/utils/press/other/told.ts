import { sortBy } from "es-toolkit";
import z from "zod";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Drawing, type Answer } from "../../../../shared/types/question.ts";
import { Answers } from "../../../../shared/utils/answer.ts";

export interface OthersAsk {
  asker: string;
  before: string[];
  options: Answer[];
  question: string;
}

export interface OthersReply {
  ideas: Answer[];
  line: string;
}

const NAME = "Sprout";
const IDEAS = 2;

const Line = z.string().trim().min(1);

const replyOf = (idea: z.ZodType<Answer>): z.ZodType<OthersReply> =>
  z.object({ line: Line, ideas: z.array(idea).max(IDEAS) });

const WORDED = replyOf(z.object({ label: Line, description: Line }));
const DRAWN = replyOf(z.object({ label: Line, description: Line.optional(), svg: Drawing }));

const DRAWING =
  'and an `svg`, a small drawing that shows it at one glance: one <svg viewBox="0 0 120 80">. `ink-box` is a thing, `ink-area` what holds several, `ink-line` and `ink-arrow` join them, with `ink-dashed` for what may not happen, `ink-title` and `ink-note` are its words, `ink-main` goes on the one part that matters, and `ink-good` or `ink-bad` on a word that says yes or no. Write no colour, font or size, keep words to 14 letters a line, and let nothing touch the edge or run through a word. Its `description`, ten words at most, only says what the drawing can\'t';

const WORDS = "and a `description` of ten words at most, which says what happens with it";

const isDrawn = (options: Answer[]): boolean => options.every(({ svg }) => svg);

const shapeOf = ({ options }: OthersAsk): z.ZodType<OthersReply> => (isDrawn(options) ? DRAWN : WORDED);

const systemOf = ({ asker, options }: OthersAsk): string => {
  const user = SidecarConfig.user();
  return `You are ${NAME} in Sidecar, an app where one person runs software projects with a company of AI agents. ${asker} gave ${user} ideas to choose from, and ${user} asked for someone who took no part in them. You see what was said before and the ideas in no order, and not which one ${asker} would take.

Look for what those ideas have in common and miss, the way out that none of them takes. Bring one idea, or two, really different from all of theirs and from each other, the best first. Where one of theirs is simply right, bring none and say which. ${user} wants a real opinion and not agreement.

\`line\` is what ${user} reads from you, 12 words at most, the way a person texts. With ideas it says what the others miss, such as "All three only say no, and too late." With none it says which you would take, such as "Nothing to add. I'd take the red line."

Each idea has a \`label\`, its name in four words at most, ${isDrawn(options) ? DRAWING : WORDS}.

Answer from this page alone.`;
};

const written = (one: Answer): string => [`- ${Answers.lineOf(one)}`, one.svg].filter(Boolean).join("\n");

const promptOf = ({ asker, before, options, question }: OthersAsk): string =>
  [
    ...(before.length ? [`What was said before:\n${before.join("\n")}`] : []),
    `What ${asker} asks: ${question}`,
    `The ideas:\n${sortBy(options, ["label"]).map(written).join("\n")}`,
  ].join("\n\n");

const partsOf = ({ description, svg }: Answer): string[] => [description, svg].flatMap((one) => one ?? []);

/** What the asker hears once an idea it never wrote is pressed, since the label alone says nothing to it. */
const ideaOf = (one: Answer): string =>
  [`"${one.label}" is none of yours, ${NAME} brought it.`, ...partsOf(one)].join("\n");

const broughtOf = ({ about, ideas, line }: OthersReply & { about: string }): string =>
  [
    `${SidecarConfig.user()} asked ${NAME} about your question "${about}". It saw your ideas, not which one you would take, and wrote: "${line}"`,
    ...ideas.map((one) => [`- ${one.label}`, ...partsOf(one)].join("\n")),
    "Go by the message beside this note, which may be about it.",
  ].join("\n\n");

export const OthersTold = { broughtOf, ideaOf, promptOf, shapeOf, systemOf };
