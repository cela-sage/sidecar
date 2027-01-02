import z from "zod";
import { LayerLevel } from "../../../lib/rule/layers.ts";
import { ChannelTool } from "../../../shared/utils/channel/tool.ts";
import { MessageTool } from "../../../shared/utils/conversation/message/tool.ts";
import { ToolName } from "../../../shared/utils/tool/name.ts";
import { Documents } from "../../db/documents.ts";

export type RuleKind =
  "house-rule" | "roles" | "command-page" | "said-before" | "last-texts" | "choices" | `layer-${LayerLevel}`;
export const RuleKind: RuleKind[] = [
  "house-rule",
  "roles",
  "command-page",
  "said-before",
  "last-texts",
  "choices",
  ...LayerLevel.map((level) => `layer-${level}` as const),
];

const Told = [MessageTool.NAME, ChannelTool.POST.NAME, ChannelTool.READ.NAME, ...ToolName] as const;
export type ToldTool = (typeof Told)[number];

export type CopyKind = RuleKind | "brought" | "by-hand" | "seat-file" | "seat-file-read" | `tool-${ToldTool}`;
export const CopyKind: CopyKind[] = [
  ...RuleKind,
  "brought",
  "by-hand",
  "seat-file",
  "seat-file-read",
  ...Told.map((name) => `tool-${name}` as const),
];

export interface CopySeen {
  kind: CopyKind;
  hash: string;
}

export interface CopyNote extends CopySeen {
  text: string;
}

const Held = z.object({ hash: z.string() });

const held = (kind: CopyKind, key: string): string | undefined => Documents.get({ kind, key, schema: Held })?.hash;

const keep = ({ kind, key, hash }: CopySeen & { key: string }): void => {
  if (held(kind, key) !== hash) Documents.put({ kind, key, value: { hash } });
};

const renewed = (name: string, text: string): string =>
  `${name} changed since your copy, and this is all of it now. Go by it, and answer the message beside it as you would without this note.\n\n${text}`;

export const Copies = { held, keep, renewed };
