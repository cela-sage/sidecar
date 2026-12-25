import z from "zod";
import {
  Priority,
  TaskState,
  Tester,
  TicketLabel,
  type ArtifactTask,
  type TicketFields,
} from "../../shared/types/workstream/state.ts";
import { pad } from "../text.ts";

const StampField = [
  "slug",
  "id",
  "was",
  "title",
  "description",
  "kind",
  "url",
  "target",
  "ds",
  "updated",
  "project",
  "state",
  "lead",
  "domain",
  "emoji",
  "icon",
  "team",
  "thread",
  "label",
  "bug",
  "priority",
  "testing",
  "review",
  "parent",
] as const;
type StampField = (typeof StampField)[number];
export type StampFields = Partial<Record<StampField, string>>;

const BLOCK = /<!--\s*artifact\b([\s\S]*?)-->/;
const FRONTMATTER = /^---\n[\s\S]*?\n---\n/;
const STATE = z.enum(TaskState);
const NO_TESTER = "none";
const TICKET = z.object({
  label: z.enum(TicketLabel).optional().catch(undefined),
  priority: z.enum(Priority).optional().catch(undefined),
  bug: z.literal("yes").optional().catch(undefined),
  testing: z
    .string()
    .transform((list) => list.split(",").flatMap((word) => Tester.find((one) => one === word.trim()) ?? []))
    .optional(),
  review: z.enum(Tester).optional().catch(undefined),
});

const isField = (key: string): key is StampField => StampField.some((one) => one === key);

const fields = (head: string): StampFields => {
  const found: StampFields = {};
  for (const line of BLOCK.exec(head)?.[1]?.split("\n") ?? []) {
    const at = line.indexOf(":");
    const key = line.slice(0, at).trim().toLowerCase();
    if (at > 0 && isField(key)) found[key] = line.slice(at + 1).trim();
  }
  return found;
};

// Mode's `artifact stamp` layout, field order and padding included, so either writer leaves the other's block unchurned.
const write = (text: string, patch: StampFields): string => {
  const merged: StampFields = { ...fields(text), ...patch };
  const body = StampField.filter((key) => merged[key])
    .map((key) => `${pad(`${key}: `, 9)}${merged[key]}`)
    .join("\n");
  const block = `<!-- artifact\n${body}\n-->`;
  if (BLOCK.test(text)) return text.replace(BLOCK, () => block);
  const at = FRONTMATTER.exec(text)?.[0].length ?? 0;
  return `${text.slice(0, at)}${block}\n${text.slice(at)}`;
};

const ticket = ({ team, parent, ...stamped }: StampFields): TicketFields => {
  const { label, priority, bug, testing, review } = TICKET.parse(stamped);
  return {
    ...(label ? { label } : {}),
    ...(bug ? { bug: true as const } : {}),
    ...(priority ? { priority } : {}),
    ...(team ? { team } : {}),
    ...(testing ? { testing } : {}),
    ...(review ? { review } : {}),
    ...(parent ? { parent } : {}),
  };
};

// An empty list of testers still has to read as set, so it is written as a word.
const ticketFields = ({ label, bug, priority, team, testing, review, parent }: TicketFields): StampFields => ({
  label: label ?? "",
  bug: bug ? "yes" : "",
  priority: priority ?? "",
  team: team ?? "",
  testing: testing ? testing.join(",") || NO_TESTER : "",
  review: review ?? "",
  parent: parent ?? "",
});

const ids = ({ id, was }: StampFields): Pick<ArtifactTask, "id" | "was"> => ({
  ...(id ? { id } : {}),
  ...(was ? { was: was.split(",").map((one) => one.trim()) } : {}),
});

// Mirrors the stamp writer in Mode: a task with no project is unassigned whatever its state line says.
const task = (stamped: StampFields): ArtifactTask | undefined => {
  const { domain, emoji, icon, kind, lead, project, state } = stamped;
  const parsed = STATE.safeParse(state);
  if (!parsed.success) return undefined;
  return {
    state: project ? parsed.data : "unassigned",
    ...(project ? { project } : {}),
    ...(lead ? { lead } : {}),
    ...(kind === "permanent" || kind === "domain" || kind === "room" ? { kind } : {}),
    ...(domain ? { domain } : {}),
    ...(emoji ? { emoji } : {}),
    ...(icon ? { icon } : {}),
    ...ids(stamped),
    ...ticket(stamped),
  };
};

export const Stamp = { fields, ids, task, ticketFields, write };
