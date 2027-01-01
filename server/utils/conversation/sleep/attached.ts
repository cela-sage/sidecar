import { Processes } from "../../../../lib/processes.ts";
import { DockTabs } from "../../dock/index.ts";
import { jobOf } from "../list/jobs.ts";

const ATTACH = /^\S*claude\S*(?:\s+-\S+)*\s+attach\s+(\S+)/;

// An agent's own command can quote this one among its words, so only a process that starts as `claude attach` counts.
export const isAttached = async (key: string): Promise<boolean> => {
  if (DockTabs.list().some((tab) => tab.kind === "session" && tab.key === key)) return true;
  const job = jobOf(key);
  return (await Processes.list()).some(({ command }) => ATTACH.exec(command)?.[1] === job);
};
