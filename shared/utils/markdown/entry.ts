import type { ElementNode } from "comark";
import z from "zod";
import type { Role } from "../../types/workstream/state.ts";

const InkSurface = ["chat", "documents"] as const;
export type InkSurface = (typeof InkSurface)[number];

export type InkGroup = "Asks" | "Cards" | "Drawings" | "Inline" | "Text";

export type InkForm = "block" | "fence" | "inline" | "markdown";

export type InkContent = "atomic" | "children" | "text";

export type InkComponent =
  | "AgentCard"
  | "AskCard"
  | "Badge"
  | "BoardCard"
  | "BriefCard"
  | "DiffBlock"
  | "FileList"
  | "QuestionCard"
  | "StatePill"
  | "Table"
  | "Tag"
  | "TerminalBlock"
  | "Timeline"
  | "ToolCall";

export interface InkSlash {
  group: InkGroup;
  icon: string;
  keys?: string;
  label: string;
}

export interface InkShape<Props extends z.ZodObject = z.ZodObject> {
  acts: boolean;
  bubble?: "own" | "shared";
  content: InkContent;
  example?: string;
  fits?: (node: ElementNode) => boolean;
  flags?: Readonly<Record<string, readonly string[]>>;
  form: InkForm;
  ink?: InkComponent;
  language?: string;
  lines?: string;
  parent?: string;
  props: Props;
  slash?: InkSlash;
  summary: string;
  tags?: readonly string[];
  where: readonly InkSurface[];
  writers: "any" | readonly Role[];
}

export const NONE = z.strictObject({});

export const plain = <Props extends z.ZodObject, Form extends InkForm>(
  shape: Omit<InkShape<Props>, "acts" | "form" | "where" | "writers"> & { form: Form },
): InkShape<Props> & { form: Form } => ({
  acts: false,
  writers: "any",
  where: InkSurface,
  ...shape,
});

export const attached = <Props extends z.ZodObject>(
  shape: Omit<InkShape<Props>, "acts" | "content" | "form" | "where" | "writers">,
): InkShape<Props> & { form: "block" } => ({
  acts: false,
  bubble: "shared",
  content: "text",
  form: "block",
  where: ["chat"],
  writers: "any",
  ...shape,
});
