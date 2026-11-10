import type { TaskFile } from "../../../shared/types/task.ts";
import type { Said } from "../../../shared/types/history.ts";
import * as Events from "../../db/events.ts";
import { Domains } from "./domains.ts";
import { TaskHistory } from "./history.ts";

export interface Hired {
  file: TaskFile;
  said: Said;
  text: string;
}

const record = ({ file, said, text }: Hired): void => {
  const { project, domain } = file.task;
  const home = project && domain ? Domains.named(project, domain) : undefined;
  if (!home) return;
  TaskHistory.append(home.slug, { ...said, kind: "hired", team: file.slug, text });
  Events.publish({ topic: "task.changed", data: { slug: home.slug, state: home.task.state } });
};

export const Hires = { record };
