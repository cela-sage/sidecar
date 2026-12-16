import type z from "zod";
import type { Ask, AskReply } from "~~/shared/types/asks";
import type { Topics } from "~~/shared/types/events";
import type { NoticeEntry, NoticeFeed } from "~~/shared/types/notices";

export interface NoticeAim {
  slugs?: string[];
  keys?: string[];
}

export interface NoticeAnswerOptions<T> {
  id: string;
  reply: AskReply;
  schema: z.ZodType<T>;
}

const EMPTY: NoticeFeed = { asks: [], earlier: [], hidden: [] };

const keyOf = (ask: Ask): string | undefined => {
  if (ask.kind === "mention") return ask.detail.from;
  return "key" in ask.detail ? ask.detail.key : ask.from;
};

export const $notices = defineStore(() => {
  const sc = useSidecar();
  const channel = $channel();
  const nav = $nav();
  const chrome = useChrome();
  const feed = ref<NoticeFeed>(EMPTY);

  const asks = computed(() => feed.value.asks);
  const open = computed(() => Notices.open(feed.value.asks, sc.sessions.value));
  const raises = computed(() => open.value.filter(({ ask }) => ask.kind === "mention"));
  const hidden = computed(() => new Set(feed.value.hidden));
  const earlier = computed(() => Notices.earlier(feed.value.earlier, sc.sessions.value));

  const load = async (): Promise<void> => {
    const next = await $fetch<NoticeFeed>("/api/notices").catch(() => undefined);
    if (next) feed.value = next;
  };

  const heard = ({ slug, raised }: Topics["channel.changed"]): void => {
    if (feed.value.asks.filter((one) => one.kind === "mention" && one.slug === slug).length !== raised) void load();
  };

  const answer = async (id: string, reply: AskReply): Promise<unknown> =>
    await $fetch(`/api/asks/${encodeURIComponent(id)}/answer`, { method: "POST", body: reply });

  const answerFor = async <T>({ id, reply, schema }: NoticeAnswerOptions<T>): Promise<T> =>
    schema.parse(await answer(id, reply));

  const drop = (ids: string[]): void => {
    feed.value = { ...feed.value, asks: feed.value.asks.filter((one) => !ids.includes(one.id)) };
  };

  const settle = async (ids: string[], pick: "done" | "read"): Promise<void> => {
    if (!ids.length) return;
    drop(ids);
    const tried = await Promise.allSettled(ids.map((id) => answer(id, { pick })));
    const failed = tried.find((one) => one.status === "rejected");
    if (!failed) return;
    chrome.toast(failReason(failed.reason) ?? `Could not mark it ${pick}`, "destructive");
    void load();
  };

  const done = (entries: NoticeEntry[]): Promise<void> =>
    settle(
      entries.map(({ ask }) => ask.id),
      "done",
    );

  const hasRaise = (post: string): boolean => raises.value.some(({ ask }) => ask.id === Notices.raiseId(post));

  const markRead = (post: string): Promise<void> => settle([Notices.raiseId(post)], "read");

  const hide = async (id: string, isHidden: boolean): Promise<void> => {
    const others = feed.value.hidden.filter((one) => one !== id);
    feed.value = { ...feed.value, hidden: isHidden ? [...others, id] : others };
    await $fetch("/api/notices/hidden", { method: "POST", body: { ids: [id], hidden: isHidden } }).catch(
      (error: unknown) => {
        chrome.toast(failReason(error) ?? "Could not keep the card away", "destructive");
        void load();
      },
    );
  };

  const lineFor = ({ slugs = [], keys = [] }: NoticeAim): string | undefined =>
    open.value.find(({ ask }) => (!!ask.slug && slugs.includes(ask.slug)) || keys.includes(keyOf(ask) ?? ""))?.ask.id;

  // A mark that needs you opens what needs you on its card, which the title bar's count opens too.
  const showFor = async (aim: NoticeAim = {}): Promise<void> => {
    $door().isOpen = true;
    const line = lineFor(aim);
    if (!line) return;
    await nextTick();
    document.querySelector(`[data-card="${CSS.escape(line)}"]`)?.scrollIntoView({ block: "nearest" });
  };

  const go = ({ ask }: NoticeEntry): void => {
    const stack = $noticeStack();
    if (ask.kind !== "mention" && ask.kind !== "finished" && stack.reveal(ask.id)) return;
    if (ask.kind === "mention") void stack.reach(ask.detail);
    else if (ask.kind === "update") void $claude().update();
    else if (ask.slug) channel.land({ slug: ask.slug, tab: "document" });
    else if (keyOf(ask)) nav.go({ kind: "conversation", key: keyOf(ask) ?? "" });
  };

  return {
    answer,
    answerFor,
    asks,
    done,
    earlier,
    go,
    hasRaise,
    heard,
    hidden,
    hide,
    load,
    markRead,
    open,
    raises,
    showFor,
  };
});
