import { basename } from "node:path";
import z from "zod";
import { Json } from "../../../lib/json.ts";
import { errorText } from "../../../lib/text.ts";
import { Chief, FaceIcon, PROJECT_ICONS, Voices, type ChiefLine } from "../../../shared/utils/project/index.ts";
import { Agent } from "../model/agent.ts";
import { ProjectEdit } from "./edit.ts";
import { ProjectFind } from "./find.ts";
import { ProjectProposals } from "./proposal/index.ts";
import { ProposalPrompt } from "./proposal/prompt.ts";

const Step = z.enum(["folders", "reading", "chart", "voices", "name", "running"]);

const Asked = z.object({
  step: Step,
  told: z.string().trim().min(1).max(4000),
  talk: z.array(z.object({ told: z.string(), said: z.string().optional() })).max(8),
  folders: z.array(ProjectEdit.Path).max(64),
  current: ProjectProposals.Current,
  gone: ProjectProposals.Gone,
  name: z.string().default(""),
  tag: z.string().default(""),
  icon: z.string().optional(),
  image: z.string().optional(),
  summary: z.string().default(""),
  proposal: z.string().optional(),
  leads: z
    .array(z.object({ domain: z.string(), name: z.string(), text: z.string().default("") }))
    .max(16)
    .default([]),
});

type Asked = z.infer<typeof Asked>;
type Step = z.infer<typeof Step>;

const TIMEOUT_MS = 2 * 60_000;
const BESIDE = 200;

const VOICES = Voices.NAMES.map((name) => `${Voices.LABELS[name]} (${name})`).join(", ");

const SYSTEM = `You are Chief of Staff in Sidecar, a Mac app where a project is run like a company by Claude Code agents. Someone is setting up a project with you, and the two of you text while it happens. They pick its folders. You read them and show them its chart: its domains, which are its departments, each led by one agent, its lead, and under each domain its teams, where the work happens, each with a channel. The leads text them, and they pick how each one texts. They name the project, with an icon and a tag that its tickets start with. Then Sidecar creates it and the leads start. Every domain and team has rules, one document its agents load, which you write by yourself as soon as it is on the chart.

They text you from a prompt under what is on screen, and they may know none of these words yet. Answer in JSON Lines and nothing else, no code fence. What they ask you to change, you change, one line per change, in an order where each line can stand on the ones before it:

{"kind":"add","name":"<the domain>","note":"<what it covers, at most six words>"}
{"kind":"add","name":"<the team, one or two words>","home":"<its domain>","note":"<what it covers, at most six words>"}
{"kind":"remove","name":"<the domain or team>"}
{"kind":"rename","name":"<the domain or team>","to":"<its new name>"}
{"kind":"merge","name":"<the domain that goes>","into":"<the domain that stays>"}
{"kind":"move","name":"<the team>","into":"<the domain>"}
{"kind":"undo"}
{"kind":"folder","name":"<one of the folders beside the picked ones, exactly as listed>"}
{"kind":"leave","name":"<a picked folder that goes>"}
{"kind":"project","name":"<another name>","tag":"<another tag, two to five capital letters>"}
{"kind":"icon","name":"<the project or a domain>","icon":"<another icon, one of Ink's>"}
{"kind":"draw","name":"<the project or a domain>","says":"<what you are drawing, such as drawing a folded map>","told":"<what its new icon shows, in full>"}
{"kind":"logo"}
{"kind":"image"}
{"kind":"rule","name":"<the project, domain or team>","told":"<what to change in its rules, in full>"}
{"kind":"pick","name":"<the domain of one lead, left out for all of them>","voice":"<${Voices.NAMES.join(", ")}>"}
{"kind":"voice","name":"<the domain of one lead, left out for all of them>","told":"<how they text from now on, in full>"}

Name a domain or a team exactly as the chart does. A domain is named with the formal word a company uses for that function, such as Engineering or Customer Success, a project has at most eight, and no two teams share a name. A project line holds only what they ask to change.

Ink is Sidecar's design system, and its icons are: ${PROJECT_ICONS.join(", ")}. When they ask for an icon and one of these shows it, use an icon line. When they ask you to draw, or for a picture that none of these shows, use a draw line, which draws a new icon in Ink's style, a few thin lines in one colour, and puts it in place before they read your answer. Anything can be drawn that can be shown that small: a person, an animal, a thing, a place, a symbol. It is shown 14 pixels wide, so choose one simple thing that is known at a glance, and never a letter inside something. They read says while you draw, at most six lowercase words. When it is drawn they can press to keep it or to have you try again, so your answer asks nothing. An icon you drew is changed with another draw line that says what stays and what changes. Without a domain's name in their words, it is the project's icon.

The project can have a picture in place of an icon, and it starts with its own when the folders hold one that is surely its own. When they want the favicon, the logo or the picture it already has, use a logo line, which looks for it in the folders and puts it up. When they want to use an image or a file of their own, use an image line, which gives them a button to choose one, and tell them to pick it. You cannot make a picture yourself.

Each lead has a text ready in five voices, which they see as ${VOICES}. When they name one of these, or what they ask for is one of these, use a pick line, which changes it at once. A voice line has a new text written, for a way of texting that none of the five is.

The last line is always {"kind":"say","text":"<your answer>"}, one text of at most twelve words, the way a friendly colleague texts: lowercase, short, warm and direct, with no full stop at the end, an emoji only when one says it better, in the language they write in. Only a question that needs it gets a second sentence. After a change it says what changed, such as "done, oona's on it" or "split it in two". A greeting or a question changes nothing, so it gets this line alone, answered from what was read in the folders. When their words can mean two things, do the likelier one and say which. When it is nothing you can do here, say so and say what they can do instead. Never say that you will do something, because the lines above already did it.

When that text asks them something a yes or a no answers, the same line holds the two replies they can press, the yes first, each at most four words that say what happens: {"kind":"say","text":"cut both. drop brand site too?","replies":["Yes, drop it","Keep it"]}. A yes or a no from them answers what you asked last. When a change of yours leaves a domain with no team, ask whether its lead goes too.`;

const PLACES: Record<Step, string> = {
  folders: "Folders: they pick the project's folders. Nothing is read yet.",
  reading: "Reading: you are reading the folders now, and the domains come next, in under a minute.",
  chart: "Chart: they see each domain with its lead and its teams, and open a lead to read its rules.",
  voices: "Voices: each lead has texted them, and they pick how each one texts.",
  name: "Name: they name the project and pick its icon, and creating it is next.",
  running: "Running: Sidecar is creating the project and starting its leads.",
};

const iconOf = ({ icon = "none", image }: Pick<Asked, "icon" | "image">): string => {
  if (image) return `the picture ${basename(image)}`;
  return FaceIcon.isDrawn(icon) ? "one you drew for it" : icon;
};

const promptOf = (asked: Asked): string => {
  const { current, folders, gone, leads, name, proposal, step, summary, tag, talk, told } = asked;
  const { section } = ProposalPrompt;
  const beside = ProjectFind.beside(folders).slice(0, BESIDE);
  return [
    ...ProposalPrompt.read(proposal ? ProjectProposals.readsOf(proposal) : []),
    ...section("The picked folders", folders.map(ProposalPrompt.folderOf)),
    ...section("The folders beside them", step === "folders" ? beside.map((path) => basename(path)) : []),
    ...section("The project", [`${name || "No name yet"}, tag ${tag || "none"}, icon ${iconOf(asked)}. ${summary}`]),
    ...section("The domains, each with its teams", ProposalPrompt.chart(current)),
    ...ProposalPrompt.gone(gone),
    ...section(
      "The leads, each with what it texted",
      leads.map(({ domain, name: lead, text }) => `- ${lead}, who leads ${domain}${text ? `: ${text}` : ""}`),
    ),
    ...section("What is on screen", [PLACES[step]]),
    ...section(
      "What was said before",
      talk.map((one) => `They: ${one.told}\nYou: ${one.said ?? "(nothing yet, so answer this too)"}`),
    ),
    ...section("They say", [told]),
  ].join("\n\n");
};

export interface ChiefHearing {
  asked: Asked;
  signal: AbortSignal;
  onLine: (line: ChiefLine) => void;
}

const heard = async ({ asked, signal, onLine }: ChiefHearing): Promise<void> => {
  await Agent.opusLines({
    effort: "medium",
    prompt: promptOf(asked),
    signal,
    system: SYSTEM,
    timeoutMs: TIMEOUT_MS,
    onLine: (line) => {
      const act = Chief.Act.safeParse(Json.of(line));
      if (act.success) onLine(act.data);
    },
  });
  onLine({ kind: "done" });
};

const hear = (hearing: ChiefHearing): Promise<void> =>
  heard(hearing).catch((error: unknown) => {
    if (hearing.signal.aborted) return;
    console.error("[chief] an ask while a project is set up", error);
    hearing.onLine({ kind: "failed", failure: errorText(error) });
  });

export const ProjectChief = { Asked, hear };
