import z from "zod";
import { isDir } from "../../../lib/file.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { type FolderMove, ProjectFolders } from "../../../shared/utils/project/folders.ts";
import { Palette } from "../../../shared/utils/look/palette.ts";
import { Voices } from "../../../shared/utils/project/index.ts";
import { ProjectLeadLooks } from "../look/project-lead.ts";
import { LeadPerson } from "../person/lead.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { Projects } from "./index.ts";
import { ProjectEdit } from "./edit.ts";
import { FolderMoves } from "./folder/moves.ts";
import { IconDrawing } from "../icon/draw.ts";

const Body = ProjectEdit.Whole.omit({ folders: true })
  .partial()
  .extend({
    session: z.string(),
    project: z.string().min(1),
    draw: IconDrawing.Asked.shape.told.optional(),
    add: ProjectEdit.Path.optional(),
    remove: ProjectEdit.Path.optional(),
    color: Palette.Given.optional(),
    lead: z.string().trim().min(1).optional(),
    voice: Voices.Picked.shape.told,
  });

type Body = z.infer<typeof Body>;

const demand = (session: string, key: string): void => {
  const caller = TaskCaller.of(session);
  if (caller.who === "YOU" || caller.who === "EA") return;
  if (caller.who !== "PL")
    throw new Refusal(
      `a project is ${SidecarConfig.user()}'s, changed only by Chief of Staff or its Project Lead when they ask`,
      2,
    );
  const seated = TaskCaller.seatedOf(caller);
  if (seated === key) return;
  throw new Refusal(
    `a Project Lead changes ${seated} only, so hand this to ${key}'s Project Lead with your \`relay\` tool`,
    2,
  );
};

const asked = (session: string, given: string): Project => {
  const project = Projects.named(given);
  if (!project) throw new Refusal(`no project '${given}'`, 2);
  demand(session, project.key);
  return project;
};

interface FolderChange {
  now: Project;
  added?: string;
  removed?: string;
}

const foldersOf = ({ now, added, removed }: FolderChange): string[] => {
  if (removed && !now.folders.includes(removed)) throw new Refusal(`${removed} is not one of ${now.name}'s folders`, 2);
  if (added && now.folders.includes(added)) throw new Refusal(`${added} is one of ${now.name}'s folders already`, 2);
  if (added && removed) return now.folders.map((one) => (one === removed ? added : one));
  const folders = [...now.folders.filter((one) => one !== removed), ...(added ? [added] : [])];
  if (!folders.length) throw new Refusal(`${now.name} keeps at least one folder, so add another first`, 2);
  return folders;
};

const moveOf = ({ added, removed }: FolderChange): FolderMove | undefined =>
  added && removed && !isDir(removed) ? { from: removed, to: added } : undefined;

const imageOf = ({ image }: Project, move?: FolderMove): string | undefined => {
  const now = image && move && ProjectFolders.moved(image, move);
  return now && ProjectEdit.isPicture(now) ? now : image;
};

const change = async (body: Body): Promise<Project> => {
  const { session, project: given, add: added, remove: removed, draw, color, lead, voice, ...fields } = body;
  const now = asked(session, given);
  const { folder: _folder, key, ...row } = now;
  const { icon: held, name } = now;
  const icon = draw ? await IconDrawing.draw({ asked: { name, now: held, told: draw } }) : fields.icon;
  const move = moveOf({ now, added, removed });
  const face = icon ? { icon, image: undefined } : {};
  if (lead) LeadPerson.rename({ project: now, name: lead });
  if (voice) await LeadPerson.revoice({ project: now, voice: Voices.given(voice) });
  const folders = foldersOf({ now, added, removed });
  const project = ProjectEdit.replace(key, {
    ...row,
    ...filled({ image: imageOf(now, move) }),
    ...fields,
    ...face,
    folders,
  });
  if (move) FolderMoves.note(move);
  if (color) await ProjectLeadLooks.wear(key, color);
  return Projects.find(key) ?? project;
};

export const ProjectChange = { Body, asked, change };
