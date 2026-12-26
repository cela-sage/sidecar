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
  name: string;
}

export interface LeadVoicing {
  project: Project;
  words: string;
}

const leadOf = ({ key, name }: Project): ProjectLead => {
  const lead = Projects.find(key)?.lead;
  if (!lead) throw new Refusal(`${name} has no Project Lead yet`, 2);
  return lead;
};

const rename = ({ project, name: given }: LeadNaming): void => {
  const lead = leadOf(project);
  const name = given === "auto" ? ProjectLeadLooks.nameFor(project) : given;
  const elsewhere = Projects.list().find(
    (one) => one.key !== project.key && one.lead?.name.toLowerCase() === name.toLowerCase(),
  );
  if (elsewhere) throw new Refusal(`${name} leads ${elsewhere.name}, so pick another name`, 2);
  const session = ProjectLeads.lasting(project.key);
  if (session) return void renamePerson({ key: session.key, name });
  Faces.demandName(
    name,
    Faces.heldIn(project.token).map((one) => one.name),
  );
  Projects.setLead(project.key, { ...lead, name });
};

const revoice = ({ project, words }: LeadVoicing): void => {
  const voice = Voices.given(words);
  Projects.setLead(project.key, { ...leadOf(project), voice });
  const session = ProjectLeads.lasting(project.key);
  if (!session) return;
  const { key, id, presence } = session;
  People.mint(key);
  const { now } = People.soul({ key, ...Voice.of(voice) });
  if (presence !== "online") return;
  const asked = `${SidecarConfig.userAtStart()} wants you to text another way from now on.`;
  Tells.tell(id, bySidecar(`${asked} This is your personality now:\n\n${now}`));
};

export const LeadPerson = { rename, revoice };
