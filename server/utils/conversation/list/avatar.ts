import { randomInt } from "node:crypto";
import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import { Documents } from "../../../db/documents.ts";
import type { AgentFace, Moved, Seat } from "../../../../shared/types/conversation/status.ts";
import type { LookHead, LookShape } from "../../../../shared/types/look.ts";
import type { Role } from "../../../../shared/types/workstream/state.ts";
import { GivenNames } from "../../../../shared/utils/conversation/given-name.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Handles } from "../../../../shared/utils/handles.ts";
import { AgentLooks, type LookReader, type Sight } from "../../look/agent.ts";
import { DomainLooks } from "../../look/domain.ts";
import { LookParts } from "../../../../shared/utils/look/parts.ts";
import { Projects } from "../../project/index.ts";
import { People } from "../../person/people.ts";
import { Seating } from "../../team/seating.ts";

export interface RenameInput {
  key: string;
  name: string;
}

export interface DrawInput {
  key: string;
  project: string;
  name?: string;
}

export interface Restyle extends Sight {
  key: string;
}

const WORD = /^[\p{L}\p{N}_-]{1,24}$/u;
const HELD = new Set([Handles.ALL, Handles.USER, "you"]);

const Line = z.object({
  key: z.string(),
  project: z.string(),
  name: z.string().min(1),
  born: z.string().optional(),
  eyes: z.enum(LookParts.EYES).optional(),
  head: z.enum(LookParts.HEADS).optional(),
  shape: z.enum(LookParts.SHAPES).optional(),
  removed: z.boolean().default(false),
});

type Drawn = z.infer<typeof Line>;

const KIND = "face";

const drawn = (): Map<string, Drawn> => new Map(Documents.all(KIND, Line).map(({ key, value }) => [key, value]));

const faceOf = (one: Drawn, looks: LookReader = AgentLooks.reader()): AgentFace => {
  const { born, eyes, head, key, name, shape } = one;
  return { name, ...filled({ born }), ...looks(key, filled({ eyes, head, shape })) };
};

const sightOf = ({ born, eyes, head, name, shape }: Drawn, role?: Role): Sight => ({
  ...AgentLooks.bornAs(born ?? name, role),
  ...filled({ eyes, shape: LookParts.isLead(role) ? head : shape }),
});

const heldIn = (token: string): Drawn[] => {
  const bucket = token.toLowerCase();
  return [...drawn().values()].filter((one) => one.project === bucket && !one.removed);
};

interface NameFor {
  held: Drawn[];
  /** The name of the project's lead, who may have no conversation yet. */
  lead?: string;
  seat?: Seat;
  wanted?: string;
}

// A name brings its face, so the names whose face nobody in the project has come first.
const nameFor = ({ held, lead, seat, wanted }: NameFor): string => {
  if (lead && seat?.role === "PL") return lead;
  const names = [...held.map(({ name }) => name), ...(lead ? [lead] : [])];
  const taken = new Set(names.map((name) => name.toLowerCase()));
  if (wanted && GivenNames.has(wanted) && !taken.has(wanted.toLowerCase())) return wanted;
  const { domain, role } = seat ?? {};
  const free = role === "DL" && domain ? GivenNames.forLead(domain, taken) : GivenNames.free(taken, role);
  const seats = Seating.all();
  const others = held.map((one) => sightOf(one, seats.get(one.key)?.role));
  const apart = AgentLooks.apart({ names: free, others, ...filled({ role }) });
  const picked = apart[randomInt(apart.length)];
  if (!picked) throw new Error("no name is free");
  return picked;
};

// The first face drawn for a key stands, so a draw holds even when two callers race.
const write = (one: Drawn): void => Documents.claim({ kind: KIND, key: one.key, value: one });

const leads = (): Drawn[] => {
  const seats = Seating.all();
  return [...drawn().values()].filter((one) => !one.removed && LookParts.isLead(seats.get(one.key)?.role));
};

const headFor = (one: Drawn, taken: ReadonlySet<LookShape>): LookHead | undefined =>
  LookParts.headsFrom(AgentLooks.bornAs(one.born ?? one.name, "DL").shape, taken)[0];

/** No two leads of a project share a head. One whose own is taken gets the next free one, and keeps it from then on. */
const settleHeads = (): void => {
  const settled = new Set<string>();
  for (const peers of Map.groupBy(leads(), ({ project }) => project).values()) {
    const taken = new Set(peers.flatMap(({ head }) => head ?? []));
    for (const one of peers.filter(({ head }) => !head)) {
      const head = headFor(one, taken);
      if (!head) continue;
      taken.add(head);
      Documents.put({ kind: KIND, key: one.key, value: { ...one, head } });
      const home = Seating.of(one.key)?.project;
      if (home) settled.add(home);
    }
  }
  for (const project of settled) DomainLooks.changed(project);
};

/** The heads that the other leads of its project hold. */
const headsBeside = (key: string): Set<LookShape> => {
  const { project } = lineOf(key);
  const others = leads().filter((one) => one.key !== key && one.project === project);
  return new Set(others.flatMap(({ head }) => head ?? []));
};

const draw = ({ key, project, name }: DrawInput): AgentFace => {
  const had = drawn().get(key);
  if (had) return faceOf(had);
  const seat = Seating.of(key);
  const lead = Projects.find(seat?.project)?.lead?.name;
  const face: Drawn = {
    key,
    name: nameFor({ held: heldIn(project), ...filled({ lead, seat, wanted: name }) }),
    project: project.toLowerCase(),
    removed: false,
  };
  write(face);
  People.mint(key);
  if (LookParts.isLead(seat?.role)) settleHeads();
  return faceOf(lineOf(key));
};

interface Naming {
  name: string;
  /** The names that others in its project hold. */
  others: string[];
}

/** Refuses a name that an @ can't reach, or that someone in the project holds. */
const demandName = ({ name, others }: Naming): void => {
  if (!WORD.test(name)) throw new Refusal("a name is one word, so an @ can reach it", 2);
  const word = name.toLowerCase();
  if (HELD.has(word) || others.some((one) => one.toLowerCase() === word))
    throw new Refusal(`${name} is taken in this project, so pick another name`, 2);
};

/** Gives an agent another name, one word an @ can reach that nobody else in its project holds. */
const rename = ({ key, name }: RenameInput): AgentFace => {
  const had = drawn().get(key);
  if (!had || had.removed) throw new Refusal("this conversation is no agent, so it has no name to change", 2);
  const seat = Seating.of(key);
  const home = Projects.find(seat?.project);
  const isLead = seat?.role === "PL";
  const held = heldIn(had.project).filter((one) => one.key !== key);
  const lead = isLead ? undefined : home?.lead;
  demandName({ name, others: [...held, ...(lead ? [lead] : [])].map((one) => one.name) });
  if (isLead && home?.lead) Projects.setLead(home.key, { ...home.lead, name });
  const now = { ...had, name, born: had.born ?? had.name };
  Documents.put({ kind: KIND, key, value: now });
  return faceOf(now);
};

// The face stays so the removed agent's old posts keep their author, and only its name goes back to the pool.
const free = (key: string): void => {
  const had = drawn().get(key);
  if (had && !had.removed) Documents.put({ kind: KIND, key, value: { ...had, removed: true } });
};

// The new key holds the name from here on, so the old one stops counting as a second holder.
const carry = ({ from, to }: Moved): void => {
  const all = drawn();
  const had = all.get(from);
  if (had && !all.has(to)) write({ ...had, key: to, removed: false });
  free(from);
};

/** A Project Lead goes by the name its project has for it, also where its face was drawn before the project had one. */
const settleLeads = (): void => {
  const seats = Seating.all();
  for (const one of drawn().values()) {
    const seat = seats.get(one.key);
    const name = seat?.role === "PL" && Projects.find(seat.project)?.lead?.name;
    if (name && name !== one.name) Documents.put({ kind: KIND, key: one.key, value: { ...one, name } });
  }
};

const all = (): Map<string, AgentFace> => {
  const looks = AgentLooks.reader();
  return new Map([...drawn()].map(([key, one]) => [key, faceOf(one, looks)]));
};

const lineOf = (key: string): Drawn => {
  const had = drawn().get(key);
  if (had) return had;
  throw new Refusal(`no agent has the key ${key}`, 2);
};

const bornAs = (key: string, role?: Role): Sight => {
  const { born, name } = lineOf(key);
  return AgentLooks.bornAs(born ?? name, role);
};

const seenAs = (key: string, role?: Role): Sight => sightOf(lineOf(key), role);

const restyle = ({ key, eyes, shape }: Restyle): void => {
  const own = LookParts.isHead(shape) ? { head: shape } : { shape };
  Documents.put({ kind: KIND, key, value: { ...lineOf(key), eyes, ...own } });
};

const nameOf = (key: string): string => Documents.get({ kind: KIND, key, schema: Line })?.name ?? key;

const names = (): Record<string, string> => Object.fromEntries([...drawn()].map(([key, { name }]) => [key, name]));

export const Faces = {
  KIND,
  all,
  bornAs,
  carry,
  demandName,
  draw,
  free,
  headsBeside,
  heldIn,
  nameOf,
  names,
  rename,
  restyle,
  seenAs,
  settleHeads,
  settleLeads,
};
