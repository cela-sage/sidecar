import * as Events from "../../db/events.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { ProjectChange } from "./change.ts";

export interface FoldersAsk {
  project: string;
  session: string;
}

const start = (session: string): void => {
  TaskCaller.demandChief(session, "starting a project");
  Events.publish({ topic: "project.asked", data: {} });
};

const folders = ({ project, session }: FoldersAsk): string => {
  const now = ProjectChange.asked(session, project);
  Events.publish({ topic: "project.asked", data: { project: now.key } });
  return now.name;
};

export const ProjectAsk = { folders, start };
