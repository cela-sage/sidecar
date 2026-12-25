import { createError } from "h3";
import { Refusal } from "../../../lib/refusal.ts";
import type { TaskAssigned, TaskChanged } from "../../../shared/types/desk.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { artifactMeta, readArtifact } from "../artifact/page.ts";

const task = async (slug: string): Promise<TaskFile> => {
  const source = await readArtifact(slug);
  if (!source?.task) throw createError({ statusCode: 404, statusMessage: `no task matching '${slug}'` });
  return { path: source.path, slug: source.slug, title: source.title || source.slug, task: source.task };
};

const changed = async <T extends TaskAssigned>(slug: string, answer: T): Promise<T & TaskChanged> => {
  const meta = await artifactMeta(slug);
  if (!meta) throw createError({ statusCode: 404, statusMessage: `no task matching '${slug}'` });
  return { ...answer, meta };
};

const refused = (error: unknown): never => {
  if (!(error instanceof Refusal)) throw error;
  throw createError({
    statusCode: 409,
    statusMessage: "refused",
    message: error.message,
    data: { code: error.code },
    cause: error,
  });
};

export const TaskRoute = { changed, refused, task };
