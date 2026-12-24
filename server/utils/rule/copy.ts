import z from "zod";
import { LayerLevel } from "../../../lib/rule/layers.ts";
import { Documents } from "../../db/documents.ts";

export type CopyKind = "house-rule" | "seat-file" | `layer-${LayerLevel}`;
export const CopyKind: CopyKind[] = [
  "house-rule",
  "seat-file",
  ...LayerLevel.map((level) => `layer-${level}` as const),
];

export interface CopySeen {
  kind: CopyKind;
  hash: string;
}

export interface CopyNote extends CopySeen {
  line: string;
}

const Held = z.object({ hash: z.string() });

const held = (kind: CopyKind, key: string): string | undefined => Documents.get({ kind, key, schema: Held })?.hash;

const keep = ({ kind, key, hash }: CopySeen & { key: string }): void => {
  if (held(kind, key) !== hash) Documents.put({ kind, key, value: { hash } });
};

export const Copies = { held, keep };
