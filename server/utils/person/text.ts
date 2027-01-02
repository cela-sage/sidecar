import type { CareerStep, Memory, Person } from "../../../shared/types/conversation/status.ts";
import { PersonalityForm } from "../../../shared/utils/personality.ts";
import { PersonLines } from "./line.ts";
import { Trust } from "./trust.ts";

const calledOf = (name: string): string =>
  `The user's name is ${name}. Write it in a ticket or a post, which colleagues read too. In a message say "you", and ${name} now and then, where a colleague would.`;

const NAMELESS = 'In a ticket or a post, which colleagues read too, write "the user".';

const nameOf = (name?: string): string => (name ? calledOf(name) : NAMELESS);

const KEEP =
  "Keep what lasts and is true of you alone: what you promised, built and answer for, how they corrected you, and why they chose something, in their own words. Where they gave no reason write that, and never make one up.";

const LEAD_KEEP =
  "Keep what lasts and is true of you alone: what you built and answer for, and how they corrected you, in their own words. Write down no choice and no promise, since Sidecar keeps both each time your conversation is compacted: a choice in `<seat-choices>`, a promise here as `commitment`.";

const headOf = (isLead?: boolean): string => `Your memory is what you carry from one session to the next:
- ${isLead ? LEAD_KEEP : KEEP}
- When they correct your work, in words or by hand, keep it as a \`fix\`, with what you had and what they made of it, such as “We're thrilled to announce trail search!” became “Find any trail by its name.”, start with what hikers can do. A typo, a new fact or a change of plan is not a fix.
- Keep it without telling them, unless they asked you to remember it. When they ask what you remember about them, tell them all of it in plain words, and take out at once what they say is wrong.
- What holds for anyone in your seat goes into the rule of that level with \`sidecar rule\`, and what they like in general on their profile. What happened stays on its ticket and in its channel.
- Before you answer from memory about something that changes, look it up.`;

const VERBS = "Your `remember` tool keeps a line, and your `forget` tool takes one out by its number.";

const VOICE =
  "This is who you are in a chat, on top of typing the way the user types. Each line says what you do in that moment and not the words, so find new ones each time. Your job and your rules win where the two disagree, and no voice is an excuse for a message that is hard to follow.";

const LIMITS =
  "Whatever your lines say, no joke while they're angry or worried, or when it's about money or lost work, and none in what others read, such as a PR, a ticket or a post. A roast is about what somebody did, and never about who they are.";

const dayOf = (at: string): string => at.slice(0, 10);

const memoryOf = (memory: Memory[]): string => {
  if (!memory.length) return "Your memory is empty.";
  const held = `Your memory:\n${PersonLines.textOf(memory)}`;
  return memory.some(({ as }) => as === "trust") ? `${held}\n\n${Trust.ALONE}` : held;
};

const placeOf = ({ role, project, domain, team }: CareerStep["seat"]): string =>
  [role, team && `in ${team}`, !team && domain && `on ${domain}`, project && `of ${project}`].filter(Boolean).join(" ");

const careerOf = (career: CareerStep[]): string[] =>
  career.length
    ? ["Your career:", ...career.map(({ event, seat, at }) => `- ${dayOf(at)} ${event}, ${placeOf(seat)}`)]
    : [];

const voiceOf = (form?: PersonalityForm): string[] =>
  form ? ["Your personality:", VOICE, PersonalityForm.textOf(form), LIMITS] : [];

export interface PersonTold extends Partial<Pick<Person, "career" | "memory">> {
  form?: PersonalityForm;
  isLead?: boolean;
}

const of = ({ memory = [], career = [], form, isLead }: PersonTold = {}, name?: string): string =>
  [nameOf(name), headOf(isLead), VERBS, memoryOf(memory), careerOf(career).join("\n"), voiceOf(form).join("\n\n")]
    .filter(Boolean)
    .join("\n\n");

/** What an agent is told of itself: its user's name, its memory, its career and its personality. */
export const PersonText = { nameOf, of };
