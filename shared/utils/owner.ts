import { ALWAYS_ALLOW } from "../../hooks/permission/always-allow.ts";
import type { DismissKind } from "../types/asks.ts";
import type { PluginAct, PluginScope } from "../types/conversation/plugin.ts";
import type { Question } from "../types/question.ts";
import type { AgentAct } from "../types/conversation/status.ts";
import { AgentActs } from "./agent-acts.ts";
import { Count } from "./count.ts";
import { andList } from "./text.ts";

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

export interface ActChoice {
  actor: string;
  seat?: string;
  act: AgentAct;
  name: string;
  why?: string;
  model?: string;
  effort?: string;
}

export interface DismissChoice {
  actor: string;
  kind: DismissKind;
  names: string[];
  count: number;
  place?: string;
}

export interface CleanChoice {
  actor: string;
  names: string[];
  bytes: number;
  why?: string;
}

const PLURALS: Record<DismissKind, string> = {
  team: "teams",
  domain: "domains",
  agent: "conversations",
  project: "projects",
};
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
  "sidecar.url": (value) => `change Sidecar's URL to ${String(value)}`,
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

const namesOf = (kind: DismissKind, names: string[]): string =>
  names.length > 3 ? `${names.length} ${PLURALS[kind]}` : andList(names);

const goes = ({ names, count, kind }: Omit<DismissChoice, "actor" | "place">): string => {
  const noun = kind === "domain" ? "lead" : "conversation";
  const isMany = names.length > 1;
  if (!count) return `, which ${isMany ? "have" : "has"} no ${noun}s`;
  const what = count === 1 ? `one ${noun}` : `${count} ${noun}s`;
  return isMany ? `, and remove their ${what}` : ` and remove its ${what}`;
};

const dismissed = ({ actor, kind, names, count, place }: DismissChoice): string => {
  const listed = namesOf(kind, names);
  if (kind === "agent") return `let ${actor} remove ${listed}${place ? ` from ${place}` : ""}`;
  if (kind === "project") return `let ${actor} remove the project ${listed}${goes({ kind, names, count })}`;
  const what = kind === "domain" && names.length <= 3 ? `the domain${names.length > 1 ? "s" : ""} ${listed}` : listed;
  return `let ${actor} dismiss ${what}${goes({ kind, names, count })}`;
};

const cleaned = ({ actor, names, bytes, why }: CleanChoice): string => {
  const whose = names.length > 3 ? `${names.length} sleeping agents` : andList(names);
  const size = bytes ? `, up to ${Count.gigabytes(bytes)}` : "";
  return `let ${actor} delete the files of ${whose}${size}, and keep the agents and their chats${why ? `: ${why}` : ""}`;
};

const acted = ({ actor, seat, act, name, why, model, effort }: ActChoice): string => {
  const tier = `${model ? ` on ${model}` : ""}${effort ? ` at ${effort} effort` : ""}`;
  return `let ${seat ? `${actor}, ${seat},` : actor} ${AgentActs[act].ask(name)}${tier}${why ? `: ${why}` : ""}`;
};

export const OwnerAsks = {
  acted,
  card,
  cleaned,
  config,
  dismissed,
  isForgotten,
  plugin,
  ruleAdded,
  ruleBack,
  ruleRemoved,
  saying,
};
