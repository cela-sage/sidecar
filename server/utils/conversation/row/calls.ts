import type { DiffHunk, ToolAim, ToolCall, ToolDiff } from "../../../../shared/types/conversation/tool.ts";
import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Handles } from "../../../../shared/utils/handles.ts";
import { SidecarTool, type ToolName } from "../../../../shared/utils/tool/name.ts";
import { Json } from "../../../../lib/json.ts";
import { isObject, splitLines } from "../../../../lib/text.ts";

export interface ToolResult {
  ref: string;
  out?: string;
  diff?: ToolDiff;
  failed?: true;
}

type Rec = Record<string, unknown>;

const OUT_HEAD = 800;
const OUT_TAIL = 2200;
const DIFF_LINES = 240;
const EDITS = new Set(["Edit", "MultiEdit", "NotebookEdit", "Write"]);

const textAt = (value: unknown): string | undefined => (typeof value === "string" && value ? value : undefined);
const countAt = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;

// Read's offset is the first line it returns, counted from 1, and its limit how many follow.
const readOf = (input: Rec): ToolCall | undefined => {
  const path = textAt(input.file_path);
  if (!path) return undefined;
  const offset = countAt(input.offset);
  const limit = countAt(input.limit);
  const from = offset ?? (limit ? 1 : undefined);
  return { kind: "read", path, ...filled({ from }), ...(from && limit ? { to: from + limit - 1 } : {}) };
};

const callOf = (tool: string, input: unknown): ToolCall | undefined => {
  if (!isObject(input)) return undefined;
  if (tool === "Read") return readOf(input);
  if (tool === "Bash") {
    const command = textAt(input.command);
    return command ? { kind: "run", command } : undefined;
  }
  if (!EDITS.has(tool)) return undefined;
  const path = textAt(input.file_path) ?? textAt(input.notebook_path);
  return path ? { kind: "edit", path } : undefined;
};

// Head and tail, since a run's verdict sits at its end and a search's best hits at its start.
const clip = (text: string): string =>
  text.length <= OUT_HEAD + OUT_TAIL ? text : `${text.slice(0, OUT_HEAD)}\n…\n${text.slice(-OUT_TAIL)}`;

const textOf = (content: unknown): string => {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.flatMap((part) => (isObject(part) && typeof part.text === "string" ? [part.text] : [])).join("\n");
};

const hunksOf = (raw: unknown): DiffHunk[] =>
  Array.isArray(raw)
    ? raw.flatMap((one) =>
        isObject(one) && Array.isArray(one.lines)
          ? [
              {
                oldStart: countAt(one.oldStart) ?? 0,
                newStart: countAt(one.newStart) ?? 0,
                lines: one.lines.filter((line): line is string => typeof line === "string"),
              },
            ]
          : [],
      )
    : [];

// A new file's structuredPatch is empty, so its whole body is the change.
const createdOf = (meta: Rec): DiffHunk[] => {
  if (meta.type !== "create" || typeof meta.content !== "string") return [];
  const lines = splitLines(meta.content.replace(/\r?\n$/, ""));
  return [{ oldStart: 0, newStart: 1, lines: lines.map((line) => `+${line}`) }];
};

const diffOf = (meta: Rec): ToolDiff | undefined => {
  const patched = hunksOf(meta.structuredPatch);
  const hunks = patched.length ? patched : createdOf(meta);
  if (!hunks.length) return undefined;
  let add = 0;
  let del = 0;
  for (const line of hunks.flatMap((one) => one.lines)) {
    if (line.startsWith("+")) add++;
    else if (line.startsWith("-")) del++;
  }
  const kept: DiffHunk[] = [];
  let room = DIFF_LINES;
  for (const hunk of hunks) {
    if (room <= 0) break;
    kept.push({ ...hunk, lines: hunk.lines.slice(0, room) });
    room -= hunk.lines.length;
  }
  return { add, del, hunks: kept, ...(room < 0 || kept.length < hunks.length ? { isClipped: true as const } : {}) };
};

// Told apart by shape, since a result can land a slice after its call, and a read's file or an edit's receipt is dropped.
const resultOf = (meta: unknown, content: unknown): ToolResult | undefined => {
  const first = Array.isArray(content) ? content[0] : undefined;
  if (!isObject(first) || first.type !== "tool_result" || typeof first.tool_use_id !== "string") return undefined;
  const failed = first.is_error === true ? (true as const) : undefined;
  const shaped = Json.record(meta);
  const diff = shaped ? diffOf(shaped) : undefined;
  const isQuiet = !failed && (!!diff || isObject(shaped?.file));
  const out = isQuiet ? "" : clip(textOf(first.content)).trim();
  return { ref: first.tool_use_id, ...filled({ out, diff, failed }) };
};

const CHANNEL_TOOLS = new Set<string>([ChannelTool.POST.ID, ChannelTool.READ.ID]);
const OWN_KEYS = ["slug", "title", "to", "project", "domain", "ticket", "team", "words", "of", "line", "page"];

const ARG_KEYS = [
  "file_path",
  "path",
  "pattern",
  "url",
  "skill",
  "command",
  "subject",
  "taskId",
  "query",
  "description",
];

const keysOf = (tool: string): string[] => {
  if (SidecarTool.nameOf(tool)) return OWN_KEYS;
  return tool === "Bash" ? ["description", "command"] : ARG_KEYS;
};

/** Which of its acts a tool of Sidecar's was asked for. */
const actOf = (tool: string, input: unknown): string | undefined =>
  SidecarTool.nameOf(tool) && textAt(Json.record(input)?.do);

const aimAt = (kind: ToolAim["kind"], value: unknown): ToolAim[] => {
  const of = textAt(value)?.trim();
  return of ? [{ kind, of }] : [];
};

const leadAt = (kind: ToolAim["kind"], value: unknown): ToolAim[] =>
  aimAt(kind, value).map((aim) => ({ ...aim, isLead: true }));

const AIMS: Partial<Record<ToolName, (input: Rec) => ToolAim[]>> = {
  project: ({ project }) => aimAt("project", project),
  relay: ({ do: act, domain, project, team, to }) =>
    act === "start"
      ? aimAt("place", team ?? domain)
      : [...aimAt("agent", to), ...leadAt("project", project), ...leadAt("place", domain)],
  task: ({ agent }) => aimAt("agent", agent),
  wait: ({ event, of }) => (event === "agent.done" ? aimAt("agent", of) : []),
};

const aimsOf = (tool: string, input: unknown): ToolAim[] | undefined => {
  const rec = Json.record(input);
  if (!rec) return undefined;
  const name = SidecarTool.nameOf(tool);
  const isPost = tool === ChannelTool.POST.ID;
  const aims = isPost
    ? Handles.of(textAt(rec.text) ?? "").flatMap(({ word }) => aimAt("agent", word))
    : name && AIMS[name]?.(rec);
  return aims?.length ? aims : undefined;
};

const argOf = (tool: string, input: unknown): string | undefined => {
  const rec = Json.record(input);
  if (!rec) return undefined;
  if (tool === "AskUserQuestion") return firstQuestion(rec);
  if (CHANNEL_TOOLS.has(tool)) return typeof rec.channel === "string" ? `#${rec.channel}` : undefined;
  for (const key of keysOf(tool)) {
    const value = rec[key];
    if (typeof value !== "string" || !value.trim()) continue;
    const one = value.trim().split("\n")[0] ?? "";
    return key === "file_path" || key === "path" ? shorten(one) : one;
  }
  return undefined;
};

const firstQuestion = (rec: Record<string, unknown>): string | undefined => {
  const { questions } = rec;
  if (!Array.isArray(questions)) return undefined;
  for (const one of questions) {
    const asked = Json.record(one)?.question;
    if (typeof asked === "string" && asked.trim()) return asked.trim();
  }
  return undefined;
};

const shorten = (path: string): string => {
  const parts = path.split("/").filter(Boolean);
  return parts.length > 2 ? parts.slice(-2).join("/") : parts.join("/") || path;
};

export const ToolCalls = { actOf, aimsOf, argOf, callOf, resultOf };
