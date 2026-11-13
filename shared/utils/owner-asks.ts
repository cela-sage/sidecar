import { ALWAYS_ALLOW } from "../../hooks/always-allow.ts";
import type { PluginAct, PluginScope } from "../types/plugins.ts";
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

export interface PluginChoice {
  act: PluginAct;
  id: string;
  scope?: PluginScope;
}

export interface DismissChoice {
  actor: string;
  title: string;
  count: number;
}

export interface RemoveChoice {
  actor: string;
  name: string;
  place: string;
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

const PLUGIN_VERBS: Partial<Record<PluginAct, string>> = { install: "install", enable: "turn on" };

const plugin = ({ act, id, scope }: PluginChoice): string | undefined => {
  const verb = PLUGIN_VERBS[act];
  if (!verb) return undefined;
  return scope ? `${verb} ${id}, ${PLACE_WORDS[scope]}` : `${verb} ${id}`;
};

const pickedAlways = ({ answers }: CardAnswer): boolean => Object.values(answers).includes(ALWAYS_ALLOW);

// A prompt names what the touch approves, so a card with nothing left to name refuses rather than asking blind.
const isForgotten = (answer: CardAnswer): boolean => pickedAlways(answer) && !answer.questions.length;

const card = (answer: CardAnswer): string | undefined => {
  if (!pickedAlways(answer)) return undefined;
  const always = answer.questions.flatMap((one) => one.options).find(({ label }) => label === ALWAYS_ALLOW);
  if (always?.isSessionOnly) return undefined;
  if (always?.reason) return always.reason;
  const tool = answer.questions.find((one) => one.tool)?.tool;
  return tool ? `allow ${tool.name}: ${tool.input.slice(0, 120)} from now on` : undefined;
};

const saying = (lead: string, why: string): string | undefined =>
  why.startsWith("because ") ? `${lead}, ${why}.` : undefined;

const goes = (count: number, noun: string): string => {
  if (!count) return `, which has no ${noun}s`;
  return count === 1 ? ` and remove its one ${noun}` : ` and remove its ${count} ${noun}s`;
};

const teamDismissed = ({ actor, title, count }: DismissChoice): string =>
  `let ${actor} dismiss ${title}${goes(count, "conversation")}`;

const domainDismissed = ({ actor, title, count }: DismissChoice): string =>
  `let ${actor} dismiss the domain ${title}${goes(count, "lead")}`;

const agentRemoved = ({ actor, name, place }: RemoveChoice): string => `let ${actor} remove ${name} from ${place}`;

export const OwnerAsks = {
  agentRemoved,
  card,
  config,
  domainDismissed,
  isForgotten,
  plugin,
  ruleAdded,
  ruleBack,
  ruleRemoved,
  saying,
  teamDismissed,
};
