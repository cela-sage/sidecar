#!/usr/bin/env -S node --experimental-strip-types
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { Stamp } from "../../lib/artifact/stamp.ts";
import type { TaskFile } from "../../shared/types/workstream/state.ts";
import { Workstreams } from "../../shared/utils/workstream/name.ts";
import { TaskFiles } from "../utils/workstream/file.ts";
import { TaskHistory } from "../utils/workstream/history.ts";
import { TicketIds } from "../utils/tasks/ids.ts";

const filedAt = ({ slug, path }: TaskFile): number => {
  const assigned = TaskHistory.read(slug).find((entry) => entry.kind === "assign");
  return assigned ? Date.parse(assigned.at) : statSync(path).birthtimeMs;
};

const due = TaskFiles.all()
  .filter(({ task }) => Workstreams.isTicket(task) && !task.id)
  .map((file) => ({ file, at: filedAt(file) }))
  .sort((one, other) => one.at - other.at || one.file.slug.localeCompare(other.file.slug));

for (const { file } of due) {
  const { id } = TicketIds.number({
    project: file.task.project ?? "",
    write: (ids) => writeFileSync(file.path, Stamp.write(readFileSync(file.path, "utf8"), ids)),
  });
  console.info(`${id} ${file.slug}`);
}
console.info(`${due.length} tickets numbered`);
