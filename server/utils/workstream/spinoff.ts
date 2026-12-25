import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Channels } from "../channel/index.ts";
import type { Author } from "../channel/reach.ts";
import { TaskFiles } from "./file.ts";

export interface SpinoffInput {
  title: string;
  description?: string;
  team: TaskFile;
  author: Author;
}

export interface Spun {
  slug: string;
  team: string;
  thread: string;
}

// The post goes first, because a post the channel refuses must leave no document behind.
const open = async ({ title, description = "", team, author }: SpinoffInput): Promise<Spun> => {
  const slug = TaskFiles.freeSlug(title);
  const text = `Spinoff: ${title}. Its document is ${TaskFiles.pathOf(slug)}`;
  const { id: thread } = await Channels.post({ given: team.slug, author, text });
  TaskFiles.createSpinoff({ slug, title, description, team: team.slug, thread });
  return { slug, team: team.slug, thread };
};

export const Spinoff = { open };
