import { sortBy } from "es-toolkit";
import { Routine } from "../../../shared/types/routine.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";

const KIND = "routine";

const all = (): Routine[] =>
  sortBy(
    Documents.all(KIND, Routine).map(({ value }) => value),
    ["since"],
  );

const find = (id: string): Routine | undefined => Documents.get({ kind: KIND, key: id, schema: Routine });

const told = (id: string): void => Events.publish({ topic: "routine.changed", data: { id } });

const put = (routine: Routine): Routine => {
  Documents.put({ kind: KIND, key: routine.id, value: routine });
  told(routine.id);
  return routine;
};

/** Changes one as it stands now, since the user may have paused or removed it while its agent was reached. */
const change = (id: string, next: Partial<Routine>): Routine | undefined => {
  const now = find(id);
  return now && put({ ...now, ...next });
};

const note = (id: string, mark: string): void => {
  const now = find(id);
  if (now) Documents.put({ kind: KIND, key: id, value: { ...now, mark } });
};

const drop = (id: string): void => {
  if (Documents.drop(KIND, id)) told(id);
};

export const RoutineStore = { all, change, drop, find, note, put };
