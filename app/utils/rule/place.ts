import type { RuleTaker } from "@cela/design";
import type { OrgConversation, OrgDomain, OrgTree } from "~/utils/org";
import type { RuleAddress } from "~~/lib/rule/store";
import type { Role } from "~~/shared/types/workstream/state";
import { faceOf } from "../face.ts";

export interface RuleLevel {
  address: RuleAddress;
  name: string;
}

export interface RulePlace {
  /** Who the rules are of, and nobody while the seat is empty or the level is a whole project. */
  lead?: OrgConversation;
  /** The project first, then down to the level itself. */
  levels: RuleLevel[];
  name: string;
  slug?: string;
  takers: RuleTaker[];
}

interface Held {
  leads: OrgConversation[];
  role: Role;
  title: string;
}

const leadOf = ({ leads, role }: Pick<Held, "leads" | "role">): OrgConversation | undefined =>
  leads.find((one) => one.role === role);

const takerOf = (held: Held): RuleTaker => {
  const { born, name } = leadOf(held)?.agent ?? {};
  const { role, title } = held;
  return { agent: faceOf({ name: name ?? title, born, role }), id: title, ...(name ? { detail: title } : {}) };
};

const isIn = ({ teams, word }: OrgDomain, { domain, team }: RuleAddress): boolean =>
  team ? teams.some(({ meta }) => meta.slug === team) : word === domain;

const of = (tree: OrgTree, address: RuleAddress): RulePlace => {
  const { project: key } = address;
  const group = tree.projects.find(({ project }) => project.key === key);
  const domains = group?.domains ?? [];
  const home = domains.find((one) => isIn(one, address));
  const team = home?.teams.find(({ meta }) => meta.slug === address.team);
  const top = { address: { project: key }, name: group?.project.name ?? key };
  if (!home) return { levels: [top], name: top.name, takers: [] };

  const others = domains.filter((one) => one !== home);
  const beside = team ? home.teams.filter((one) => one !== team) : [];
  const takers = [
    ...beside.map(({ leads, meta }) => takerOf({ leads, role: "AL", title: meta.title })),
    ...others.map(({ leads, meta }) => takerOf({ leads, role: "DL", title: meta.title })),
  ];
  const domain = { address: { domain: home.word, project: key }, name: home.meta.title };
  const levels = [top, domain, ...(team ? [{ address, name: team.meta.title }] : [])];
  const lead = leadOf(team ? { leads: team.leads, role: "AL" } : { leads: home.leads, role: "DL" });
  const { slug, title: name } = (team ?? home).meta;
  return { ...(lead ? { lead } : {}), levels, name, slug, takers };
};

export const RulePlaces = { of };
