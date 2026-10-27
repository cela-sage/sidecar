import z from "zod";
import { SidecarConfig } from "../../lib/sidecar/config.ts";
import { expandHome } from "../../lib/sidecar/paths.ts";
import type { Project } from "../../shared/types/task.ts";

const DEFAULTS: Project[] = [
  { key: "acme", name: "Acme", token: "AC", folder: "~/Notes/projects/Acme" },
  { key: "cela", name: "Cela", token: "Cela", folder: "~/Notes/projects/Cela" },
  { key: "home", name: "Home", token: "Home", folder: "~/Notes/projects/Homeco" },
  { key: "solo", name: "solo", token: "solo", folder: "~/Notes/projects/Solo" },
  { key: "meta", name: "meta", token: "meta", folder: "~/Notes" },
];

const text = z.string().min(1);
const Configured = z
  .array(z.object({ key: text, name: text, token: text, folder: text }))
  .min(1)
  .refine((list) => new Set(list.map((one) => one.key)).size === list.length);

const list = (): Project[] => {
  const configured = Configured.safeParse(SidecarConfig.read().projects);
  return (configured.success ? configured.data : DEFAULTS).map((one) => ({ ...one, folder: expandHome(one.folder) }));
};

export const Projects = { list };
