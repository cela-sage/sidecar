import type { LookColor, LookEyes } from "../../types/look.ts";
import { Workstreams } from "../workstream/name.ts";
import type { Drawing } from "./outfit.ts";

export interface ReadyLead {
  domain: string;
  also: string[];
  name: string;
  color: LookColor;
  /** The plant that does what the job does, by its name in Ink. */
  wear: string;
}

const LEADS: ReadyLead[] = [
  { domain: "Operations", also: ["Ops"], name: "Otto", color: "lime", wear: "grapes" },
  { domain: "Marketing", also: ["Growth", "Brand"], name: "Blair", color: "pink", wear: "tulip" },
  {
    domain: "Engineering",
    also: ["Development", "Software", "Software Engineering"],
    name: "Wren",
    color: "sky",
    wear: "cactus",
  },
  {
    domain: "Infrastructure",
    also: ["DevOps", "Infra", "Platform"],
    name: "Watson",
    color: "cobalt",
    wear: "tree",
  },
  { domain: "Product", also: ["Product Management"], name: "Pax", color: "orchid", wear: "mushroom" },
  { domain: "Research", also: ["User Research"], name: "Finn", color: "mint", wear: "acorn" },
  { domain: "Data", also: ["Analytics", "Data Science"], name: "Graham", color: "amber", wear: "corn" },
  { domain: "Sales", also: ["Revenue"], name: "Byron", color: "lemon", wear: "sunflower" },
  {
    domain: "Customer Success",
    also: ["Customer Service", "Customer Support", "Support"],
    name: "Belle",
    color: "clay",
    wear: "radish",
  },
  {
    domain: "Finance",
    also: ["Accounting", "Billing", "Payments"],
    name: "Bill",
    color: "teal",
    wear: "pumpkin",
  },
  {
    domain: "Legal",
    also: ["Compliance", "Legal and Compliance"],
    name: "Sue",
    color: "iris",
    wear: "fir",
  },
  { domain: "Design", also: ["Product Design", "UX"], name: "Drew", color: "violet", wear: "pear" },
  {
    domain: "Applied AI",
    also: ["AI", "Machine Learning", "ML"],
    name: "Chip",
    color: "orchid",
    wear: "onion",
  },
  { domain: "Security", also: ["Trust and Safety"], name: "Lachlan", color: "cobalt", wear: "artichoke" },
  { domain: "Studies", also: ["Education", "School"], name: "Paige", color: "iris", wear: "blueberry" },
  { domain: "Career", also: ["Job Search"], name: "Casey", color: "lime", wear: "clover" },
  {
    domain: "Money",
    also: ["Budget", "Personal Finance"],
    name: "Penny",
    color: "clay",
    wear: "chestnut",
  },
  { domain: "Health", also: ["Fitness", "Wellness"], name: "Hart", color: "pink", wear: "strawberry" },
  { domain: "Home", also: ["Household"], name: "Rufus", color: "mint", wear: "houseplant" },
  { domain: "Travel", also: ["Trips"], name: "Miles", color: "sky", wear: "pineapple" },
  { domain: "Writing", also: ["Content", "Editorial"], name: "Quinn", color: "amber", wear: "carrot" },
];

const homed = new Map(
  LEADS.flatMap((one) => [one.domain, ...one.also].map((domain) => [Workstreams.slugOf(domain), one] as const)),
);

const of = (domain: string): ReadyLead | undefined => homed.get(Workstreams.slugOf(domain));

const demand = (domain: string): ReadyLead => {
  const lead = of(domain);
  if (!lead) throw new Error(`no ready lead for ${domain}`);
  return lead;
};

/** Its plant, beside the ones that Sprout draws. */
const drawingOf = ({ wear }: ReadyLead): Drawing => ({ id: wear, object: wear.replaceAll("-", " "), wear });

const TALL = new Set(["strawberry", "tulip"]);

/** A Domain Lead's eyes are wide open, and tall on the two plants that are drawn for it. */
const eyesOn = (wear = ""): LookEyes => (TALL.has(wear) ? "tall" : "round");

const NAMES = LEADS.map(({ name }) => name);

export const ReadyLeads = { NAMES, demand, drawingOf, eyesOn, of };
