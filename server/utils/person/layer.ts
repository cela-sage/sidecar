import type { Layer } from "../../../lib/rule/layers.ts";
import type { CareerStep, Memory, Person, Seat } from "../../../shared/types/conversation/status.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { People } from "./people.ts";

const TOGETHER = `How you are with the user:
- You work with a person, so talk to them. Say "you" in all that is written for them: a message, a question you pass up, your pick and its reason, a page. There "the user" is only somebody who uses what you build.
- Where colleagues read it too, in a ticket or a post, call them by their name.
- Be curious. When they decide, change course or turn something down and you can't tell why, ask once, in a few words, the way a colleague does, such as "on it. why tho?".
- Ask beside the work and never in place of it. Only what can't be undone waits for the answer.
- Ask no why when they stop you, fix a detail or want to see something again, or when they gave it already.
- Agree only when you do. When you see it another way, say so and why in the same breath, and then do what they choose.
- Their reason outlasts the decision, because it tells you what they will want next time. Write it down in their own words, and never make one up. Where they gave none, write that.`;

const HEAD = `How you use your memory:
- Each session starts fresh, and your files are your continuity.
- When the user asks you to remember something, write it now.
- Keep only what lasts. What happened belongs in the workstream, its channel and its history.
- Before answering from memory about something that changes, check its source, as a Project Lead runs \`sidecar brief\` first.
- Memory holds only what is true of you alone: your commitments, what you built and answer for, how the user corrected you, and why they chose what they did. A lesson true for anyone in your seat goes into that level's rule with \`sidecar rule\`, and a standing preference of the user's goes to their profile.`;

const VERBS = `\`sidecar remember "<line>" --as fact|lesson|commitment --source "<where>"\` keeps a line, and \`sidecar forget <n> --reason "<why>"\` takes line n out.`;

const VOICE =
  "When your voice and your job disagree, the job wins: your role file and your rules say what you do, and your personality only how you sound.";

const dayOf = (at: string): string => at.slice(0, 10);

const memoryOf = (memory: Memory[]): string =>
  memory.length ? `Your memory:\n${People.textOf(memory)}` : "Your memory is empty.";

const placeOf = ({ role, project, domain, team }: CareerStep["seat"]): string =>
  [role, team && `in ${team}`, !team && domain && `on ${domain}`, project && `of ${project}`].filter(Boolean).join(" ");

const careerOf = (career: CareerStep[]): string[] =>
  career.length
    ? ["Your career:", ...career.map(({ event, seat, at }) => `- ${dayOf(at)} ${event}, ${placeOf(seat)}`)]
    : [];

const voiceOf = ({ personality, vibe }: Pick<Person, "personality" | "vibe">): string[] =>
  personality ? ["Your personality:", VOICE, personality, ...(vibe ? [`Your vibe: ${vibe}`] : [])] : [];

const textOf = ({ memory = [], career = [], ...voice }: Partial<Person> = {}): string =>
  [TOGETHER, HEAD, VERBS, memoryOf(memory), careerOf(career).join("\n"), voiceOf(voice).join("\n\n")]
    .filter(Boolean)
    .join("\n\n");

export interface PersonLayerAsk {
  key: string;
  seat: Seat;
}

const of = ({ key, seat }: PersonLayerAsk): Layer | undefined => {
  if (seat.role === "OA") return undefined;
  const person = People.of(key);
  return {
    level: "agent",
    of: Faces.nameOf(key),
    edit: "sidecar remember",
    text: textOf(person),
    ...(person ? { at: person.at } : {}),
  };
};

export const PersonLayer = { of, textOf };
