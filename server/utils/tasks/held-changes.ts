import z from "zod";
import { RuleStore } from "../../../lib/rule/store.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { RunConfigs } from "../run/configs.ts";
import { Profile } from "../person/profile.ts";
import { Seats } from "../team/seats.ts";
import type { Renamed } from "../../../shared/types/workstream/state.ts";
import type { Verdict } from "../../../shared/utils/emoji.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskPlace } from "../workstream/place.ts";
import { TaskLane } from "../workstream/lane.ts";

const Change = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("new"), name: z.string(), project: z.string(), domain: z.string(), scope: z.string() }),
  z.object({ kind: z.literal("rename"), slug: z.string(), name: z.string() }),
  z.object({ kind: z.literal("move"), slug: z.string(), domain: z.string() }),
  z.object({
    kind: z.literal("seats"),
    slug: z.string(),
    seat: z.enum(["AL", "IC"]),
    terms: z.object({ model: z.string().optional(), effort: z.string().optional(), line: z.number().optional() }),
  }),
  z.object({ kind: z.literal("profile"), text: z.string(), source: z.string() }),
  z.object({
    kind: z.literal("run"),
    project: z.string(),
    name: z.string(),
    command: z.string(),
    folder: z.string().optional(),
  }),
]);

export type HeldChange = z.infer<typeof Change>;
type Kind = HeldChange["kind"];
type Of<K extends Kind> = Extract<HeldChange, { kind: K }>;

export interface Raise {
  channel: string;
  post: string;
}

const STORE = "team-change";
const OWNER: Caller = { who: "YOU" };

const LAND: { [K in Kind]: (change: Of<K>) => string } = {
  new: ({ name, project, domain, scope }) => {
    const { slug } = TaskLane.create({ title: name, kind: "permanent", caller: OWNER });
    TaskPlace.assign({ given: slug, caller: OWNER, project });
    TaskPlace.setDomain({ given: slug, caller: OWNER, name: domain });
    RuleStore.write({ address: { project, team: slug }, text: scope });
    return `#${slug} is a team of ${domain} now`;
  },
  rename: ({ slug, name }) => {
    TaskLane.rename({ given: slug, caller: OWNER, title: name });
    return `${slug} is named ${name} now`;
  },
  move: ({ slug, domain }) => {
    TaskPlace.setDomain({ given: slug, caller: OWNER, name: domain });
    return `${slug} moved to ${domain}`;
  },
  seats: ({ slug, seat, terms }) => {
    Seats.setTeam({ team: slug, seat, terms });
    const said = Seats.describe(terms);
    return said ? `${slug}'s ${seat} seat starts ${said} now` : `${slug}'s ${seat} seat is back on its role's terms`;
  },
  profile: ({ text, source }) => Profile.add({ text, source }),
  run: ({ project, ...entry }) => {
    RunConfigs.write(project, entry);
    Events.publish({ topic: "runs.changed", key: "", data: { project } });
    return `added ${entry.name} to ${project}`;
  },
};

const landed = <K extends Kind>(kind: K, change: Of<K>): string => LAND[kind](change);

const land = (change: HeldChange): string => landed(change.kind, change);

const keyOf = ({ channel, post }: Raise): string => `${channel}/${post}`;

const hold = (raise: Raise, change: HeldChange): void =>
  Documents.put({ kind: STORE, key: keyOf(raise), value: change });

const isHeld = (raise: Raise): boolean => !!Documents.get({ kind: STORE, key: keyOf(raise), schema: Change });

const settle = (raise: Raise, verdict: Verdict): string | undefined => {
  const key = keyOf(raise);
  const change = Documents.get({ kind: STORE, key, schema: Change });
  if (!change || !Documents.drop(STORE, key)) return undefined;
  return verdict === "yes" ? land(change) : "Dropped, so nothing changed";
};

const carried = (change: HeldChange, { from, to }: Renamed): HeldChange | undefined => {
  if ("slug" in change && change.slug === from) return { ...change, slug: to };
  if ("domain" in change && change.domain === from) return { ...change, domain: to };
  return undefined;
};

const carry = (renamed: Renamed): void => {
  for (const { key, value } of Documents.all(STORE, Change)) {
    const change = carried(value, renamed);
    if (change) Documents.put({ kind: STORE, key, value: change });
  }
};

export const HeldChanges = { carry, hold, isHeld, land, settle };
