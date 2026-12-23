import z from "zod";
import { Agent } from "../model/agent.ts";

const Asked = z.object({
  domains: z.array(z.string()).max(64),
  icon: z.string().optional(),
  icons: z.array(z.string()).min(1).max(400),
  name: z.string(),
  summary: z.string().default(""),
  told: z.string().trim().min(1).max(4000),
});
const Identity = z.object({ icon: z.string().optional(), name: z.string().trim().min(1).max(60).optional() });

type Asked = z.infer<typeof Asked>;
export type ProjectIdentity = z.infer<typeof Identity>;

const SYSTEM =
  "You are Chief of Staff, and the user is naming a project. They ask for another name, another icon, or both. Answer with only what they asked to change. A name is short and plain, never a slogan. An icon is one of the names listed, the one whose meaning is nearest what they said, and never the one it has now.";

const ask = async ({ domains, icon, icons, name, summary, told }: Asked): Promise<ProjectIdentity> => {
  const prompt = [
    `The project is ${name || "not named yet"}${icon ? `, with the icon ${icon}` : ""}. ${summary}`,
    `Its domains are ${domains.join(", ")}.`,
    `The icons are ${icons.join(", ")}.`,
    `The user says: ${told}`,
  ].join("\n\n");
  return Agent.haikuShaped({ prompt, shape: Identity, system: SYSTEM });
};

export const ProjectIdentities = { Asked, ask };
