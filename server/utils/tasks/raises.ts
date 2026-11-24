import type { TaskFile } from "../../../shared/types/task.ts";
import * as Events from "../../db/events.ts";
import { Seats } from "../sessions/seats.ts";
import type { Caller } from "./caller.ts";
import { TaskHistory } from "./history.ts";

export interface RaiseRecord {
  file: TaskFile;
  caller: Caller;
  key: string;
}

const record = ({ file, caller, key }: RaiseRecord): void => {
  const { model, effort, line } = Seats.raised();
  Seats.allocate({ key, tokens: line, slug: file.slug, isRaised: true });
  TaskHistory.append(file.slug, {
    at: new Date().toISOString(),
    who: caller.who,
    ...(caller.from ? { from: caller.from } : {}),
    kind: "raise",
    key,
    model,
    effort,
    tokens: line,
  });
  Events.publish({ topic: "task.changed", data: { slug: file.slug, state: file.task.state } });
};

export const Raises = { record };
