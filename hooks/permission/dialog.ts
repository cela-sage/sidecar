import type { PermissionRequestDecision } from "claude-code";

import { ALWAYS_ALLOW } from "./always-allow";
import type { Answers } from "../question/race";

type Rule = NonNullable<Extract<PermissionRequestDecision, { behavior: "allow" }>["updatedPermissions"]>[number];

export interface Request {
  tool_name: string;
  tool_input: unknown;
  permission_suggestions?: readonly Rule[];
}

export interface Ask {
  question: string;
  header: string;
  closed: true;
  tool: { name: string; input: string };
  line?: string;
  options: { label: string; description?: string; isSessionOnly?: true; reason?: string }[];
}

const ONCE = "Allow once";
const NO = "No";
const BRIEF_MAX = 600;
const SHOWN = ["command", "file_path", "notebook_path", "url", "path", "pattern", "query"];

export const OWN_FLOW = new Set(["AskUserQuestion", "ExitPlanMode"]);

const WHERE: Record<Rule["destination"], string> = {
  userSettings: "your user settings",
  projectSettings: "the project settings",
  localSettings: "your local settings",
  session: "this session",
  cliArg: "this run",
};

const namedOf = (input: unknown): string | undefined => {
  const fields: Record<string, unknown> = typeof input === "object" && input ? { ...input } : {};
  const named = SHOWN.map((key) => fields[key]).find((value) => typeof value === "string" && value);
  return typeof named === "string" ? named : undefined;
};

// The card reads the input whole, where the question line keeps its cut.
const inputOf = (input: unknown): string => namedOf(input) ?? JSON.stringify(input, undefined, 2) ?? "";

const briefOf = (input: unknown): string => (namedOf(input) ?? JSON.stringify(input) ?? "").slice(0, BRIEF_MAX);

const lineOf = (one: Rule): string => {
  const where = WHERE[one.destination];
  if (one.type === "addRules" && one.behavior === "allow") {
    const rules = one.rules.map(({ toolName, ruleContent }) =>
      ruleContent ? `${toolName}(${ruleContent})` : toolName,
    );
    return `Allows ${rules.join(", ")} in ${where}`;
  }
  if (one.type === "setMode") return `Switches to ${one.mode} in ${where}`;
  if (one.type === "addDirectories") return `Adds ${one.directories.join(", ")} in ${where}`;
  return `Changes ${where}`;
};

const reasonOf =
  ({ tool_name, tool_input }: Request) =>
  (one: Rule): string => {
    const where = WHERE[one.destination];
    if (one.type === "addRules" && one.behavior === "allow") {
      const rules = one.rules.map(({ toolName, ruleContent }) =>
        ruleContent ? `${toolName}(${ruleContent})` : toolName,
      );
      return `add ${rules.join(", ")} to Allow, in ${where}`;
    }
    if (one.type === "setMode") return `switch to ${one.mode} in ${where}`;
    if (one.type === "addDirectories") return `add ${one.directories.join(", ")} to your working folders, in ${where}`;
    return `allow ${tool_name}: ${briefOf(tool_input).slice(0, 120)} from now on`;
  };

const staysInSession = ({ destination }: Rule): boolean => destination === "session" || destination === "cliArg";

const askOf = ({ tool_name, tool_input, permission_suggestions = [] }: Request, line?: string): Ask => {
  const brief = briefOf(tool_input);
  return {
    header: tool_name,
    question: brief ? `Allow ${tool_name}: ${brief}?` : `Allow ${tool_name}?`,
    closed: true,
    tool: { name: tool_name, input: inputOf(tool_input) },
    ...(line ? { line } : {}),
    options: [
      { label: ONCE, description: line ? "Runs it now, with no classifier" : "Just this call" },
      ...(permission_suggestions.length
        ? [
            {
              label: ALWAYS_ALLOW,
              ...(permission_suggestions.every(staysInSession)
                ? { description: permission_suggestions.map(lineOf).join(". "), isSessionOnly: true as const }
                : {
                    description: `${permission_suggestions.map(lineOf).join(". ")}, and asks for your fingerprint`,
                    reason: permission_suggestions
                      .filter((one) => !staysInSession(one))
                      .map(reasonOf({ tool_name, tool_input }))
                      .join(" and "),
                  }),
            },
          ]
        : []),
      { label: NO },
    ],
  };
};

// Anything but a recognised allow denies, so a stray answer never lets a tool run.
const decide = ({ permission_suggestions }: Request, answers: Answers): PermissionRequestDecision => {
  const [pick] = Object.values(answers);
  if (pick === ONCE) return { behavior: "allow" };
  if (pick === ALWAYS_ALLOW && permission_suggestions?.length) {
    return { behavior: "allow", updatedPermissions: [...permission_suggestions] };
  }
  return { behavior: "deny", message: "Denied from Sidecar" };
};

interface Waiting {
  key: string;
  settle: () => void;
}

const waiting: Waiting[] = [];

const keyOf = ({ tool_name, tool_input }: Request): string => `${tool_name} ${JSON.stringify(tool_input)}`;

// A Yes in the terminal leaves the hook running, and the tool's own result is the only sign of it.
const wait = (request: Request, settle: () => void): (() => void) => {
  const one = { key: keyOf(request), settle };
  waiting.push(one);
  return () => {
    const at = waiting.indexOf(one);
    if (at >= 0) waiting.splice(at, 1);
  };
};

const ran = (request: Request): void => {
  const at = waiting.findIndex((one) => one.key === keyOf(request));
  if (at >= 0) waiting.splice(at, 1)[0]?.settle();
};

const turnEnded = (): void => {
  for (const one of waiting.splice(0)) one.settle();
};

export const Permission = { askOf, decide, ran, turnEnded, wait };
