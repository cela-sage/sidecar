import z from "zod";
import { documentSlug, MD_SEED, realPath } from "../../../lib/sidecar/comments.ts";
import { Json } from "../../../lib/json.ts";
import { Documents } from "../../db/documents.ts";

const KIND = "comments";

const CommentsDoc = z.looseObject({ threads: z.array(z.unknown()) });
export type CommentsDoc = z.infer<typeof CommentsDoc>;

const fromSeed = (text: string): CommentsDoc | undefined => Json.parse(CommentsDoc, MD_SEED.exec(text)?.[2]);

// What a document held before comments left it: the store wins, the old block is read until the first write moves it.
const read = (path: string, text: string): CommentsDoc | undefined =>
  Documents.get({ kind: KIND, key: documentSlug(path), schema: CommentsDoc }) ?? fromSeed(text);

const write = (path: string, doc: CommentsDoc): void => {
  Documents.put({ kind: KIND, key: documentSlug(path), value: { ...doc, v: 1, path: realPath(path) } });
};

const at = (path: string): number | undefined => Documents.at(KIND, documentSlug(path));

export const StoredComments = { at, read, write };
