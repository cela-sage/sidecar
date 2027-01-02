import z from "zod";
import { Json } from "../../../lib/json.ts";
import { PersonalityForm } from "../../../shared/utils/personality.ts";
import { Voices, type VoiceLine, type VoiceName } from "../../../shared/utils/project/index.ts";
import { Agent } from "../model/agent.ts";
import { Voice } from "../personality/voice.ts";
import { DomainStandard } from "./proposal/domain-standard.ts";
import { ProjectProposals } from "./proposal/index.ts";
import { ProposalPrompt } from "./proposal/prompt.ts";

const Lead = z.object({ name: z.string().trim().min(1), lead: z.string(), note: z.string().default("") });

const Now = z.object({ label: z.string(), text: z.string() });

const Asked = z.object({
  leads: z.array(Lead).min(1).max(16),
  current: ProjectProposals.Current,
  gone: ProjectProposals.Gone,
  summary: z.string().default(""),
  proposal: z.string().optional(),
  change: z.object({ told: z.string().trim().min(1).max(1200), now: z.record(z.string(), Now) }).optional(),
});

type Asked = z.infer<typeof Asked>;

const TIMEOUT_MS = 2 * 60_000;

const PLACE = `A project in Sidecar is run by AI agents. ${DomainStandard.IS} The user is setting the project up and meets its leads, and each lead sends them one text about the project. You get what was read in the project's folders, the domains and the leads who text now.

A text is one line of at most 45 characters that a person would send on their phone: one real thing about this project that this lead would notice, taken from what was read, said as an opinion or as what they do about it. It names something true that is in there, never something you made up, and it holds no greeting, no name, no path and no code. What the user took off the chart is no part of the project, so no text names it or hints at it. It is written in the language the folders are written in, English when that is unclear. Answer in JSON Lines and nothing else, no code fence.`;

const NAMED = new Intl.ListFormat("en", { type: "disjunction" }).format(Object.values(Voices.LABELS));

const TAKES = Voices.NAMES.map((name) => `"${name}":"…"`).join(",");

const personOf = (name: VoiceName): string => {
  const { savage, sounds, taste } = Voice.VOICES[name];
  return `- ${name} sounds ${sounds}, and ${taste}. Told to them: "${PersonalityForm.LEVELS[savage]}"`;
};

const PEOPLE = Voices.NAMES.map(personOf).join("\n");

const WRITE = `${PLACE}

Write one line per lead, in the order they are listed:

{"name":"<what it leads, exactly as listed>","voice":"<the voice that suits this lead best>","takes":{${TAKES}}}

The takes say the same thing, each as the person it is named after would text it, in lowercase:

${PEOPLE}

straight ends on a full stop and has no emoji, and the others have one at most. Somebody who reads the takes without their names can tell who wrote which. The voice that suits a lead is never unfiltered, which only the user picks. Give the leads different voices while there are voices left, and no two leads notice the same thing.`;

const CHANGE = `${PLACE}

The user has told these leads how to text. Write one line per lead, in the order they are listed:

{"name":"<what it leads, exactly as listed>","label":"<what this voice is called>","text":"<what it texts now, the way the user asked for>"}

Keep what the lead's text says and change how it sounds. When the user gives words of their own to use, use them.

The label is what the user reads under the lead's face in place of a voice's name. It is the personality in one word of at most 12 letters with a capital first, such as Flirty, Grumpy, Poetic or Pirate, the same word on every line. It says what the user asked for the way they would say it, in the language they wrote in, and it is never ${NAMED}, because those are the voices every lead already has. When they only bend a voice they described before, it keeps its label.`;

const Takes = Voices.Line.options[0].omit({ kind: true });
const Own = Voices.Line.options[1].omit({ kind: true });

const promptOf = ({ change, current, gone, leads, proposal, summary }: Asked): string => {
  const { chart, gone: cut, read, section } = ProposalPrompt;
  return [
    ...read(proposal ? ProjectProposals.readsOf(proposal) : []),
    ...section("The project", summary ? [summary] : []),
    ...section("Its domains and teams", chart(current)),
    ...cut(gone),
    ...section(
      "The leads who text",
      leads.map(({ lead, name, note }) => `- ${lead}, who leads ${name}${note ? `: ${note}` : ""}`),
    ),
    ...(change
      ? section(
          "What each one texts now",
          Object.entries(change.now).map(([name, { label, text }]) => `- ${name}, whose voice is ${label}: ${text}`),
        )
      : []),
    ...section("The user says how they text", change ? [change.told] : []),
  ].join("\n\n");
};

export interface VoicesWriting {
  asked: Asked;
  signal: AbortSignal;
  onLine: (line: VoiceLine) => void;
}

const write = async ({ asked, signal, onLine }: VoicesWriting): Promise<void> => {
  let label: string | undefined;
  await Agent.opusLines({
    effort: "medium",
    prompt: promptOf(asked),
    signal,
    system: asked.change ? CHANGE : WRITE,
    timeoutMs: TIMEOUT_MS,
    onLine: (line) => {
      const json = Json.of(line);
      const takes = Takes.safeParse(json);
      if (takes.success) return onLine({ kind: "texts", ...takes.data });
      const own = Own.safeParse(json);
      if (!own.success) return;
      label ??= own.data.label;
      onLine({ kind: "own", ...own.data, label });
    },
  });
  onLine({ kind: "done" });
};

export const VoiceWriter = { Asked, write };
