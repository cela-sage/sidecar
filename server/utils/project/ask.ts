import { Refusal } from "../../../lib/refusal.ts";
import * as Events from "../../db/events.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { ProjectChange } from "./change.ts";
import { Projects } from "./index.ts";

export interface FoldersAsk {
  project: string;
  session: string;
}

/** Opens New project in the user's window, where they pick its folders. */
const start = (session: string): void => {
  TaskCaller.demandChief(session, "starting a project");
  Events.publish({ topic: "project.asked", data: {} });
};

/** Opens the folder picker in the user's window, for one project, and hands back its name. */
const folders = ({ project, session }: FoldersAsk): string => {
  const now = Projects.named(project);
  if (!now) throw new Refusal(`no project '${project}'`, 2);
  ProjectChange.demand(session, now.key);
  Events.publish({ topic: "project.asked", data: { project: now.key } });
  return now.name;
};

export const ProjectAsk = { folders, start };
