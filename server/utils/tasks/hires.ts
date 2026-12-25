import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import type { Said } from "../../../shared/types/workstream/history.ts";
import { Domains } from "../project/domain.ts";
import { TaskRecord } from "./record.ts";

export interface Hired {
  file: TaskFile;
  said: Said;
  text: string;
}

const record = ({ file, said, text }: Hired): void => {
  const { project, domain } = file.task;
  const home = project && domain ? Domains.named(project, domain) : undefined;
  if (!home) return;
  TaskRecord.append(home, { ...said, kind: "hired", team: file.slug, text });
};

export const Hires = { record };
