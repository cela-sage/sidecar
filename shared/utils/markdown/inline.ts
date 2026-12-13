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
    form: "inline",
    ink: "Tag",
    props: tag,
    slash: { group: "Inline", icon: "ticket", label: "Tag", preview: ':tag{ticket="CELA-139"} :tag{agent="lia"}' },
    summary: `a reference drawn by name, one of ${TAG_KINDS.map((kind) => `\`${kind}\``).join(", ")}`,
  }),
  badge: plain({
    content: "text",
    form: "inline",
    ink: "Badge",
    props: NONE,
    slash: { group: "Inline", icon: "flag", label: "Badge", preview: ":badge[Draft]" },
    summary: "a short label",
  }),
  state: plain({
    content: "atomic",
    flags: { state: AGENT_STATES },
    form: "inline",
    ink: "StateMark",
    props: z.strictObject({ agent: z.string().min(1).optional(), state: z.enum(AGENT_STATES) }),
    slash: { group: "Inline", icon: "gauge", label: "State", preview: ':state{working agent="lia"}' },
    summary: `where an agent stands, one of ${AGENT_STATES.map((state) => `\`${state}\``).join(", ")}`,
  }),
  key: plain({
    content: "text",
    form: "inline",
    props: NONE,
    slash: { group: "Inline", icon: "keyboard", label: "Key", preview: ":key[⌘K]" },
    summary: "a key to press",
  }),
  tone: plain({
    content: "text",
    form: "inline",
    props: z.strictObject({ tone: z.enum(["error", "warning", "success", "info", "accent"]) }),
    summary: "text in a tone, as `[text]{.tone-error}`",
  }),
  command: plain({
    content: "text",
    form: "inline",
    props: NONE,
    slash: { group: "Inline", icon: "terminal", label: "Command", preview: ":command[pnpm check]" },
    summary: "a command to copy",
  }),
} satisfies Record<string, InkShape>;
