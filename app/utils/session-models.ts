export interface SessionModel {
  id: string;
  name: string;
  about?: string;
}

export interface ModelFamily {
  family: string;
  models: SessionModel[];
}

const CURRENT: SessionModel[] = [
  { id: "claude-fable-5-1", name: "Fable 5.1", about: "The most capable, slower" },
  { id: "claude-opus-5-5", name: "Opus 5.5", about: "Hard, long tasks · default" },
  { id: "claude-sonnet-5-5", name: "Sonnet 5.5", about: "Fast, for everyday work" },
  { id: "claude-haiku-5-5", name: "Haiku 5.5", about: "Fastest, for quick edits" },
];

const OLDER: ModelFamily[] = [
  { family: "Fable", models: [{ id: "claude-fable-5", name: "Fable 5" }] },
  {
    family: "Opus",
    models: [
      { id: "claude-opus-5", name: "Opus 5" },
      { id: "claude-opus-4-8", name: "Opus 4.8" },
      { id: "claude-opus-4-7", name: "Opus 4.7" },
    ],
  },
  {
    family: "Sonnet",
    models: [
      { id: "claude-sonnet-5", name: "Sonnet 5" },
      { id: "claude-sonnet-4-6", name: "Sonnet 4.6" },
    ],
  },
  { family: "Haiku", models: [{ id: "claude-haiku-4-5", name: "Haiku 4.5" }] },
];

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

const olderOnes = OLDER.flatMap((one) => one.models);
const known = new Map([...CURRENT, ...olderOnes].map((one) => [one.id, one.name]));

const nameOf = (id: string): string => known.get(id) ?? id;

const effortOf = (id: string): SessionEffort | undefined => EFFORTS.find((one) => one.id === id);

const isOlder = (model?: string): boolean => olderOnes.some((one) => one.id === model);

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

// Measured on 2.1.317: Claude Code warns of the re-read on every older model that takes effort, and on no 5.5 or 5.1.
const rereadsOnLevel = (model?: string): boolean => isOlder(model) && takesEffort(model);

export const SessionModels = {
  current: CURRENT,
  efforts: EFFORTS,
  effortOf,
  isOlder,
  lacks,
  levelOn,
  nameOf,
  older: OLDER,
  rereadsOnLevel,
  takesEffort,
  tipOf,
};
