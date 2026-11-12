import z from "zod";
import { Documents } from "../../db/documents.ts";
import type { Verdict } from "../../../shared/utils/emoji.ts";
import type { Caller } from "./caller.ts";
import { TaskLane } from "./lane.ts";

const Change = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("new"), name: z.string(), project: z.string(), domain: z.string() }),
  z.object({ kind: z.literal("rename"), slug: z.string(), name: z.string() }),
  z.object({ kind: z.literal("dismiss"), slug: z.string() }),
  z.object({ kind: z.literal("move"), slug: z.string(), domain: z.string() }),
]);

export type TeamChange = z.infer<typeof Change>;
type Kind = TeamChange["kind"];
type Of<K extends Kind> = Extract<TeamChange, { kind: K }>;

export interface Raise {
  channel: string;
  post: string;
}

const STORE = "team-change";
const OWNER: Caller = { who: "YOU" };

const LAND: { [K in Kind]: (change: Of<K>) => string } = {
  new: ({ name, project, domain }) => {
    const { slug } = TaskLane.create({ title: name, kind: "permanent", caller: OWNER });
    TaskLane.assign({ given: slug, caller: OWNER, project });
    TaskLane.setDomain({ given: slug, caller: OWNER, name: domain });
    return `#${slug} is a team of ${domain} now`;
  },
  rename: ({ slug, name }) => {
    TaskLane.rename({ given: slug, caller: OWNER, title: name });
    return `${slug} is named ${name} now`;
  },
  dismiss: ({ slug }) => {
    TaskLane.setKind({ given: slug, caller: OWNER, kind: "temporary" });
    TaskLane.state({ given: slug, caller: OWNER, state: "archived" });
    return `${slug} is dismissed and archived`;
  },
  move: ({ slug, domain }) => {
    TaskLane.setDomain({ given: slug, caller: OWNER, name: domain });
    return `${slug} moved to ${domain}`;
  },
};

const landed = <K extends Kind>(kind: K, change: Of<K>): string => LAND[kind](change);

const land = (change: TeamChange): string => landed(change.kind, change);

const keyOf = ({ channel, post }: Raise): string => `${channel}/${post}`;

const hold = (raise: Raise, change: TeamChange): void =>
  Documents.put({ kind: STORE, key: keyOf(raise), value: change });

const isHeld = (raise: Raise): boolean => !!Documents.get({ kind: STORE, key: keyOf(raise), schema: Change });

const settle = (raise: Raise, verdict: Verdict): string | undefined => {
  const key = keyOf(raise);
  const change = Documents.get({ kind: STORE, key, schema: Change });
  if (!change || !Documents.drop(STORE, key)) return undefined;
  return verdict === "yes" ? land(change) : "Dropped, so nothing changed";
};

export const TeamChanges = { hold, isHeld, land, settle };
