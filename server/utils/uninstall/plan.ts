import { existsSync } from "node:fs";
import { dirname } from "node:path";
import { Desktop } from "../../../lib/desktop.ts";
import { homePath, isInside } from "../../../lib/file.ts";
import { Projects } from "../../../lib/project/store.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { UninstallPlan } from "../../../shared/types/uninstall.ts";
import { andList, plural } from "../../../shared/utils/text.ts";
import { UninstallAgents } from "./agents.ts";

const projects = (): string[] => {
  const names = Projects.list().map(({ name }) => name);
  return names.length ? [`${plural(names.length, "project")}: ${andList(names)}`] : [];
};

const agents = (count: number): string[] => {
  const awake = UninstallAgents.awake().length;
  return count ? [`${plural(count, "agent")} and their chats${awake ? `, ${awake} of them awake now` : ""}`] : [];
};

const isOthers = (app: string): boolean => existsSync(app) && !Desktop.isMine(app);

const isPagesOutside = (): boolean => !isInside(Sidecar.home(), Sidecar.artifacts());

const of = (): UninstallPlan => {
  const keys = UninstallAgents.all();
  return {
    agents: keys.map((key) => ({ key, who: UninstallAgents.whoIs(key) })),
    goes: [
      ...projects(),
      ...agents(keys.length),
      `Chief of Staff, your profile, rules${isPagesOutside() ? "" : ", pages"} and settings`,
      "The sidecar command and the Claude Code plugin",
    ],
    hasApp: Desktop.places.some(Desktop.isMine),
    server: process.pid,
    stays: [
      "Your project folders and their git history",
      "Your own Claude Code chats",
      ...(isPagesOutside() ? [`Your pages, in ${homePath(Sidecar.artifacts())}`] : []),
      ...(existsSync(Sidecar.backups()) ? [`Your backups, in ${homePath(Sidecar.backups())}`] : []),
      ...Desktop.places.filter(isOthers).map((app) => `The app in ${homePath(dirname(app))}, which is another user's`),
      ...(Desktop.isInApp(Sidecar.root()) ? [] : [`Sidecar's repo, in ${homePath(Sidecar.root())}`]),
    ],
  };
};

export const Plan = { of };
