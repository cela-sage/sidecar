import { existsSync } from "node:fs";
import { Desktop } from "../../../lib/desktop.ts";
import { homePath, isInside } from "../../../lib/file.ts";
import { Projects } from "../../../lib/project/store.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { UninstallPlan } from "../../../shared/types/uninstall.ts";
import { andList, does, plural } from "../../../shared/utils/text.ts";
import { UninstallAgents } from "./agents.ts";

const projects = (): string[] => {
  const names = Projects.list().map(({ name }) => name);
  return names.length ? [`${plural(names.length, "project")}: ${andList(names)}`] : [];
};

const agents = (count: number): string[] => {
  if (!count) return [];
  const awake = UninstallAgents.awake().length;
  const now = awake ? `, and ${awake} of them ${does(awake, "is")} awake now` : "";
  return [`${plural(count, "agent")}, with their chats, their scratch files and what they left running${now}`];
};

const pages = (): string => homePath(Sidecar.artifacts());

const isPagesOutside = (): boolean => !isInside(Sidecar.home(), Sidecar.artifacts());

const of = (): UninstallPlan => {
  const keys = UninstallAgents.all();
  return {
    agents: keys,
    goes: [
      ...projects(),
      ...agents(keys.length),
      `your chat with Chief of Staff, your profile, the rules${isPagesOutside() ? "" : ", the pages"} and the settings`,
      "the server in the background, the `sidecar` command and the plugin in Claude Code",
    ],
    hasApp: existsSync(Desktop.app()),
    server: process.pid,
    stays: [
      "your project folders, with their code and git history",
      "Claude Code, with the conversations you had there yourself",
      ...(isPagesOutside() ? [`the pages in ${pages()}`] : []),
      ...(existsSync(Sidecar.backups()) ? [`the backups in ${homePath(Sidecar.backups())}`] : []),
      ...(Desktop.isInApp(Sidecar.root()) ? [] : [`your copy of Sidecar's code in ${homePath(Sidecar.root())}`]),
    ],
  };
};

export const Plan = { of };
