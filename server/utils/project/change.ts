import z from "zod";
import { isDir } from "../../../lib/file.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { type FolderMove, ProjectFolders } from "../../../shared/utils/project/folders.ts";
import { Palette } from "../../../shared/utils/look/palette.ts";
import { ProjectLeadLooks } from "../look/project-lead.ts";
import { LeadPerson } from "../person/lead.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { Projects } from "./index.ts";
import { ProjectEdit } from "./edit.ts";
import { FolderMoves } from "./moves.ts";
import { IconDrawing } from "../icon/draw.ts";

const Body = ProjectEdit.Whole.omit({ folders: true })
  .partial()
  .extend({
    session: z.string(),
    project: z.string().min(1),
    /** What a new icon shows, for Claude to draw. */
    drawn: IconDrawing.Asked.shape.told.optional(),
    added: ProjectEdit.Path.optional(),
    removed: ProjectEdit.Path.optional(),
    /** What its lead wears. */
    color: Palette.Given.optional(),
    /** Its lead's new name, or `auto` for one that Sidecar picks. */
    lead: z.string().trim().min(1).optional(),
    /** How its lead texts, as one of Sidecar's voices or in the user's own words. */
    voice: z.string().trim().min(1).max(1200).optional(),
  });

type Body = z.infer<typeof Body>;

/** Chief of Staff changes any project, and a Project Lead its own. */
const demand = (session: string, key: string): void => {
  const caller = TaskCaller.of(session);
  if (caller.who === "YOU" || caller.who === "EA") return;
  if (caller.who === "UNSEATED") throw TaskCaller.seatless("changing a project");
  if (caller.who !== "PL")
    throw new Refusal(
      `a project is ${SidecarConfig.user()}'s, changed only by Chief of Staff or its Project Lead when they ask`,
      2,
    );
  const seated = TaskCaller.seatedOf(caller);
  if (seated === key) return;
  throw new Refusal(
    `a Project Lead changes ${seated} only, so hand this to ${key}'s Project Lead with sidecar relay --project ${key} "<text>"`,
    2,
  );
};

/** The project an agent asks to change, by any name it goes by. */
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

// An icon replaces a picture, since the picture wins wherever both are set.
const change = async (body: Body): Promise<Project> => {
  const { session, project: given, added, removed, drawn, color, lead, voice, ...fields } = body;
  const now = asked(session, given);
  const { folder: _folder, key, ...row } = now;
  const { icon: held, name } = now;
  const icon = drawn ? await IconDrawing.draw({ asked: { name, now: held, told: drawn } }) : fields.icon;
  const move = moveOf({ now, added, removed });
  const face = icon ? { icon, image: undefined } : {};
  if (color) ProjectLeadLooks.wear(key, color);
  if (lead) LeadPerson.rename({ project: now, name: lead });
  if (voice) LeadPerson.revoice({ project: now, words: voice });
  const folders = foldersOf({ now, added, removed });
  const project = ProjectEdit.replace(key, {
    ...row,
    ...filled({ image: imageOf(now, move) }),
    ...fields,
    ...face,
    folders,
  });
  if (move) FolderMoves.note(move);
  return project;
};

export const ProjectChange = { Body, asked, change };
