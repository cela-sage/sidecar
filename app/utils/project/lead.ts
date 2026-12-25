import type { Lead, Who } from "@cela/design/film";
import type { AgentLook, LookColor, LookHead, LookShape } from "~~/shared/types/look";
import { GivenNames } from "~~/shared/utils/conversation/given-name";
import { LookParts, Palette, ReadyLeads } from "~~/shared/utils/look";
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

/** The plain head this lead has until its drawing is there, which no other lead of the project shares. */
const headOf = (id: string, all: DraftDomain[]): LookHead | undefined => {
  const taken = new Set<LookShape>();
  for (const one of all) {
    const [head] = LookParts.headsFrom(window.InkAvatar.look(one.lead, "lead").shape, taken);
    if (one.id === id) return head;
    if (head) taken.add(head);
  }
};

const lookOf = ({ color, id, lead, name }: DraftDomain, all: DraftDomain[]): AgentLook => {
  const [ready, eyes] = [ReadyLeads.of(name), ReadyLeads.eyesOf(lead)];
  const first = all.find((one) => ReadyLeads.of(one.name) === ready);
  const wear = !first || first.id === id ? ready?.wear : undefined;
  return { color, shape: headOf(id, all), ...filled({ eyes, wear }) };
};

const whoOf = (domain: DraftDomain, all: DraftDomain[]): Who => ({
  name: domain.lead,
  rank: "lead",
  ...lookOf(domain, all),
});

const sample = (name: string, members: string[]): Lead => {
  const lead = ReadyLeads.demand(name);
  const { color, eyes, wear } = lead;
  return {
    members: members.map((one) => ({ color, name: one })),
    name,
    who: { color, eyes, name: lead.name, rank: "lead", wear },
  };
};

export const DraftLeads = { lookOf, pick, sample, whoOf };
