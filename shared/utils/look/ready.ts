import type { LookColor, LookEyes } from "../../types/look.ts";
import { Workstreams } from "../workstream/name.ts";
import type { Drawing } from "./outfit.ts";

export interface ReadyLead {
  domain: string;
  also: string[];
  name: string;
  color: LookColor;
  eyes: LookEyes;
  wear: string;
}

const LEADS: ReadyLead[] = [
  { domain: "Operations", also: ["Ops"], name: "Otto", color: "amber", eyes: "round", wear: "clipboard" },
  { domain: "Marketing", also: ["Growth", "Brand"], name: "Blair", color: "pink", eyes: "tall", wear: "megaphone" },
  {
    domain: "Engineering",
    also: ["Development", "Software", "Software Engineering"],
    name: "Wren",
    color: "sky",
    eyes: "half",
    wear: "hard-hat",
  },
  {
    domain: "Infrastructure",
    also: ["DevOps", "Infra", "Platform"],
    name: "Watson",
    color: "cobalt",
    eyes: "square",
    wear: "plug",
  },
  { domain: "Product", also: ["Product Management"], name: "Pax", color: "orchid", eyes: "specs", wear: "parcel" },
  { domain: "Research", also: ["User Research"], name: "Finn", color: "mint", eyes: "bead", wear: "lens" },
  { domain: "Data", also: ["Analytics", "Data Science"], name: "Graham", color: "lime", eyes: "kind", wear: "bars" },
  { domain: "Sales", also: ["Revenue"], name: "Byron", color: "lemon", eyes: "tall", wear: "tag" },
  {
    domain: "Customer Success",
    also: ["Customer Service", "Customer Support", "Support"],
    name: "Belle",
    color: "clay",
    eyes: "round",
    wear: "headset",
  },
  {
    domain: "Finance",
    also: ["Accounting", "Billing", "Payments"],
    name: "Bill",
    color: "teal",
    eyes: "half",
    wear: "money-bag",
  },
  {
    domain: "Legal",
    also: ["Compliance", "Legal and Compliance"],
    name: "Sue",
    color: "iris",
    eyes: "specs",
    wear: "scales",
  },
  { domain: "Design", also: ["Product Design", "UX"], name: "Drew", color: "violet", eyes: "round", wear: "beret" },
  {
    domain: "Applied AI",
    also: ["AI", "Machine Learning", "ML"],
    name: "Chip",
    color: "orchid",
    eyes: "band",
    wear: "chip",
  },
  { domain: "Security", also: ["Trust and Safety"], name: "Lachlan", color: "cobalt", eyes: "keen", wear: "padlock" },
  { domain: "Studies", also: ["Education", "School"], name: "Paige", color: "iris", eyes: "bead", wear: "cap" },
  { domain: "Career", also: ["Job Search"], name: "Casey", color: "clay", eyes: "square", wear: "briefcase" },
  {
    domain: "Money",
    also: ["Budget", "Personal Finance"],
    name: "Penny",
    color: "lime",
    eyes: "tall",
    wear: "piggy-bank",
  },
  { domain: "Health", also: ["Fitness", "Wellness"], name: "Hart", color: "pink", eyes: "round", wear: "heart" },
  { domain: "Home", also: ["Household"], name: "Rufus", color: "amber", eyes: "half", wear: "house" },
  { domain: "Travel", also: ["Trips"], name: "Miles", color: "sky", eyes: "kind", wear: "suitcase" },
  { domain: "Writing", also: ["Content", "Editorial"], name: "Quinn", color: "mint", eyes: "specs", wear: "pencil" },
];

const named = new Map(LEADS.map((one) => [one.name, one]));
const homed = new Map(
  LEADS.flatMap((one) => [one.domain, ...one.also].map((domain) => [Workstreams.slugOf(domain), one] as const)),
);

const of = (domain: string): ReadyLead | undefined => homed.get(Workstreams.slugOf(domain));

const demand = (domain: string): ReadyLead => {
  const lead = of(domain);
  if (!lead) throw new Error(`no ready lead for ${domain}`);
  return lead;
};

/** What it wears, beside the drawings that Sprout makes. */
const drawingOf = ({ wear }: ReadyLead): Drawing => ({ id: wear, object: wear.replaceAll("-", " "), wear });

const eyesOf = (name: string): LookEyes | undefined => named.get(name)?.eyes;

const NAMES = [...named.keys()];

export const ReadyLeads = { NAMES, demand, drawingOf, eyesOf, of };
