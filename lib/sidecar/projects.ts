import z from "zod";
import { SidecarConfig } from "./config.ts";
import { expandHome } from "./paths.ts";
import type { Project } from "../../shared/types/task.ts";

const text = z.string().min(1);
const Configured = z
  .array(z.object({ key: text, name: text, token: text, folder: text, icon: text.optional(), image: text.optional() }))
  .refine((list) => new Set(list.map((one) => one.key)).size === list.length);

const problem = (): string | undefined => {
  const broken = SidecarConfig.problem();
  if (broken) return broken;
  const { projects } = SidecarConfig.read();
  if (!projects) return undefined;
  const [issue] = Configured.safeParse(projects).error?.issues ?? [];
  return issue && `the projects list in ${SidecarConfig.file()} does not fit, ${issue.path.join(".") || "the list"}: ${issue.message}`;
};

let told: string | undefined;

// With no default to fall back on, a broken config would empty the tree and every assign in silence.
const tell = (): void => {
  const now = problem();
  if (now && now !== told) console.error(`sidecar: ${now}, so there are no projects until it is fixed`);
  told = now;
};

const list = (): Project[] => {
  const configured = Configured.safeParse(SidecarConfig.read().projects);
  if (!configured.success) tell();
  return (configured.success ? configured.data : []).map(({ image, ...one }) => ({
    ...one,
    folder: expandHome(one.folder),
    ...(image ? { image: expandHome(image) } : {}),
  }));
};

const find = (key: string | undefined): Project | undefined => list().find((one) => one.key === key);

const named = (given: string): Project | undefined =>
  list().find((one) => [one.key.toLowerCase(), one.name.toLowerCase()].includes(given.toLowerCase()));

export const Projects = { find, list, named, problem };
