import { ModelIds } from "./model.ts";

export interface SessionEffort {
  id: string;
  name: string;
  note?: string;
}

const EFFORTS: SessionEffort[] = [
  { id: "low", name: "Low" },
  { id: "medium", name: "Medium" },
  { id: "high", name: "High" },
  { id: "xhigh", name: "Extra high" },
  { id: "max", name: "Max", note: "Deepest reasoning" },
];

const NO_EFFORT = "claude-haiku-4-5";
const LACKS = { model: "claude-sonnet-4-6", level: "xhigh", runsAs: "high" };

const nameOf = (id: string): string => ModelIds.nameOf(id);

const effortOf = (id: string): SessionEffort | undefined => EFFORTS.find((one) => one.id === id);

const takesEffort = (model?: string): boolean => model !== NO_EFFORT;

const lacks = (level: string, model?: string): boolean =>
  !takesEffort(model) || (model === LACKS.model && level === LACKS.level);

const noteOf = ({ id, note }: SessionEffort, model?: string): string | undefined => {
  if (!takesEffort(model)) return undefined;
  return lacks(id, model) ? `Runs as High on ${nameOf(LACKS.model)}` : note;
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
  noteOf,
  takesEffort,
};
