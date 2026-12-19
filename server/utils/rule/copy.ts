import z from "zod";
import { Documents } from "../../db/documents.ts";

export const CopyKind = ["house-rule", "seat-file"] as const;
export type CopyKind = (typeof CopyKind)[number];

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
