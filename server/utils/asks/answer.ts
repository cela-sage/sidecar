import { createError } from "h3";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import { LoginMethod } from "../../../shared/types/account.ts";
import type { AskOf, AskReply, AskType } from "../../../shared/types/asks.ts";
import { OwnerAsks } from "../../../shared/utils/owner.ts";
import { Account } from "../account.ts";
import { Channels } from "../channel/index.ts";
import { ClaudeSetups } from "../claude/setup.ts";
import { NoticeFeeds } from "../notice/index.ts";
import { Owner } from "../owner.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { Blocked } from "../permission/blocked.ts";
import { OpenQuestions } from "../question/open.ts";
import { Stopped } from "../conversation/turn/stopped.ts";
import { Dismissal } from "../tasks/dismissal/run.ts";
import { TaskAsks } from "../workstream/asks.ts";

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
  const option = pick ? detail.options.indexOf(pick) + 1 : 0;
  const answer = option ? String(option) : (text ?? needs("an option or your own words"));
  const decided = TaskAsks.decide({ given: detail.slug, caller: { who: "YOU" }, answer, thread: detail.thread });
  return {
    text: decided.text,
    state: decided.file.task.state,
    told: await TaskAsks.tell(decided, { fromPlugin: OwnPage.ORIGIN }),
  };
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
  block: ({ detail: { id } }) => Blocked.approve(id),
  finished: onlyDone,
  stopped: async ({ detail: { key } }, { sending }) => (await Stopped.press([key], sending))[0],
  login: ({ id }, { body: { pick } }) => {
    const method = LoginMethod.find((one) => one === pick) ?? needs("a way to sign in");
    Account.login(method);
    return Promise.resolve({ started: true, id });
  },
  setup: (_ask, { body: { pick, text } }) => {
    if (text) return ClaudeSetups.locate(text);
    return pick === "install" ? ClaudeSetups.install() : Promise.resolve(needs("install or where it is"));
  },
  update: onlyDone,
  dismiss: (ask, { body: { pick } }) => Dismissal.answer(ask, pick === DONE ? "No" : (pick ?? needs("Approve or No"))),
  soul: onlyDone,
};

const answer = <K extends AskType>(ask: AskOf<K>, context: AnswerContext): Promise<unknown> => {
  if (context.body.pick === DONE && ask.kind !== "dismiss")
    return Promise.resolve(NoticeFeeds.settle([ask.id], "done"));
  const handler: Handler<K> = HANDLERS[ask.kind];
  return handler(ask, context);
};

export const AskAnswers = { answer, FORGOTTEN };
