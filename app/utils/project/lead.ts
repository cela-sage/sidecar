import type { Lead, Who } from "@cela/design/film";
import type { AgentLook, LookColor, LookHead, LookShape } from "~~/shared/types/look";
import { GivenNames } from "~~/shared/utils/conversation/given-name";
import { LookParts, Palette, ReadyLeads, type Drawing, type Outfit } from "~~/shared/utils/look";
import type { DraftDomain } from "./draft";

export interface DraftLead {
  color: LookColor;
  name: string;
}

export interface LeadPick {
  domain: string;
  taken: DraftLead[];
}

const pick = ({ domain, taken }: LeadPick): DraftLead => {
  const free = GivenNames.forLead(domain, new Set(taken.map(({ name }) => name.toLowerCase())));
  const wanted = ReadyLeads.of(domain)?.color;
  return {
    color: Palette.free({ taken: taken.map(({ color }) => color), ...filled({ wanted }) }),
    name: free[Math.floor(Math.random() * free.length)] ?? "",
  };
};

const headOf = (id: string, all: DraftDomain[]): LookHead | undefined => {
  const taken = new Set<LookShape>();
  for (const one of all) {
    const [head] = LookParts.headsFrom(window.InkAvatar.look(one.lead, "lead").shape, taken);
    if (one.id === id) return head;
    if (head) taken.add(head);
  }
};

const readyFor = ({ id, name }: DraftDomain, all: DraftDomain[]): Drawing | undefined => {
  const ready = ReadyLeads.of(name);
  const first = all.find((one) => ReadyLeads.of(one.name) === ready);
  return ready && (!first || first.id === id) ? ReadyLeads.drawingOf(ready) : undefined;
};

const isDressed = ({ name, outfit }: DraftDomain): boolean => outfit?.name === name;

const isBare = (domain: DraftDomain, all: DraftDomain[]): boolean => !isDressed(domain) && !readyFor(domain, all);

const outfitOf = (domain: DraftDomain, all: DraftDomain[]): Outfit | undefined => {
  const { outfit } = domain;
  if (!outfit || (!isDressed(domain) && readyFor(domain, all))) return undefined;
  return { drawn: outfit.drawn, worn: outfit.worn };
};

const wardrobeOf = (domain: DraftDomain, all: DraftDomain[]): Partial<Outfit> => {
  const ready = readyFor(domain, all);
  return outfitOf(domain, all) ?? (ready ? { drawn: [ready], worn: ready } : {});
};

const lookOf = (domain: DraftDomain, all: DraftDomain[]): AgentLook => {
  const { color, id } = domain;
  const wear = wardrobeOf(domain, all).worn?.wear;
  return { color, eyes: ReadyLeads.eyesOn(wear), shape: headOf(id, all), ...filled({ wear }) };
};

const whoOf = (domain: DraftDomain, all: DraftDomain[]): Who => ({
  name: domain.lead,
  rank: "lead",
  ...lookOf(domain, all),
});

const sample = (name: string, members: string[]): Lead => {
  const lead = ReadyLeads.demand(name);
  const { color, wear } = lead;
  return {
    members: members.map((one) => ({ color, name: one })),
    name,
    who: { color, eyes: ReadyLeads.eyesOn(wear), name: lead.name, rank: "lead", wear },
  };
};

export const DraftLeads = { isBare, lookOf, outfitOf, pick, sample, wardrobeOf, whoOf };
