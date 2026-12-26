import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Project, ProjectLead } from "../../../shared/types/workstream/state.ts";
import { Voices } from "../../../shared/utils/project/index.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { bySidecar } from "../conversation/reach/marker.ts";
import { ProjectLeadLooks } from "../look/project-lead.ts";
import { Voice } from "../personality/voice.ts";
import { Projects } from "../project/index.ts";
import { ProjectLeads } from "../project/lead.ts";
import { Tells } from "../review/keep/tell.ts";
import { People } from "./people.ts";
import { renamePerson } from "./rename.ts";

export interface LeadNaming {
  project: Project;
  /** The new name, or `auto` for one that Sidecar picks. */
  name: string;
}

export interface LeadVoicing {
  project: Project;
  /** One of Sidecar's voices by its name, or how the user wants it to text in their own words. */
  words: string;
}

const leadOf = ({ key, name }: Project): ProjectLead => {
  const lead = Projects.find(key)?.lead;
  if (!lead) throw new Refusal(`${name} has no Project Lead yet`, 2);
  return lead;
};

/** Gives a project's lead another name, also one nobody has written to yet. */
const rename = ({ project, name: given }: LeadNaming): void => {
  const lead = leadOf(project);
  const name = given === "auto" ? ProjectLeadLooks.nameFor(project) : given;
  const elsewhere = Projects.list().find(
    (one) => one.key !== project.key && one.lead?.name.toLowerCase() === name.toLowerCase(),
  );
  if (elsewhere) throw new Refusal(`${name} leads ${elsewhere.name}, so pick another name`, 2);
  const session = ProjectLeads.lasting(project.key);
  if (session) return void renamePerson({ key: session.key, name });
  Faces.demandName({ name, others: Faces.heldIn(project.token).map((one) => one.name) });
  Projects.setLead(project.key, { ...lead, name });
};

/** Changes how a project's lead texts, at once where it is awake and else as it next starts. */
const revoice = ({ project, words }: LeadVoicing): void => {
  const voice = Voices.given(words);
  Projects.setLead(project.key, { ...leadOf(project), voice });
  const session = ProjectLeads.lasting(project.key);
  if (!session) return;
  const { key, id, presence } = session;
  People.mint(key);
  const { now } = People.soul({ key, ...Voice.of(voice) });
  if (presence !== "online") return;
  const told = `${SidecarConfig.userAtStart()} wants you to text another way from now on, and this is your personality now:`;
  Tells.tell(id, bySidecar(`${told}\n\n${now}`));
};

export const LeadPerson = { rename, revoice };
