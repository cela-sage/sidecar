import z from "zod";
import { Documents } from "../../db/documents.ts";

const KIND = "free-work";
const JOBS = "jobs";
const Count = z.object({ count: z.number().nonnegative() });

const add = (bucket: string): void =>
  Documents.put({
    kind: KIND,
    key: bucket,
    value: { count: (Documents.get({ kind: KIND, key: bucket, schema: Count })?.count ?? 0) + 1 },
  });

export const FreeWork = { JOBS, add };
