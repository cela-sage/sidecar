import z from "zod";
import { SidecarConfig } from "../config.ts";
import { expandHome } from "../sidecar/paths.ts";
import type { Project, ProjectLead, ProjectRow } from "../../shared/types/workstream/state.ts";
import { Palette } from "../../shared/utils/look/palette.ts";
import { Voices } from "../../shared/utils/project/voice.ts";

const text = z.string().min(1);
const Row = z.object({
  key: text,
  name: text,
  token: text,
  folders: z.array(text).min(1),
  icon: text.optional(),
  image: text.optional(),
  needsPr: z.boolean().optional(),
  lead: z
    .object({
      name: text,
      color: Palette.Lead.optional(),
      picked: Palette.Lead.optional(),
      voice: Voices.Picked.optional(),
    })
    .optional(),
});
const Configured = z.array(Row).refine((list) => new Set(list.map((one) => one.key)).size === list.length);
const OneFolder = z.array(Row.omit({ folders: true }).extend({ folder: text }));

const problem = (): string | undefined => {
  const broken = SidecarConfig.problem();
  if (broken) return broken;
  const { projects } = SidecarConfig.read();
  if (!projects) return undefined;
  const [issue] = Configured.safeParse(projects).error?.issues ?? [];
  return (
    issue &&
    `the projects list in ${SidecarConfig.file()} does not fit, ${issue.path.join(".") || "the list"}: ${issue.message}`
  );
};

let told: string | undefined;

// With no default to fall back on, a broken config would empty the tree and every assign in silence.
const tell = (): void => {
  const now = problem();
  if (now && now !== told) console.error(`sidecar: ${now}, so there are no projects until it is fixed`);
  told = now;
};

const rows = (): ProjectRow[] => {
  const configured = Configured.safeParse(SidecarConfig.read().projects);
  if (!configured.success) tell();
  return configured.success ? configured.data : [];
};

const projectOf = ({ folders, image, ...one }: ProjectRow): Project => {
  const expanded = folders.map(expandHome);
  return { ...one, folders: expanded, folder: expanded[0] ?? "", ...(image ? { image: expandHome(image) } : {}) };
};

const list = (): Project[] => rows().map(projectOf);

const find = (key: string | undefined): Project | undefined => list().find((one) => one.key === key);

const named = (given: string): Project | undefined =>
  list().find((one) => [one.key.toLowerCase(), one.name.toLowerCase()].includes(given.toLowerCase()));

const keyOf = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "project";

const save = (row: ProjectRow): Project => {
  const all = rows();
  const at = all.findIndex((one) => one.key === row.key);
  SidecarConfig.write({ projects: at < 0 ? [...all, row] : all.with(at, row) });
  return projectOf(row);
};

const setLead = (key: string, lead: ProjectLead): void => {
  SidecarConfig.write({ projects: rows().map((one) => (one.key === key ? { ...one, lead } : one)) });
};

const remove = (key: string): void => {
  SidecarConfig.write({ projects: rows().filter((one) => one.key !== key) });
};

const adoptFolders = (): void => {
  const { projects } = SidecarConfig.read();
  if (Configured.safeParse(projects).success) return;
  const before = OneFolder.safeParse(projects);
  if (before.success)
    SidecarConfig.write({ projects: before.data.map(({ folder, ...one }) => ({ ...one, folders: [folder] })) });
};

export const Projects = { adoptFolders, find, keyOf, list, named, problem, remove, save, setLead };
