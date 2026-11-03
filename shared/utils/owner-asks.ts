import { ALWAYS_ALLOW } from "../../hooks/always-allow.ts";
import type { Question } from "../types/question.ts";

export interface CardAnswer {
  questions: Question[];
  answers: Record<string, string>;
}

export interface RuleChange {
  list: "allow" | "ask" | "deny";
  place: "local" | "project" | "user";
  rule: string;
}

export interface ConfigChoice {
  key: string;
  value: unknown;
}

const LIST_NAMES: Record<RuleChange["list"], string> = { allow: "Allow", ask: "Ask", deny: "Deny" };

const PLACE_WORDS: Record<RuleChange["place"], string> = {
  local: "saved for only you",
  project: "in Project",
  user: "in All projects",
};

const ruleAdded = ({ list, place, rule }: RuleChange): string | undefined =>
  list === "allow" ? `add ${rule} to Allow, ${PLACE_WORDS[place]}` : undefined;

const ruleBack = ({ list, place, rule }: RuleChange): string | undefined =>
  list === "allow" ? `put ${rule} back in Allow, ${PLACE_WORDS[place]}` : undefined;

const ruleRemoved = ({ list, place, rule }: RuleChange): string | undefined =>
  list === "allow" ? undefined : `remove ${rule} from ${LIST_NAMES[list]}, ${PLACE_WORDS[place]}`;

// The mod reads a card's answer from sidecar.url, so a server of someone else's there can answer every card.
const CONFIG: Partial<Record<string, (value: unknown) => string | undefined>> = {
  permissionMode: (value) =>
    ["default", "plan", "dontAsk"].includes(String(value))
      ? undefined
      : `make ${String(value)} your default permission mode for new sessions`,
  useAutoModeDuringPlan: (value) => (value === true ? "turn on Use auto mode during plan" : undefined),
  workflows: (value) => (value === true ? "turn on Dynamic workflows" : undefined),
  "sidecar.url": (value) => `change the Sidecar URL to ${String(value)}`,
};

const config = ({ key, value }: ConfigChoice): string | undefined => CONFIG[key]?.(value);

// Read off the pick and not the card, so a card the server forgot across a restart still asks.
const card = ({ questions, answers }: CardAnswer): string | undefined => {
  if (!Object.values(answers).includes(ALWAYS_ALLOW)) return undefined;
  const always = questions.flatMap((one) => one.options).find(({ label }) => label === ALWAYS_ALLOW);
  if (always?.isSessionOnly) return undefined;
  return always?.reason ?? "allow this from now on";
};

const saying = (lead: string, why: string): string | undefined =>
  why.startsWith("because ") ? `${lead}, ${why}.` : undefined;

export const OwnerAsks = { card, config, ruleAdded, ruleBack, ruleRemoved, saying };
