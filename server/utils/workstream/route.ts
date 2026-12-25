import { createError } from "h3";
import type { TaskAssigned, TaskChanged } from "../../../shared/types/desk.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { artifactMeta, readArtifact, type ArtifactSource } from "../artifact/page.ts";
import { TaskNotes } from "./notes.ts";

const task = async (slug: string): Promise<TaskFile> => {
  const source = await readArtifact(slug);
  if (!source?.task) throw createError({ statusCode: 404, statusMessage: `no task matching '${slug}'` });
  return { path: source.path, slug: source.slug, title: source.title || source.slug, task: source.task };
};

const changed = async ({ slug, task }: TaskFile, started: Partial<TaskAssigned> = {}): Promise<TaskChanged> => {
  const meta = await artifactMeta(slug);
  if (!meta) throw createError({ statusCode: 404, statusMessage: `no task matching '${slug}'` });
  return { state: task.state, project: task.project, ...started, meta };
};

const edited = ({ path, slug, title, task, text }: ArtifactSource, after: string): void => {
  if (task) TaskNotes.edited({ file: { path, slug, title, task }, before: text, after });
};

export const TaskRoute = { changed, edited, task };
