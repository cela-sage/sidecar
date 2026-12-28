import z from "zod";
import type { Question } from "../../../shared/types/question.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ALWAYS_ALLOW, BlockedWords } from "../../../shared/utils/permission.ts";
import { OpenQuestions, type QuestionAnswers } from "../question/open.ts";
import { BlockedAsk } from "./ask.ts";
import { Blocked } from "./blocked.ts";

const Destination = z.enum(["userSettings", "projectSettings", "localSettings", "session", "cliArg"]);
type Destination = z.infer<typeof Destination>;

const Rules = z.array(z.looseObject({ toolName: z.string(), ruleContent: z.string().optional() }));
const Suggestion = z.discriminatedUnion("type", [
  z.looseObject({
    type: z.enum(["addRules", "replaceRules", "removeRules"]),
    behavior: z.enum(["allow", "ask", "deny"]),
    destination: Destination,
    rules: Rules,
  }),
  z.looseObject({ type: z.literal("setMode"), destination: Destination, mode: z.string() }),
  z.looseObject({
    type: z.enum(["addDirectories", "removeDirectories"]),
    destination: Destination,
    directories: z.array(z.string()),
  }),
]);
type Suggestion = z.infer<typeof Suggestion>;

// A suggestion this version cannot read is not offered, since its card could not say what it allows.
const asked = {
  permission_mode: z.string().optional(),
  permission_suggestions: z
    .array(z.unknown())
    .default([])
    .transform((all) => all.flatMap((one) => Suggestion.safeParse(one).data ?? [])),
  tool_input: z.unknown().optional(),
  tool_name: z.string(),
};
type Request = z.output<z.ZodObject<typeof asked>>;

export interface PermissionAsk {
  key: string;
  ref: string;
  request: Request;
  gone: AbortSignal;
}

type Decision = { behavior: "allow"; updatedPermissions?: Suggestion[] } | { behavior: "deny"; message: string };

type Heard = { kind: "decided"; decision: Decision } | { kind: "waiting" } | { kind: "over" };

const ONCE = "Allow once";
const NO = "No";
const BRIEF_MAX = 600;
const REASON_MAX = 120;
const SHOWN = ["command", "file_path", "notebook_path", "url", "path", "pattern", "query"];
const OWN_FLOW = new Set(["AskUserQuestion", "ExitPlanMode"]);
const OVER: Heard = { kind: "over" };

const WHERE: Record<Destination, string> = {
  userSettings: "your user settings",
  projectSettings: "the project settings",
  localSettings: "your local settings",
  session: "this session",
  cliArg: "this run",
};

const waiting = new Map<string, { key: string; command: string }>();

const namedOf = (input: unknown): string | undefined => {
  const fields: Record<string, unknown> = typeof input === "object" && input ? { ...input } : {};
  const named = SHOWN.map((key) => fields[key]).find((value) => typeof value === "string" && value);
  return typeof named === "string" ? named : undefined;
};

const inputOf = (input: unknown): string => namedOf(input) ?? JSON.stringify(input, undefined, 2) ?? "";

const briefOf = (input: unknown): string => (namedOf(input) ?? JSON.stringify(input) ?? "").slice(0, BRIEF_MAX);

const allowedBy = (one: Suggestion): string | undefined =>
  one.type === "addRules" && one.behavior === "allow"
    ? one.rules.map(({ toolName, ruleContent }) => (ruleContent ? `${toolName}(${ruleContent})` : toolName)).join(", ")
    : undefined;

const lineOf = (one: Suggestion): string => {
  const where = WHERE[one.destination];
  const allowed = allowedBy(one);
  if (allowed) return `Allows ${allowed} in ${where}`;
  if (one.type === "setMode") return `Switches to ${one.mode} in ${where}`;
  if (one.type === "addDirectories") return `Adds ${one.directories.join(", ")} in ${where}`;
  return `Changes ${where}`;
};

const reasonOf =
  ({ tool_name, tool_input }: Request) =>
  (one: Suggestion): string => {
    const where = WHERE[one.destination];
    const allowed = allowedBy(one);
    if (allowed) return `add ${allowed} to Allow, in ${where}`;
    if (one.type === "setMode") return `switch to ${one.mode} in ${where}`;
    if (one.type === "addDirectories") return `add ${one.directories.join(", ")} to your working folders, in ${where}`;
    return `allow ${tool_name}: ${briefOf(tool_input).slice(0, REASON_MAX)} from now on`;
  };

const staysInSession = ({ destination }: Suggestion): boolean => destination === "session" || destination === "cliArg";

const alwaysOf = (request: Request): Question["options"] => {
  const { permission_suggestions: suggested } = request;
  if (!suggested.length) return [];
  const description = suggested.map(lineOf).join(". ");
  if (suggested.every(staysInSession)) return [{ label: ALWAYS_ALLOW, description, isSessionOnly: true }];
  const reason = suggested
    .filter((one) => !staysInSession(one))
    .map(reasonOf(request))
    .join(" and ");
  return [{ label: ALWAYS_ALLOW, description: `${description}, and asks for your fingerprint`, reason }];
};

const questionOf = (request: Request, line?: string): Question => {
  const { tool_name: name, tool_input } = request;
  const brief = briefOf(tool_input);
  return {
    header: name,
    question: brief ? `Allow ${name}: ${brief}?` : `Allow ${name}?`,
    closed: true,
    tool: { name, input: inputOf(tool_input) },
    ...(line ? { line } : {}),
    options: [
      { label: ONCE, description: line ? "Runs it now, with no classifier" : "Just this call" },
      ...alwaysOf(request),
      { label: NO },
    ],
  };
};

// Anything but a recognised allow denies, so a stray answer never lets a tool run.
const decide = ({ permission_suggestions: suggested }: Request, answers: QuestionAnswers): Decision => {
  const [pick] = Object.values(answers);
  if (pick === ONCE) return { behavior: "allow" };
  if (pick === ALWAYS_ALLOW && suggested.length) return { behavior: "allow", updatedPermissions: suggested };
  return { behavior: "deny", message: "Denied from Sidecar" };
};

const open = async ({ key, ref, request }: Omit<PermissionAsk, "gone">): Promise<void> => {
  const { permission_mode: mode, tool_name, tool_input } = request;
  const command = BlockedWords.callOf(tool_name, tool_input);
  waiting.set(ref, { key, command });
  const isAuto = mode === "auto";
  const question = questionOf(request, isAuto ? Blocked.fallbackLine(key) : undefined);
  OpenQuestions.ask({ key, ref, questions: [question] });
  if (!isAuto) return;
  const aim = BlockedWords.aimOf(tool_input);
  const dialog = { ref, question: question.question, yes: ONCE, no: NO };
  const call = { key, command, shown: BlockedWords.shownOf(tool_name, tool_input), dialog, ...filled({ aim }) };
  await BlockedAsk.raise({ id: ref, call });
};

const close = async (ref: string): Promise<void> => {
  waiting.delete(ref);
  OpenQuestions.close(ref);
  await BlockedAsk.over(ref, "Answered");
};

const hear = async ({ key, ref, request, gone }: PermissionAsk): Promise<Heard> => {
  if (OWN_FLOW.has(request.tool_name)) return OVER;
  if (!OpenQuestions.has(ref) && !OpenQuestions.isDismissed(ref)) await open({ key, ref, request });
  const answers = await OpenQuestions.wait(ref, { signal: gone });
  const isOver = gone.aborted || OpenQuestions.isDismissed(ref);
  if (!isOver && !answers) return { kind: "waiting" };
  await close(ref);
  return answers && !isOver ? { kind: "decided", decision: decide(request, answers) } : OVER;
};

// Claude Code leaves the hook running after a yes in the terminal, and the call that ran is the only sign of it.
const ran = (key: string, command: string): void => {
  const [ref] = [...waiting].find(([, one]) => one.key === key && one.command === command) ?? [];
  if (ref) OpenQuestions.dismiss(ref);
};

const turnEnded = (key: string): void => {
  for (const [ref, one] of waiting) if (one.key === key) OpenQuestions.dismiss(ref);
};

export const PermissionDialog = { asked, hear, ran, turnEnded };
