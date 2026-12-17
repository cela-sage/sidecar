import type { Layer } from "../../../lib/rule/layers.ts";
import type { CareerStep, Memory, Person, Seat } from "../../../shared/types/conversation/status.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { People } from "./people.ts";

const HEAD = `How you use your memory:
- Each session starts fresh, and your files are your continuity.
- When the user asks you to remember something, write it now.
- Keep only what lasts. What happened belongs in the workstream, its channel and its history.
- When the user decides without saying why, write that the reason was not stated, and never supply one.
- Before answering from memory about something that changes, check its source, as Chief of Staff runs \`sidecar brief\` first.
- Memory holds only what is true of you alone: your commitments, what you built and answer for, and how the user corrected you. A lesson true for anyone in your seat goes into that level's rule with \`sidecar rule\`, and a standing preference of the user's goes to their profile.`;

const VERBS = `\`sidecar remember "<line>" --as fact|lesson|commitment --source "<where>"\` keeps a line, and \`sidecar forget <n> --reason "<why>"\` takes line n out.`;

const VOICE =
  "When your voice and your job disagree, the job wins: your role file and your rules say what you do, and your personality only how you sound.";

const dayOf = (at: string): string => at.slice(0, 10);

const memoryOf = (memory: Memory[]): string =>
  memory.length ? `Your memory:\n${People.textOf(memory)}` : "Your memory is empty.";

const placeOf = ({ role, project, domain, team }: CareerStep["seat"]): string =>
  [role ?? "no role", team && `in ${team}`, !team && domain && `on ${domain}`, project && `of ${project}`]
    .filter(Boolean)
    .join(" ");

const careerOf = (career: CareerStep[]): string[] =>
  career.length
    ? ["Your career:", ...career.map(({ event, seat, at }) => `- ${dayOf(at)} ${event}, ${placeOf(seat)}`)]
    : [];

const voiceOf = ({ personality, vibe }: Pick<Person, "personality" | "vibe">): string[] =>
  personality ? ["Your personality:", VOICE, personality, ...(vibe ? [`Your vibe: ${vibe}`] : [])] : [];

const textOf = (person: Person | undefined): string =>
  [
    HEAD,
    VERBS,
    memoryOf(person?.memory ?? []),
    careerOf(person?.career ?? []).join("\n"),
    person ? voiceOf(person).join("\n\n") : "",
  ]
    .filter(Boolean)
    .join("\n\n");

export interface PersonLayerAsk {
  key: string;
  seat?: Seat;
}

const of = ({ key, seat }: PersonLayerAsk): Layer | undefined => {
  if (!seat) return undefined;
  const person = People.of(key);
  return {
    level: "agent",
    of: Faces.nameOf(key),
    edit: "sidecar remember",
    text: textOf(person),
    ...(person ? { at: person.at } : {}),
  };
};

export const PersonLayer = { of };
