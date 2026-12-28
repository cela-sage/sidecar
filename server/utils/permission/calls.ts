import z from "zod";
import { PullRequests } from "../../../shared/utils/pull-request.ts";
import { Issues, type Issue, type IssueSpot } from "../issue/raise.ts";
import { OpenQuestions } from "../question/open.ts";
import { Blocked } from "./blocked.ts";

const BlockedCall = z.object({
  key: z.string(),
  command: z.string(),
  shown: z.string(),
  aim: z.string().optional(),
  dialog: z.object({ ref: z.string(), question: z.string(), yes: z.string(), no: z.string() }).optional(),
});
export type BlockedCall = z.infer<typeof BlockedCall>;

const spotOf = (id: string): IssueSpot => ({ kind: "blocked", about: id });

const of = (id: string): Issue<BlockedCall> | undefined => Issues.of({ ...spotOf(id), schema: BlockedCall });

// An agent that was removed can retry nothing, so its call holds up nobody else's ask.
const open = (): Issue<BlockedCall>[] => {
  const raised = Issues.all({ kind: "blocked", schema: BlockedCall });
  if (!raised.length) return [];
  const waiting = new Set(Blocked.list().flatMap(({ id, isGone }) => (isGone ? [] : [id])));
  return raised.filter(({ about, facts: { dialog } }) => (dialog ? OpenQuestions.has(dialog.ref) : waiting.has(about)));
};

const about = (text: string): Issue<BlockedCall> | undefined =>
  open().find(({ facts }) => PullRequests.isShared(facts.command, text));

const holds = (ref: string): boolean => open().some(({ facts }) => facts.dialog?.ref === ref);

export const BlockedCalls = { about, holds, of, open, spotOf };
