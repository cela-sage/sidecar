import type { ConfigRow, ConfigValue } from "~~/shared/types/conversation/config";
import { OwnerAsks } from "~~/shared/utils/owner";

export interface ConfigGroup {
  title: string;
  rows: ConfigRow[];
}

const GROUPS: { title: string; keys: string[] }[] = [
  {
    title: "Model and permissions",
    keys: ["model", "permissionMode", "outputStyle", "language", "useAutoModeDuringPlan"],
  },
  {
    title: "Conversation",
    keys: [
      "autoCompact",
      "idleCompaction",
      "autoContinueAtUsageLimit",
      "switchModelsOnFlag",
      "thinking",
      "promptSuggestionEnabled",
      "recap",
      "checkpoints",
      "askUserQuestionTimeout",
      "dialogExpiry",
    ],
  },
  {
    title: "Agents and workflows",
    keys: [
      "workflows",
      "workflowKeywordTriggerEnabled",
      "workflowSizeGuideline",
      "worktreeBaseRef",
      "artifacts",
      "defaultToAgentsView",
    ],
  },
  {
    title: "Display",
    keys: [
      "theme",
      "reduceMotion",
      "tips",
      "verbose",
      "turnDuration",
      "timeFormat",
      "prStatus",
      "progressBar",
      "autoScroll",
      "leftArrowOpensAgents",
      "notifChannel",
    ],
  },
  { title: "Editing", keys: ["editor", "gitignore", "copyFullResponse", "copyOnSelect", "externalEditorContext"] },
  {
    title: "Connections",
    keys: [
      "autoConnectIde",
      "chrome",
      "apiKey",
      "autoUpdatesChannel",
      "feedbackDrafts",
      "sidecar.url",
      "cc-plugin-agents-md.instructionFiles",
    ],
  },
];

// What a fresh config folder listed on 2.1.317. A row missing here never reads as changed, and Model reads the running session.
const DEFAULTS: Partial<Record<string, ConfigValue>> = {
  permissionMode: "default",
  outputStyle: "default",
  language: "Default (English)",
  useAutoModeDuringPlan: true,
  autoCompact: true,
  idleCompaction: true,
  autoContinueAtUsageLimit: true,
  switchModelsOnFlag: "Switch automatically",
  thinking: true,
  recap: true,
  checkpoints: true,
  askUserQuestionTimeout: "never",
  dialogExpiry: "default",
  workflows: true,
  workflowKeywordTriggerEnabled: true,
  workflowSizeGuideline: "medium",
  worktreeBaseRef: "fresh",
  defaultToAgentsView: false,
  theme: "dark",
  reduceMotion: false,
  tips: true,
  verbose: false,
  turnDuration: true,
  timeFormat: "auto",
  prStatus: true,
  progressBar: true,
  autoScroll: true,
  leftArrowOpensAgents: true,
  notifChannel: "auto",
  editor: "normal",
  gitignore: true,
  copyFullResponse: false,
  copyOnSelect: true,
  externalEditorContext: false,
  autoConnectIde: false,
  chrome: false,
  "sidecar.url": "http://sidecar.localhost:4747",
  "cc-plugin-agents-md.instructionFiles": "claude-md-or-agents-md",
};

// The list shows it by a name the row does not take.
const WRITES_AS: Partial<Record<string, ConfigValue>> = { language: "" };

const grouped = (rows: ConfigRow[]): ConfigGroup[] => {
  const ours = GROUPS.map(({ title, keys }) => ({
    title,
    rows: keys.flatMap((key) => rows.filter((row) => row.key === key)),
  }));
  const placed = new Set(ours.flatMap((group) => group.rows));
  return [...ours, { title: "Other", rows: rows.filter((row) => !placed.has(row)) }].filter((one) => one.rows.length);
};

const matches = ({ label, key }: ConfigRow, query: string): boolean => {
  const needle = query.trim().toLowerCase();
  return label.toLowerCase().includes(needle) || key.toLowerCase().includes(needle);
};

const isChanged = ({ key, value }: ConfigRow): boolean =>
  Object.hasOwn(DEFAULTS, key) && String(DEFAULTS[key]) !== String(value);

const resetOf = ({ key, value }: ConfigRow): ConfigValue => WRITES_AS[key] ?? DEFAULTS[key] ?? value;

// Claude Code keeps these for its own panel, whichever value a mod asks for.
const needsPanel = (deny: string): boolean => deny.includes("/config panel");

const saying = (deny: string): string => {
  const refused = OwnerAsks.saying("It stays as it was", deny);
  if (refused) return refused;
  const said = deny.replace(/\.$/, "");
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}. It stays as it was.`;
};

export const SessionConfig = { grouped, isChanged, matches, needsPanel, resetOf, saying };
