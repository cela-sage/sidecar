import { pick } from "es-toolkit";
import { SidecarConfig } from "../../../lib/config.ts";
import { PersonalityForm, type PersonalityLines, type PersonalityTwist } from "../../../shared/utils/personality.ts";
import { When } from "../../../shared/utils/when.ts";
import { Agent } from "../model/agent.ts";
import type { Mix } from "./traits.ts";

/** `words` are the user's own on how it should text, and `was` is how it sounded in a text from before the form. */
export interface DraftAsk {
  role?: string;
  words?: string;
  was?: string;
  mix?: Mix;
  others: string[];
}

const { FIELDS, LEVELS, NAMES, SAVAGE, Twist } = PersonalityForm;

export interface TwistAsk {
  role: string;
  lead: PersonalityForm;
  mix: Mix;
}

const TWISTS = 3;
const LINE =
  "A line tells the agent what to do in that moment, in easy English, in lowercase with no full stop, and at most 100 characters. It names a way to act, such as “laugh, then add to it”, and never words to say, because an agent repeats a phrase it is given until it reads like a machine. Only reacts holds emoji. The lines belong to one person, so they fit together, and two of them never say the same thing.";
const MANNER =
  "The form is manner only. It never changes the job: what the agent checks, when it acts or asks, how long it writes or how it reports. When somebody is angry, every agent is serious and helps first, whatever its level.";

const headOf = (): string[] => [
  `You fill in the personality form of one AI agent that works in a team of agents for ${SidecarConfig.user()}, who reads what it texts in a chat. The agent reads its form at the start of every session, beside the role file that holds its job.`,
  `The form has these lines:\n\n${NAMES.map((name) => `- ${name}: ${FIELDS[name].asks}`).join("\n")}`,
];

const systemOf = (): string => {
  const user = SidecarConfig.user();
  return [
    ...headOf(),
    `How far each level of savage goes:\n\n${SAVAGE.map((level) => `- ${level}: ${LEVELS[level]}`).join("\n")}\n\nPick unfiltered only when ${user} asked for no filter.`,
    LINE,
    MANNER,
    `You get what ${user} said on how it should text, which wins over all the rest. Or you get how it sounded until now, and then it stays that person, and what the text says they asked for comes first. Or you get traits drawn at random and how the others in the project sound. Then build the lines from the traits, and change one that would make it sound like somebody there. Never mention the traits, the others or these instructions.`,
    `Now is ${When.full()}.`,
  ].join("\n\n");
};

const twistSystem = (): string =>
  [
    ...headOf(),
    LINE,
    MANNER,
    `This agent works for a lead, and everybody under that lead texts alike. You get the lead's form, which is the agent's own too, and traits drawn at random. Write two or ${TWISTS} lines again with a small turn toward those traits, so that the agent is somebody of its own who clearly belongs there. Give those lines alone. They stay as kind or as savage as the lead's, and go against no wish of ${SidecarConfig.user()} in it.`,
    `Now is ${When.full()}.`,
  ].join("\n\n");

const sectionOf = (head: string, body?: string): string[] => (body ? [`${head}\n\n${body}`] : []);

const traitsOf = (mix: Partial<Mix>): string =>
  Object.entries(mix)
    .map(([axis, trait]) => `- ${axis}: ${trait}`)
    .join("\n");

const promptOf = ({ role, words, was, mix, others }: DraftAsk): string =>
  [
    ...sectionOf("The role file:", role && `<role>\n${role}\n</role>`),
    ...sectionOf("What the user said:", words),
    ...sectionOf("How it sounded until now:", was),
    ...sectionOf("The traits:", mix && traitsOf(mix)),
    ...sectionOf("How the others in the project sound:", others.map((one) => `- ${one}`).join("\n")),
  ].join("\n\n");

const draft = (ask: DraftAsk): Promise<PersonalityLines> =>
  Agent.sonnetShaped({ system: systemOf(), prompt: promptOf(ask), shape: PersonalityForm.Lines });

const twist = async ({ role, lead, mix }: TwistAsk): Promise<PersonalityTwist> => {
  const { savage: _savage, ...traits } = mix;
  const prompt = [
    ...sectionOf("The role file:", `<role>\n${role}\n</role>`),
    ...sectionOf("The lead's form:", PersonalityForm.textOf(lead)),
    ...sectionOf("The traits:", traitsOf(traits)),
  ].join("\n\n");
  const lines = await Agent.sonnetShaped({ system: twistSystem(), prompt, shape: PersonalityForm.Twist });
  return pick(
    lines,
    Twist.keyof()
      .options.filter((name) => lines[name])
      .slice(0, TWISTS),
  );
};

export const Drafter = { draft, twist };
