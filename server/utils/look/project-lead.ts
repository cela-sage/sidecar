import { randomInt } from "node:crypto";
import { dirname } from "node:path";
import { isEqual, limitAsync } from "es-toolkit";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { GivenColor, LeadColor } from "../../../shared/types/look.ts";
import type { Project, ProjectLead } from "../../../shared/types/workstream/state.ts";
import { GivenNames } from "../../../shared/utils/conversation/given-name.ts";
import { Palette } from "../../../shared/utils/look/palette.ts";
import * as Events from "../../db/events.ts";
import { Agent } from "../model/agent.ts";
import { ProjectMedia } from "../project/bench/media.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Projects } from "../project/index.ts";

const AT_ONCE = 2;
const TIMEOUT_MS = 4 * 60_000;

const SYSTEM = `You find the main color of a project's official logo. The agent that leads the project wears it on its whole body, so people know the project by it. You get the project's name, its folders, and the files in them that may hold its logo. Read the likeliest ones before you answer, and take the color of an SVG from its fills, which are exact.

- The logo is the project's own, or the one of the company or product it belongs to. Where you know that brand's official color, answer with it exactly as the brand gives it.
- Of several colors, answer with the one people know the brand by, which is most often the first or the largest, such as the blue of Google.
- A logo in black, white or grey has no color of its own, so answer with the next color the brand uses, which its styles or its theme name: its accent, its links, its main button. Answer with the brand's silver or grey only where it uses nothing else.
- The icon a starter such as Vite, Nuxt or Next.js came with is not the project's logo, and neither is a logo of a service it uses.

Answer with \`from\`, what you took the color from, in at most eight words, and \`color\`, its six hex digits after a #. Leave \`color\` out where the project has no logo and no color of its own.`;

const Found = z.object({ from: z.string(), color: Palette.Logo.optional() });

type Branded = Pick<Project, "folders" | "image" | "name">;

interface Early {
  color: Promise<LeadColor | undefined>;
  of: Branded;
}

const isSameLogo = (one: Branded, other: Branded): boolean =>
  one.image === other.image && isEqual(one.folders, other.folders);

/** The look at the logo of the project that is being set up, which is over before anyone sees its lead. */
let early: Early | undefined;

const promptOf = async ({ name, folders, image }: Branded): Promise<string> => {
  const { drawn, pictures } = await ProjectMedia.list(folders);
  const files = [...(image ? [image] : []), ...drawn, ...pictures];
  return [
    `The project: ${name}`,
    `Its folders:\n${folders.join("\n")}`,
    ...(image ? [`Its picture in Sidecar, which is most often its logo:\n${image}`] : []),
    files.length ? `Files that may hold its logo:\n${files.join("\n")}` : "None of its files looks like a logo.",
  ].join("\n\n");
};

const others = (key: string): ProjectLead[] =>
  Projects.list().flatMap((one) => (one.key === key ? [] : (one.lead ?? [])));

const isGiven = (color?: LeadColor): color is (typeof Palette.COLORS)[number] =>
  Palette.COLORS.some((one) => one === color);

const spare = (key: string): LeadColor => Palette.free({ taken: others(key).map(Palette.wornBy).filter(isGiven) });

const colorOf = async (project: Branded): Promise<LeadColor | undefined> => {
  const { folders, image, name } = project;
  const { color, from } = await Agent.opusShaped({
    addDirs: [...folders, ...(image ? [dirname(image)] : [])],
    effort: "medium",
    prompt: await promptOf(project),
    shape: Found,
    system: SYSTEM,
    timeoutMs: TIMEOUT_MS,
    tools: ["Read", "Glob", "Grep"],
  });
  console.info(`[look] the lead of ${name} wears ${color ?? "one of Ink's colors"}, from ${from}`);
  return color;
};

/** Looks for the color while the project is still being set up. What fails there is looked for again once it is made. */
const prepare = (project: Branded): void => {
  const color = colorOf(project);
  void color.catch(() => undefined);
  early = { color, of: project };
};

const found = async (project: Project): Promise<LeadColor> => {
  const looked = early && isSameLogo(early.of, project) ? early.color : undefined;
  if (looked) early = undefined;
  const color = await (looked?.catch(() => colorOf(project)) ?? colorOf(project));
  return color ?? spare(project.key);
};

const keep = (key: string, lead: ProjectLead): void => {
  Projects.setLead(key, lead);
  Events.publish({ topic: "projects.changed", key: "", data: {} });
};

/** Gives a project's lead the color of its logo, which Claude looks for in its folders. */
const paint = limitAsync(async (project: Project): Promise<void> => {
  const color = await found(project).catch((error: unknown) =>
    console.error(`[look] no color found for the lead of ${project.key}`, error),
  );
  const lead = Projects.find(project.key)?.lead;
  if (color && lead) keep(project.key, { ...lead, color });
}, AT_ONCE);

/** Puts what the user picked on a lead. Auto takes the pick off, and has Claude look at the logo again where there was none. */
const wear = (key: string, given: GivenColor): void => {
  const project = Projects.find(key);
  if (!project?.lead) throw new Refusal(`no project '${key}'`, 2);
  if (given !== "auto") return keep(key, { ...project.lead, picked: given });
  const { picked, ...lead } = project.lead;
  if (picked) keep(key, lead);
  if (!picked || !lead.color) void paint(project);
};

/** A name that no project's lead has, and nobody in this one. */
const nameFor = ({ token }: Pick<Project, "token">): string => {
  const leads = Projects.list().flatMap(({ lead }) => lead ?? []);
  const taken = [...Faces.heldIn(token), ...leads].map(({ name }) => name.toLowerCase());
  const free = GivenNames.free(new Set(taken), "PL");
  const picked = free[randomInt(free.length)];
  if (!picked) throw new Error("no name is free");
  return picked;
};

/** Names every lead that has no name yet, and looks for the color of each that has none. */
const settle = (): void => {
  for (const project of Projects.list()) if (!project.lead) Projects.setLead(project.key, { name: nameFor(project) });
  Faces.settleLeads();
  for (const project of Projects.list()) if (!project.lead?.color) void paint(project);
};

export const ProjectLeadLooks = { nameFor, paint, prepare, settle, wear };
