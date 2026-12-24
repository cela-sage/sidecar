import type z from "zod";
import type { AskReply } from "~~/shared/types/asks";
import type { Topics } from "~~/shared/types/events";

export interface NoticeAnswerOptions<T> {
  id: string;
  reply: AskReply;
  schema: z.ZodType<T>;
}

export const $notices = defineStore(() => {
  const { data: asks, refresh: load } = useApi(api.notice.asks, { default: () => [], immediate: false });
  const { run: answer } = useAction(api.notice.answer);

  const heard = ({ slug, raised }: Topics["channel.changed"]): void => {
    if (asks.value.filter((one) => one.kind === "mention" && one.slug === slug).length !== raised) void load();
  };

  const answerFor = async <T>({ id, reply, schema }: NoticeAnswerOptions<T>): Promise<T> =>
    schema.parse(await answer(id, reply));

  return { answer, answerFor, asks, heard, load };
});
