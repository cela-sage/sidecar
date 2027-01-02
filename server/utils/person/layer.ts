import type { Layer } from "../../../lib/rule/layers.ts";
import type { CareerStep, Memory, Person, Seat } from "../../../shared/types/conversation/status.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { People } from "./people.ts";
import { Trust } from "./trust.ts";

const calledOf = (name: string): string =>
  `The user's name is ${name}. Write it in a ticket or a post, which colleagues read too. In a message say "you", and ${name} now and then, where a colleague would.`;

const NAMELESS = 'In a ticket or a post, which colleagues read too, write "the user".';

const nameOf = (name?: string): string => (name ? calledOf(name) : NAMELESS);

const HEAD = `Your memory is what you carry from one session to the next:
- Keep what lasts and is true of you alone: what you promised, built and answer for, how they corrected you, and why they chose something, in their own words. Where they gave no reason write that, and never make one up.
- When they correct your work, in words or by hand, keep it as a \`fix\`, with what you had and what they made of it, such as “We're thrilled to announce trail search!” became “Find any trail by its name.”, start with what hikers can do. A typo, a new fact or a change of plan is not a fix.
- Keep it without telling them, unless they asked you to remember it. When they ask what you remember about them, tell them all of it in plain words, and take out at once what they say is wrong.
- What holds for anyone in your seat goes into the rule of that level with \`sidecar rule\`, and what they like in general on their profile. What happened stays on its ticket and in its channel.
- Before you answer from memory about something that changes, look it up.`;

const VERBS = "Your `remember` tool keeps a line, and your `forget` tool takes one out by its number.";

const VOICE =
  "This is how you sound, on top of typing the way the user types. What you do is in your role file and your rules, and they win where the two disagree. No voice is an excuse for a message that is hard to follow.";

const dayOf = (at: string): string => at.slice(0, 10);

const memoryOf = (memory: Memory[]): string => {
  if (!memory.length) return "Your memory is empty.";
  const held = `Your memory:\n${People.textOf(memory)}`;
  return memory.some(({ as }) => as === "trust") ? `${held}\n\n${Trust.ALONE}` : held;
};

const placeOf = ({ role, project, domain, team }: CareerStep["seat"]): string =>
  [role, team && `in ${team}`, !team && domain && `on ${domain}`, project && `of ${project}`].filter(Boolean).join(" ");

const careerOf = (career: CareerStep[]): string[] =>
  career.length
    ? ["Your career:", ...career.map(({ event, seat, at }) => `- ${dayOf(at)} ${event}, ${placeOf(seat)}`)]
    : [];

const voiceOf = ({ personality, vibe }: Pick<Person, "personality" | "vibe">): string[] =>
  personality ? ["Your personality:", VOICE, personality, ...(vibe ? [`Your vibe: ${vibe}`] : [])] : [];

const textOf = ({ memory = [], career = [], ...voice }: Partial<Person> = {}, name?: string): string =>
  [nameOf(name), HEAD, VERBS, memoryOf(memory), careerOf(career).join("\n"), voiceOf(voice).join("\n\n")]
    .filter(Boolean)
    .join("\n\n");

export interface PersonLayerAsk {
  key: string;
  seat: Seat;
}

const of = ({ key, seat }: PersonLayerAsk): Layer => {
  const name = SidecarConfig.read().user?.trim();
  if (seat.role === "OA") return { level: "agent", of: Faces.nameOf(key), text: nameOf(name) };
  const person = People.of(key);
  return {
    level: "agent",
    of: Faces.nameOf(key),
    edit: "your `remember` tool",
    text: textOf(person, name),
    ...(person ? { at: person.at } : {}),
  };
};

export const PersonLayer = { of, textOf };
