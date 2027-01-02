import { Refusal } from "../../../lib/refusal.ts";
import type { Ask, AskReply } from "../../../shared/types/asks.ts";
import type { NoticeReply, NoticeTaken } from "../../../shared/types/notice.ts";
import { AskAnswers, type AnswerContext } from "../asks/answer.ts";
import { AskFollow } from "../asks/follow.ts";
import { UserWords } from "../conversation/reach/user.ts";
import { Presses } from "../press/index.ts";
import { KeptNotices, type KeptNotice, type NoticeAim } from "./kept.ts";

export interface NoticeGiving {
  id: string;
  given: NoticeReply;
  sending: AnswerContext["sending"];
}

interface Giving<K extends NoticeAim["kind"]> {
  aim: Extract<NoticeAim, { kind: K }>;
  reply: AskReply;
  sending: AnswerContext["sending"];
}

const wordsFor = (ask: Ask, { text, ...reply }: AskReply): AskReply => {
  if (!text || ask.kind !== "question") return { ...reply, ...(text ? { text } : {}) };
  return { answers: { [ask.what]: text } };
};

const isRefused = (answered: unknown): boolean =>
  !!answered && typeof answered === "object" && "taken" in answered && !answered.taken;

const GIVE: { [K in NoticeAim["kind"]]: (giving: Giving<K>) => Promise<boolean> } = {
  ask: async ({ aim: { id }, reply, sending }) => {
    const ask = AskFollow.find(id);
    if (ask?.state !== "open") return false;
    return !isRefused(await AskAnswers.answer(ask, { body: wordsFor(ask, reply), sending }));
  },
  card: async ({ aim: { card, conversation, turn }, reply: { pick, text } }) => {
    const words = pick ? { pick } : { text };
    const record = await Presses.press({ card, conversation, turn, act: "go", name: "question", ...words });
    return record.card?.state === "done";
  },
  chat: async ({ aim: { key }, reply: { text = "" } }) => (await UserWords.send({ key, text })).delivered,
  ticket: () => Promise.resolve(false),
};

const giveAs = <K extends NoticeAim["kind"]>(kind: K, giving: Giving<K>): Promise<boolean> => GIVE[kind](giving);

const replyOf = ({ choices, takesWords }: KeptNotice, given: NoticeReply): AskReply | undefined => {
  if ("pick" in given) return choices[given.pick]?.reply;
  return takesWords ? given : undefined;
};

/** An answer pressed or written in a notification. One that no longer counts is not taken, so the app shows its question. */
const give = async ({ given, id, sending }: NoticeGiving): Promise<NoticeTaken> => {
  const notice = KeptNotices.get(id);
  const reply = notice && replyOf(notice, given);
  if (!reply || !(await KeptNotices.stands(notice))) return { isTaken: false };
  const { aim } = notice;
  const isTaken = await giveAs(aim.kind, { aim, reply, sending }).catch((error: unknown) => {
    if (error instanceof Refusal) console.info(`[notice] an answer was refused: ${error.message}`);
    else console.error("[notice] an answer did not go through", error);
    return false;
  });
  if (isTaken) KeptNotices.end([id]);
  return { isTaken };
};

export const NoticeReplies = { give };
