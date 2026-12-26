import z from "zod";
import { SidecarConfig } from "../../../../lib/config.ts";
import type { Project } from "../../../../shared/types/workstream/state.ts";
import { liveSessions } from "../../conversation/list/index.ts";
import { bySidecar } from "../../conversation/reach/marker.ts";
import { Scripted, type ScriptedWords } from "../../conversation/row/scripted.ts";
import { Tells } from "../../review/keep/tell.ts";
import { ProjectLeads } from "../lead.ts";

const Said = z.object({ isHis: z.boolean(), text: z.string() }) satisfies z.ZodType<ScriptedWords>;

export interface SetUpTalking {
  project: Project;
  talk: ScriptedWords[];
}

const toldOf = ({ project, talk }: SetUpTalking): string => {
  const { lead, name } = project;
  const now = `${SidecarConfig.userAtStart()} just set up the project ${name}${lead ? `, and ${lead.name} leads it` : ""}.`;
  return `${now} This was said in this chat while they did. ${Scripted.told(talk)}`;
};

/** Puts the talk that set a project up in Chief of Staff's chat, and has it read there what was said in its name. */
const keep = ({ project, talk: given }: SetUpTalking): void => {
  const talk = given.filter(({ text }) => text.trim());
  if (!talk.length) return;
  const sessions = liveSessions();
  const chief = ProjectLeads.lasting(undefined, sessions);
  const key = ProjectLeads.chatOf(undefined, sessions);
  Scripted.move({ key, said: talk });
  if (chief) Tells.tell(chief.id, bySidecar(toldOf({ project, talk })));
};

export const SetUpTalk = { Said, keep };
