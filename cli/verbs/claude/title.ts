import { readFileSync, statSync } from "node:fs";
import z from "zod";
import { Json } from "../../../lib/json.ts";

const MARKER = "sidecar-title";
const MAX_TRANSCRIPT_BYTES = 24 * 1024 * 1024;
const ASK =
  'Name this conversation now with `sidecar title "<subject>"` (five plain words at most describing what you work on).';

const Payload = z.object({
  stop_hook_active: z.boolean().optional(),
  transcript_path: z.string().optional(),
});

const ContentPart = z.object({
  type: z.string().optional(),
  text: z.string().optional(),
});

const Entry = z.object({
  type: z.string().optional(),
  customTitle: z.string().optional(),
  isMeta: z.boolean().optional(),
  isSidechain: z.boolean().optional(),
  isCompactSummary: z.boolean().optional(),
  message: z
    .object({
      content: z.union([z.string(), z.array(ContentPart)]).optional(),
    })
    .optional(),
  attachment: z
    .object({
      type: z.string().optional(),
      content: z.unknown().optional(),
    })
    .optional(),
});

type Entry = z.infer<typeof Entry>;

const readEntries = (path?: string): Entry[] => {
  if (!path) return [];
  const size = statSync(path, { throwIfNoEntry: false })?.size;
  if (!size || size > MAX_TRANSCRIPT_BYTES) return [];
  const entries: Entry[] = [];
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const parsed = Json.parse(Entry, line);
    if (parsed) entries.push(parsed);
  }
  return entries;
};

const typedText = (entry: Entry): string | undefined => {
  if (entry.type !== "user" || entry.isMeta || entry.isSidechain || entry.isCompactSummary) return undefined;
  const content = entry.message?.content;
  if (!content) return undefined;
  if (Array.isArray(content)) {
    if (content.some((part) => part.type === "tool_result")) return undefined;
    const joined = content
      .filter((part) => part.type === "text" && !!part.text)
      .map((part) => part.text ?? "")
      .join("\n")
      .trim();
    return joined && !joined.startsWith("<") ? joined : undefined;
  }
  const trimmed = content.trim();
  return trimmed && !trimmed.startsWith("<") ? trimmed : undefined;
};

const hasTitle = (entries: Entry[]): boolean =>
  entries.some((entry) => entry.type === "custom-title" && !!entry.customTitle?.trim());

const usedTools = (entries: Entry[]): boolean =>
  entries.some(
    (entry) =>
      entry.type === "assistant" &&
      Array.isArray(entry.message?.content) &&
      entry.message.content.some((part) => part.type === "tool_use"),
  );

const zappedThisTurn = (entries: Entry[]): boolean => {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index];
    if (!entry) continue;
    if (typedText(entry)) return false;
    if (
      entry.type === "attachment" &&
      entry.attachment?.type === "hook_system_message" &&
      String(entry.attachment.content ?? "").includes(MARKER)
    ) {
      return true;
    }
  }
  return false;
};

const check = (raw: string): string | undefined => {
  if (process.env.CLAUDE_CODE_ENTRYPOINT?.startsWith("sdk-")) return undefined;
  const payload = Json.parse(Payload, raw);
  if (!payload || payload.stop_hook_active) return undefined;
  const entries = readEntries(payload.transcript_path);
  if (!usedTools(entries) || hasTitle(entries) || zappedThisTurn(entries)) return undefined;
  return JSON.stringify({
    hookSpecificOutput: { hookEventName: "Stop", additionalContext: ASK },
    systemMessage: `⚡ ${MARKER}: conversation has no title yet`,
    suppressOutput: true,
  });
};

const run = (): number => {
  const output = check(readFileSync(0, "utf8"));
  if (output) console.log(output);
  return 0;
};

export const TitleHook = { run };
