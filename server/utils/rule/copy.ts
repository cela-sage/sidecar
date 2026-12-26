import z from "zod";
import { LayerLevel } from "../../../lib/rule/layers.ts";
import { Documents } from "../../db/documents.ts";

export type CopyKind = "house-rule" | "roles" | "said-before" | "seat-file" | `layer-${LayerLevel}`;
export const CopyKind: CopyKind[] = [
  "house-rule",
  "roles",
  "said-before",
  "seat-file",
  ...LayerLevel.map((level) => `layer-${level}` as const),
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

/** A changed text whole, so the agent that holds an older copy answers without opening a file first. */
const renewed = (name: string, text: string): string =>
  `${name} changed since your copy, and this is all of it now. Go by it, and answer the message beside it as you would without this note.\n\n${text}`;

export const Copies = { held, keep, renewed };
