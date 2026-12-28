import type { Node } from "comark";
import type { Seat } from "../../types/conversation/status.ts";
import type { Role } from "../../types/workstream/state.ts";
import { MarkdownTree } from "../markdown/tree.ts";
import { Seated } from "../seated.ts";
import type { PressCard } from "./card.ts";
import { PressNodes } from "./node.ts";
import { filled } from "../filled.ts";

export interface PressPlace {
  kind: "agent" | "team" | "domain";
  project?: string;
  domain?: string;
}

export interface PressSeats {
  author?: Seat;
  placeOf: (to: string) => PressPlace | undefined;
  teams: ReadonlyMap<string, string>;
}

export interface PressWriteCheck extends PressSeats {
  card: PressCard;
}

interface RouteCheck extends PressSeats {
  to?: string;
  hasRows: boolean;
}

const LEADS: readonly Role[] = ["DL", "AL"];

const mayRoute = ({ author, to, hasRows, placeOf, teams }: RouteCheck): boolean => {
  if (author?.role === "PL") return true;
  if (!author?.role || !LEADS.includes(author.role) || hasRows || !to) return false;
  const place = placeOf(to);
  const home = Seated.domainOf(author, teams)?.toLowerCase();
  return !!place && place.kind !== "domain" && place.project === author.project && place.domain?.toLowerCase() === home;
};

const mayWrite = ({ card, ...seats }: PressWriteCheck): boolean =>
  card.kind !== "route-ask" || mayRoute({ ...seats, hasRows: !!card.rows.length, ...filled({ to: card.to }) });

// A lead's card that names a place outside its domain draws as written, so the gate runs on the raw tree that still holds the source.
const gate = (nodes: Node[], seats: PressSeats): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (!PressNodes.isElement(node)) return [node];
    const [tag, attrs, ...children] = node;
    if (tag !== "route-ask") return [[tag, attrs, ...gate(children, seats)]];
    const to = typeof attrs.to === "string" ? attrs.to : undefined;
    const hasRows = children.some((one) => PressNodes.isNamed(one, "route"));
    return mayRoute({ ...seats, hasRows, ...filled({ to }) }) ? [node] : MarkdownTree.fallbackOf(node);
  });

export const PressGates = { gate, mayWrite };
