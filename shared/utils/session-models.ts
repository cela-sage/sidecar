import { ModelIds } from "./model-ids.ts";

export interface SessionEffort {
  id: string;
  short: string;
  name: string;
  tip: string;
}

const EFFORTS: SessionEffort[] = [
  { id: "low", short: "Low", name: "Low", tip: "Low" },
  { id: "medium", short: "Med", name: "Medium", tip: "Medium" },
  { id: "high", short: "High", name: "High", tip: "High" },
  { id: "xhigh", short: "XHigh", name: "Extra high", tip: "Extra high" },
  { id: "max", short: "Max", name: "Max", tip: "Max · deepest reasoning, on supported models" },
];

const NO_EFFORT = "claude-haiku-4-5";
const LACKS = { model: "claude-sonnet-4-6", level: "xhigh", runsAs: "high" };

const nameOf = (id: string): string => ModelIds.nameOf(id);

const effortOf = (id: string): SessionEffort | undefined => EFFORTS.find((one) => one.id === id);

const takesEffort = (model?: string): boolean => model !== NO_EFFORT;

const lacks = (level: string, model?: string): boolean =>
  !takesEffort(model) || (model === LACKS.model && level === LACKS.level);

const tipOf = ({ id, tip }: SessionEffort, model?: string): string => {
  if (!takesEffort(model)) return `${nameOf(NO_EFFORT)} takes no effort`;
  return lacks(id, model) ? `Runs as High on ${nameOf(LACKS.model)}` : tip;
};

// Claude Code lowers a level the model lacks without a word, so the pill reads what will run.
const levelOn = (level: string, model?: string): SessionEffort | undefined =>
  takesEffort(model) ? effortOf(lacks(level, model) ? LACKS.runsAs : level) : undefined;

export const SessionModels = {
  efforts: EFFORTS,
  effortOf,
  lacks,
  levelOn,
  nameOf,
  takesEffort,
  tipOf,
};
