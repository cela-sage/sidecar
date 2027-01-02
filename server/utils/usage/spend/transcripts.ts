import { db } from "../../../db/index.ts";
import { spendFiles } from "../../../db/schema.ts";
import { Grown, type GrownFile } from "../../conversation/row/grown.ts";
import type { FileRead } from "./hours.ts";

export interface Unread extends GrownFile {
  read: FileRead;
}

const unread = async (): Promise<Unread[]> => {
  const kept = db().select().from(spendFiles).all();
  const reads = new Map<string, FileRead & { seam: string }>(kept.map((one) => [one.file, one]));
  const grown = await Grown.all((file) => reads.get(file));
  return grown.map((one) => {
    const was = one.offset ? reads.get(one.file) : undefined;
    return { ...one, read: was ?? { file: one.file, offset: 0 } };
  });
};

export const SpendTranscripts = { unread };
