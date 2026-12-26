import z from "zod";
import { Documents, type Kept } from "../../db/documents.ts";

const KIND = "wrap-up";

const Wrapping = z.object({
  askedAt: z.number(),
  back: z.number().optional(),
  isAsleep: z.boolean().optional(),
  isResumed: z.boolean().optional(),
});
export type Wrapping = z.infer<typeof Wrapping>;

const all = (): Kept<Wrapping>[] => Documents.all(KIND, Wrapping);

const put = (key: string, value: Wrapping): void => Documents.put({ kind: KIND, key, value });

const drop = (key: string): boolean => Documents.drop(KIND, key);

export const WrapBook = { all, drop, put };
