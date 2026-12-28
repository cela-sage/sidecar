import type z from "zod";
import type { AskReply } from "~~/shared/types/asks";

export interface NoticeAnswerOptions<T> {
  id: string;
  reply: AskReply;
  schema: z.ZodType<T>;
}

export const $bell = defineStore(() => {
  const { data: asks, refresh: load } = useApi(api.notice.asks, { default: () => [], immediate: false });
  const { run: answer } = useAction(api.notice.answer);

  const mentions = computed(() => asks.value.filter((one) => one.kind === "mention"));

  const answerFor = async <T>({ id, reply, schema }: NoticeAnswerOptions<T>): Promise<T> =>
    schema.parse(await answer(id, reply));

  return { answer, answerFor, asks, load, mentions };
});
