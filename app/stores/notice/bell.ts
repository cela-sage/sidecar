import type z from "zod";
import type { AskReply } from "~~/shared/types/asks";
import type { Topics } from "~~/shared/types/events";
import type { NoticeFeed } from "~~/shared/types/notice";

export interface NoticeAnswerOptions<T> {
  id: string;
  reply: AskReply;
  schema: z.ZodType<T>;
}

export const $notices = defineStore(() => {
  const asks = ref<NoticeFeed["asks"]>([]);

  const load = async (): Promise<void> => {
    const next = await $fetch<NoticeFeed>("/api/notices").catch(() => undefined);
    if (next) asks.value = next.asks;
  };

  const heard = ({ slug, raised }: Topics["channel.changed"]): void => {
    if (asks.value.filter((one) => one.kind === "mention" && one.slug === slug).length !== raised) void load();
  };

  const answer = async (id: string, reply: AskReply): Promise<unknown> =>
    await $fetch(`/api/asks/${encodeURIComponent(id)}/answer`, { method: "POST", body: reply, keepalive: true });

  const answerFor = async <T>({ id, reply, schema }: NoticeAnswerOptions<T>): Promise<T> =>
    schema.parse(await answer(id, reply));

  return { answer, answerFor, asks, heard, load };
});
