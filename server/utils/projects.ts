import z from "zod";
import { SidecarConfig } from "../../lib/sidecar/config.ts";
import { expandHome } from "../../lib/sidecar/paths.ts";
import type { Project } from "../../shared/types/task.ts";

const text = z.string().min(1);
const Configured = z
  .array(z.object({ key: text, name: text, token: text, folder: text, icon: text.optional(), image: text.optional() }))
  .refine((list) => new Set(list.map((one) => one.key)).size === list.length);

const list = (): Project[] => {
  const configured = Configured.safeParse(SidecarConfig.read().projects);
  return (configured.success ? configured.data : []).map(({ image, ...one }) => ({
    ...one,
    folder: expandHome(one.folder),
    ...(image ? { image: expandHome(image) } : {}),
  }));
};

const find = (key: string | undefined): Project | undefined => list().find((one) => one.key === key);

export const Projects = { find, list };
