import z from "zod";
import type { QuestionChanged } from "~~/shared/types/events";
import type { Question } from "~~/shared/types/question";
import { OwnerAsks } from "~~/shared/utils/owner-asks";

export interface AskedQuestion {
  key: string;
  ref: string;
  at: string;
  questions: Question[];
  picks: Record<string, string>;
  isAnswering: boolean;
  isMissed: boolean;
  isAsking?: boolean;
  refusal?: string;
}

const opened = ({ key, ref, questions }: Required<QuestionChanged>): AskedQuestion => ({
  key,
  ref,
  at: new Date().toISOString(),
  questions,
  picks: {},
  isAnswering: false,
  isMissed: false,
});

interface Answered {
  taken: boolean;
  refusal?: string;
}

const Taken = z.object({ taken: z.boolean(), refusal: z.string().optional() }) satisfies z.ZodType<Answered>;

const REJECTION = "No. I turned this question down, so go on without my pick.";

export const $questions = defineStore(() => {
  const open = ref<Record<string, AskedQuestion>>({});
  const askedAt = ref<Record<string, number>>({});

  const openIn = (key?: string): AskedQuestion | undefined =>
    Object.values(open.value).findLast((one) => one.key === key);

  const hear = ({ key, ref, questions }: QuestionChanged): void => {
    if (questions) {
      open.value = { ...open.value, [ref]: open.value[ref] ?? opened({ key, ref, questions }) };
      askedAt.value = { ...askedAt.value, [key]: Date.now() };
      return;
    }
    open.value = Object.fromEntries(Object.entries(open.value).filter(([one]) => one !== ref));
  };

  // A stream that dropped may have missed a settle, so what the server lists replaces what was held.
  const load = async (): Promise<void> => {
    const list = await $fetch<Required<QuestionChanged>[]>("/api/questions").catch(() => undefined);
    if (!list) return;
    open.value = Object.fromEntries(list.map((one) => [one.ref, open.value[one.ref] ?? opened(one)]));
    askedAt.value = { ...Object.fromEntries(list.map((one) => [one.key, Date.now()])), ...askedAt.value };
  };

  // Several questions go back as one answer, so a pick waits until every question has one.
  const pick = async ({ ref, question, answer }: { ref: string; question: string; answer: string }): Promise<void> => {
    const live = open.value[ref];
    if (!live || live.isAnswering) return;
    const picks = { ...live.picks, [question]: answer };
    live.picks = picks;
    live.isMissed = false;
    live.refusal = undefined;
    if (live.questions.some((one) => !picks[one.question])) return;
    live.isAnswering = true;
    live.isAsking = !!OwnerAsks.card({ questions: live.questions, answers: picks });
    const reply = await $notices()
      .answerFor({ id: Notices.questionId(ref), reply: { answers: picks }, schema: Taken })
      .catch((error: unknown): Answered => ({
        taken: false,
        refusal: OwnerAsks.saying("It isn't saved", failReason(error) ?? ""),
      }));
    live.isAsking = false;
    if (reply.taken) return;
    live.isAnswering = false;
    if (!reply.refusal) {
      live.isMissed = true;
      return;
    }
    live.picks = {};
    live.refusal = reply.refusal;
  };

  const reject = async (ref: string): Promise<void> => {
    for (const { question } of open.value[ref]?.questions ?? []) await pick({ ref, question, answer: REJECTION });
  };

  // A Close that failed comes back as its sentence, for the card to show at its foot.
  const dismiss = async (ref: string): Promise<string | undefined> => {
    try {
      await $fetch(`/api/questions/${encodeURIComponent(ref)}/dismiss`, { method: "POST" });
      return undefined;
    } catch (error) {
      return withNextStep(failReason(error) ?? "Could not close the question", "Close it again in a moment.");
    }
  };

  return { askedAt, dismiss, hear, load, open, openIn, pick, reject };
});
