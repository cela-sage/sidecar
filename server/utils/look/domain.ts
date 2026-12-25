import { Refusal } from "../../../lib/refusal.ts";
import type { ColorPicks, LookColor } from "../../../shared/types/look.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { Outfit } from "../../../shared/utils/look/outfit.ts";
import { Palette } from "../../../shared/utils/look/palette.ts";
import { ReadyLeads } from "../../../shared/utils/look/ready.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import * as Events from "../../db/events.ts";
import { TaskFiles } from "../workstream/file.ts";
import { type DomainAt, type DomainLook, LookStore } from "./store.ts";

export interface LookOpening {
  file: TaskFile;
  color?: LookColor;
  /** What was drawn for its lead before the domain was there. */
  outfit?: Outfit;
}

export interface Painting {
  slug: string;
  color: LookColor;
}

const atOf = ({ slug, task }: TaskFile): DomainAt => ({ project: task.project ?? "", domain: task.domain ?? slug });

const live = (): TaskFile[] =>
  TaskFiles.all().filter((one) => Workstreams.isDomain(one.task) && Workstreams.isLive(one));

const besides = ({ slug, task }: TaskFile): TaskFile[] =>
  live().filter((one) => one.slug !== slug && one.task.project === task.project);

const changed = (project: string): void => Events.publish({ topic: "look.changed", key: "", data: { project } });

const keep = (file: TaskFile, look: DomainLook): DomainLook => {
  LookStore.put(atOf(file), look);
  return look;
};

const open = ({ file, color, outfit }: LookOpening): DomainLook => {
  const ready = ReadyLeads.of(file.title);
  const others = besides(file).flatMap((one) => LookStore.get(atOf(one)) ?? []);
  const isFree = ready && !others.some(({ worn }) => worn?.wear === ready.wear);
  const wanted = color ?? ready?.color;
  const worn = outfit?.worn ?? (isFree && ReadyLeads.drawingOf(ready));
  return keep(file, {
    color: Palette.free({ taken: others.map((one) => one.color), ...filled({ wanted }) }),
    ...(worn ? { worn } : {}),
    drawn: outfit?.drawn ?? [],
  });
};

const lookOf = (file: TaskFile): DomainLook => LookStore.get(atOf(file)) ?? open({ file });

const fileOf = (slug: string): TaskFile => {
  const file = live().find((one) => one.slug === slug.toLowerCase());
  if (!file) throw new Refusal(`no open domain '${slug}'`, 2);
  return file;
};

const fileAt = ({ project, domain }: DomainAt): TaskFile | undefined =>
  live().find(({ task }) => task.project === project && task.domain?.toLowerCase() === domain.toLowerCase());

const change = (file: TaskFile, next: (look: DomainLook) => DomainLook): DomainLook => {
  const look = keep(file, next(lookOf(file)));
  changed(atOf(file).project);
  return look;
};

const paint = ({ slug, color }: Painting): DomainLook => {
  const file = fileOf(slug);
  const mine = lookOf(file);
  if (mine.color === color) return mine;
  const holder = besides(file).find((one) => lookOf(one).color === color);
  if (holder) keep(holder, { ...lookOf(holder), color: mine.color });
  return change(file, (look) => ({ ...look, color }));
};

const colors = (slug: string): ColorPicks => {
  const file = fileOf(slug);
  const holders = new Map(besides(file).map((one) => [lookOf(one).color, one.title]));
  const choices = Palette.COLORS.map((color) => {
    const holder = holders.get(color);
    return { color, ...filled({ holder }) };
  });
  return { choices, color: lookOf(file).color, title: file.title };
};

/** Every domain opened before domains had a look gets one, so a project's agents never wait for theirs. */
const settle = (): void => {
  for (const file of live()) lookOf(file);
};

export const DomainLooks = { atOf, change, changed, colors, fileAt, fileOf, live, lookOf, open, paint, settle };
