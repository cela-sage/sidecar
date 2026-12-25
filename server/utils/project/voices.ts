import z from "zod";
import { Json } from "../../../lib/json.ts";
import { errorText } from "../../../lib/text.ts";
import { Voices, type VoiceLine } from "../../../shared/utils/project/index.ts";
import { Agent } from "../model/agent.ts";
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
  /** What the user asked these leads to sound like, with what each one texts now and in which voice. */
  change: z.object({ told: z.string().trim().min(1).max(1200), now: z.record(z.string(), Now) }).optional(),
});

type Asked = z.infer<typeof Asked>;

const TIMEOUT_MS = 2 * 60_000;

const PLACE = `A project in Sidecar is run like a company by AI agents. Its domains are its departments, and each has one lead. The user is setting the project up and meets its leads, and each lead sends them one text about the project. You get what was read in the project's folders, the domains and the leads who text now.

A text is one line of at most 45 characters that a person would send on their phone: one real thing about this project that this lead would notice, taken from what was read, said as an opinion or as what they do about it. It names something true that is in there, never something you made up, and it holds no greeting, no name, no path and no code. What the user took off the chart is no part of the project, so no text names it or hints at it. It is written in the language the folders are written in, English when that is unclear. Answer in JSON Lines and nothing else, no code fence.`;

const NAMED = new Intl.ListFormat("en", { type: "disjunction" }).format(Object.values(Voices.LABELS));

const WRITE = `${PLACE}

Write one line per lead, in the order they are listed:

{"name":"<its domain, exactly as listed>","voice":"<the voice that suits this lead best>","takes":{"real":"…","hype":"…","straight":"…","nerdy":"…","cheeky":"…"}}

The five takes say the same thing in five voices. real is short, warm and direct, in lowercase, with an opinion. hype is an excited fan of the work, in lowercase with one word in capitals or one emoji. straight is plain and as short as it goes, with full stops and no emoji. nerdy loves the detail behind it, in lowercase, with a 🤓 when it fits. cheeky teases the work and never a person, in lowercase, with a dry joke. Give the leads different voices while there are voices left, and no two leads notice the same thing.`;

const CHANGE = `${PLACE}

The user has told these leads how to text. Write one line per lead, in the order they are listed:

{"name":"<its domain, exactly as listed>","label":"<what this voice is called>","text":"<what it texts now, the way the user asked for>"}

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

const written = async ({ asked, signal, onLine }: VoicesWriting): Promise<void> => {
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

const write = (writing: VoicesWriting): Promise<void> =>
  written(writing).catch((error: unknown) => {
    if (writing.signal.aborted) return;
    console.error("[voices] what the leads text while a project is set up", error);
    writing.onLine({ kind: "failed", failure: errorText(error) });
  });

export const VoiceWriter = { Asked, write };
