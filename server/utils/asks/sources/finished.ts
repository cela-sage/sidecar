import type { AskSeedOf, AskSettled } from "../../../../shared/types/asks.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { Notices } from "../../../../shared/utils/notice.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { TaskHistory } from "../../workstream/history.ts";
import type { AskSource } from "./source.ts";

const movedTo = (slug: string, now: "finished" | "archived"): { at?: string; from?: string } => {
  const entry = TaskHistory.read(slug).findLast((one) => one.kind === "state" && one.move.now === now);
  return { at: entry?.at, from: entry?.from };
};

const seedOf = (
  { slug, title }: TaskFile,
  { at = "", from }: { at?: string; from?: string },
): AskSeedOf<"finished"> => ({
  id: Notices.finishedId(slug, at),
  kind: "finished",
  ...filled({ from }),
  slug,
  source: slug,
  what: `Finished ${title}, which waits on your mark`,
  detail: { slug, title, at, ...filled({ from }) },
  at,
});

const archivedOf = (file: TaskFile): AskSettled[] => {
  if (!Workstreams.isArchived(file.task.state)) return [];
  const archived = movedTo(file.slug, "archived");
  if (!archived.at) return [];
  const finished = movedTo(file.slug, "finished");
  const seed = finished.at ? seedOf(file, finished) : { ...seedOf(file, archived), id: `archived:${file.slug}` };
  return [{ seed, outcome: { how: "archived", at: archived.at, by: archived.from ?? "You", text: file.title } }];
};

export const FinishedSource: AskSource = {
  kinds: ["finished"],
  read: (tasks) => {
    const files = tasks();
    return {
      open: files
        .filter(({ task }) => task.state === "finished" && !Workstreams.isPermanent(task))
        .map((file) => seedOf(file, movedTo(file.slug, "finished"))),
      settled: files.flatMap(archivedOf),
    };
  },
};
