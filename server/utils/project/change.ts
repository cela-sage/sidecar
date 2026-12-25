import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { Projects } from "./index.ts";
import { ProjectEdit } from "./edit.ts";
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
  });

type Body = z.infer<typeof Body>;

const allowed = (session: string, key: string): void => {
  const caller = TaskCaller.of(session);
  if (caller.who === "YOU") return;
  if (caller.who === "UNSEATED") throw TaskCaller.seatless("changing a project");
  if (caller.who !== "EA")
    throw new Refusal(`a project is ${SidecarConfig.user()}'s, changed only by the Chief of Staff they ask`, 2);
  const seated = TaskCaller.seatedOf(caller);
  if (seated === key) return;
  throw new Refusal(
    `a Chief of Staff changes ${seated} only, so hand this to ${key}'s Chief of Staff with sidecar relay <key> "<text>"`,
    2,
  );
};

const foldersOf = ({ now, added, removed }: { now: Project; added?: string; removed?: string }): string[] => {
  if (removed && !now.folders.includes(removed)) throw new Refusal(`${removed} is not one of ${now.name}'s folders`, 2);
  if (added && now.folders.includes(added)) throw new Refusal(`${added} is one of ${now.name}'s folders already`, 2);
  const folders = [...now.folders.filter((one) => one !== removed), ...(added ? [added] : [])];
  if (!folders.length) throw new Refusal(`${now.name} keeps at least one folder, so add another first`, 2);
  return folders;
};

// An icon replaces a picture, since the picture wins wherever both are set.
const change = async ({ session, project, added, removed, drawn, ...fields }: Body): Promise<Project> => {
  const now = Projects.named(project);
  if (!now) throw new Refusal(`no project '${project}'`, 2);
  allowed(session, now.key);
  const { folder: _folder, key, ...row } = now;
  const { icon: held, name } = now;
  const icon = drawn ? await IconDrawing.draw({ asked: { name, now: held, told: drawn } }) : fields.icon;
  const face = icon ? { icon, image: undefined } : {};
  return ProjectEdit.replace(key, { ...row, ...fields, ...face, folders: foldersOf({ now, added, removed }) });
};

export const ProjectChange = { Body, change };
