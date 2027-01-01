import { createError } from "h3";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { AskOf, AskReply, AskType } from "../../../shared/types/asks.ts";
import { OwnerAsks } from "../../../shared/utils/owner.ts";
import { Channels } from "../channel/index.ts";
import { ClaudeSetups } from "../claude/setup.ts";
import { NoticeFeeds } from "../notice/index.ts";
import { FolderAsks } from "../project/folder/trust.ts";
import { Owner } from "../owner.ts";
import { OpenQuestions } from "../question/open.ts";
import { Stopped } from "../conversation/turn/stopped.ts";
import { Dismissal } from "../tasks/dismissal/run.ts";
import { TaskAsks } from "../workstream/asks.ts";
import { Asks } from "./store.ts";

export const AnswerBody = z.object({
  pick: z.string().min(1).optional(),
  text: z.string().trim().min(1).optional(),
  answers: z.record(z.string().min(1), z.string().min(1)).optional(),
}) satisfies z.ZodType<AskReply>;

export interface AnswerContext {
  body: AskReply;
  sending: { fromPlugin: string } | { isMarked: false };
}

type Handler<K extends AskType> = (ask: AskOf<K>, context: AnswerContext) => Promise<unknown>;

const DONE = "done";
const AUTHOR = { by: "YOU", who: "YOU" } as const;
const FORGOTTEN = "because Sidecar no longer holds this card";

const needs = (what: string): never => {
  throw new Refusal(`this card takes ${what}`, 2);
};

const onlyDone: Handler<AskType> = () => Promise.resolve(needs("Done only"));

const decide: Handler<"escalation" | "hire"> = async ({ detail }, { body: { pick, text } }) => {
  const option = pick ? detail.options.findIndex(({ label }) => label === pick) + 1 : 0;
  const answer = option ? String(option) : (text ?? needs("an option or your own words"));
  return TaskAsks.answer({ given: detail.slug, answer, thread: detail.thread });
};

const question: Handler<"question" | "permission"> = async ({ detail: { ref } }, { body: { answers } }) => {
  const given = answers ?? needs("an answer to every question");
  const answer = { questions: OpenQuestions.questionsOf(ref), answers: given };
  if (OwnerAsks.isForgotten(answer)) throw createError({ statusCode: 403, statusMessage: FORGOTTEN });
  const reason = OwnerAsks.card(answer);
  if (reason) await Owner.confirm(reason);
  return { taken: await OpenQuestions.give({ ref, answers: given }) };
};

const HANDLERS: { [K in AskType]: Handler<K> } = {
  mention: async ({ id, detail: { slug, post } }, { body: { pick, text } }) => {
    if (pick === "read") return NoticeFeeds.settle([id], "read");
    if (text) return Channels.post({ given: slug, author: AUTHOR, text, isFromPage: true, thread: post });
    const emoji = pick ?? needs("a reply, an emoji or read");
    return (await Channels.react({ given: slug, author: AUTHOR, post, emoji, isFromPage: true })).post;
  },
  escalation: decide,
  hire: decide,
  question,
  permission: question,
  prompt: onlyDone,
  finished: onlyDone,
  stopped: async ({ detail: { key } }, { sending }) => (await Stopped.press([key], sending))[0],
  setup: (_ask, { body: { pick, text } }) => {
    if (text) return ClaudeSetups.locate(text);
    return pick === "install" ? ClaudeSetups.install() : Promise.resolve(needs("install or where it is"));
  },
  trust: async ({ id, detail: { path } }, { body: { pick } }) => {
    if (pick !== "trust") return needs("trust or Done");
    await FolderAsks.give(path);
    return Asks.close({ id, outcome: { how: "approved", at: new Date().toISOString() } });
  },
  update: onlyDone,
  dismiss: (ask, { body: { pick } }) => Dismissal.answer(ask, pick),
  soul: onlyDone,
};

const answer = <K extends AskType>(ask: AskOf<K>, context: AnswerContext): Promise<unknown> => {
  if (context.body.pick === DONE && ask.kind !== "dismiss") return Promise.resolve(NoticeFeeds.settle([ask.id], DONE));
  const handler: Handler<K> = HANDLERS[ask.kind];
  return handler(ask, context);
};

export const AskAnswers = { answer, FORGOTTEN };
