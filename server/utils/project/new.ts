import * as Events from "../../db/events.ts";
import { TaskCaller } from "../workstream/caller.ts";

/** Opens New project in the user's window, where they pick its folders. */
const open = (session: string): void => {
  TaskCaller.demandChief(session, "starting a project");
  Events.publish({ topic: "project.asked", data: {} });
};

export const NewProject = { open };
