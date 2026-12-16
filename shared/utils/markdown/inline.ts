import z from "zod";
import { NONE, plain, type InkShape } from "./entry.ts";

const AGENT_STATES = ["working", "thinking", "needs", "blocked", "done", "error", "idle"] as const;
const TAG_KINDS = ["ticket", "agent", "channel", "file", "page", "commit"] as const;

const tag = z
  .strictObject(Object.fromEntries(TAG_KINDS.map((kind) => [kind, z.string().min(1).optional()])))
  .refine((props) => TAG_KINDS.filter((kind) => props[kind]).length === 1);

export const INLINE = {
  tag: plain({
    content: "atomic",
    example: ':tag{ticket="ABC-12"} :tag{agent="nova"}',
    form: "inline",
    ink: "Tag",
    props: tag,
    slash: { group: "Inline", icon: "atSign", label: "Tag" },
    summary: `a reference drawn by name, one of ${TAG_KINDS.map((kind) => `\`${kind}\``).join(", ")}`,
  }),
  badge: plain({
    content: "text",
    example: ":badge[Draft]",
    form: "inline",
    ink: "Badge",
    props: NONE,
    slash: { group: "Inline", icon: "flag", label: "Badge" },
    summary: "a short label",
  }),
  state: plain({
    content: "atomic",
    example: ':state{working agent="nova"}',
    flags: { state: AGENT_STATES },
    form: "inline",
    ink: "StatePill",
    props: z.strictObject({ agent: z.string().min(1).optional(), state: z.enum(AGENT_STATES) }),
    slash: { group: "Inline", icon: "gauge", label: "State" },
    summary: `where an agent stands, one of ${AGENT_STATES.map((state) => `\`${state}\``).join(", ")}`,
  }),
  key: plain({
    content: "text",
    example: ":key[⌘K]",
    form: "inline",
    props: NONE,
    slash: { group: "Inline", icon: "keyboard", label: "Key" },
    summary: "a key to press",
  }),
  tone: plain({
    content: "text",
    example: "[blocked]{.tone-error}",
    form: "inline",
    props: z.strictObject({ tone: z.enum(["error", "warning", "success", "info", "accent"]) }),
    summary: "text in a tone, as `[text]{.tone-error}`",
  }),
  command: plain({
    content: "text",
    example: ":command[pnpm check]",
    form: "inline",
    props: NONE,
    slash: { group: "Inline", icon: "terminal", label: "Command" },
    summary: "a command to copy",
  }),
} satisfies Record<string, InkShape>;
