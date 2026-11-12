import type { Topics } from "~~/shared/types/events";
import type { NoticeDoneItem, NoticeFeed, NoticeRow } from "~~/shared/types/notices";

export interface NoticeAim {
  slugs?: string[];
  keys?: string[];
}

const ASK_MS = 2400;

const EMPTY: NoticeFeed = {
  raises: [],
  asks: [],
  finished: [],
  updates: [],
  done: [],
  read: [],
  hidden: [],
  earlier: [],
};

export const $notices = defineStore(() => {
  const sc = useSidecar();
  const busy = $busy();
  const channel = $channel();
  const nav = $nav();
  const chrome = useChrome();
  const feed = ref<NoticeFeed>(EMPTY);
  const asked = shallowRef<{ line?: string }>();
  let askTimer: ReturnType<typeof setTimeout> | undefined;

  const open = computed(() => Notices.open({ feed: feed.value, sessions: sc.sessions.value, busy: busy.keys }));
  const raises = computed(() => open.value.filter((row) => row.kind === "raise"));
  const asks = computed(() => feed.value.asks);
  const hidden = computed(() => new Set(feed.value.hidden));
  const earlier = computed(() => Notices.earlier({ feed: feed.value, sessions: sc.sessions.value }));

  const load = async (): Promise<void> => {
    const next = await $fetch<NoticeFeed>("/api/notices").catch(() => undefined);
    if (next) feed.value = next;
  };

  const heard = ({ slug, raised }: Topics["channel.changed"]): void => {
    if (feed.value.raises.filter((one) => one.slug === slug).length !== raised) void load();
  };

  const done = async (rows: NoticeRow[]): Promise<void> => {
    if (!rows.length) return;
    feed.value = { ...feed.value, done: [...feed.value.done, ...rows.map((row) => row.id)] };
    const items = rows.map(({ id, slug, who, where, what }): NoticeDoneItem => ({
      id,
      who,
      where,
      what,
      ...(slug ? { slug } : {}),
    }));
    await $fetch("/api/notices/done", { method: "POST", body: { items } }).catch((error: unknown) => {
      chrome.toast(failReason(error) ?? "Could not mark it done", "destructive");
      void load();
    });
  };

  const hasRaise = (post: string): boolean => raises.value.some((row) => row.id === Notices.raiseId(post));

  const markRead = async (post: string): Promise<void> => {
    const id = Notices.raiseId(post);
    feed.value = { ...feed.value, read: [...feed.value.read, id] };
    await $fetch("/api/notices/read", { method: "POST", body: { ids: [id] } }).catch((error: unknown) => {
      chrome.toast(failReason(error) ?? "Could not mark it read", "destructive");
      void load();
    });
  };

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

  const keyOf = ({ target }: NoticeRow): string | undefined => {
    if (target.kind === "conversation") return target.key;
    return target.kind === "raise" ? target.raise.from : undefined;
  };

  const lineFor = ({ slugs = [], keys = [] }: NoticeAim): string | undefined =>
    open.value.find((row) => (!!row.slug && slugs.includes(row.slug)) || keys.includes(keyOf(row) ?? ""))?.id;

  const showBell = (aim: NoticeAim = {}): void => {
    const line = lineFor(aim);
    asked.value = line ? { line } : {};
    clearTimeout(askTimer);
    askTimer = setTimeout(() => (asked.value = undefined), ASK_MS);
  };

  const go = ({ id, kind, target }: NoticeRow): void => {
    const stack = $noticeStack();
    if (kind !== "raise" && kind !== "finished" && stack.reveal(id)) return;
    if (target.kind === "claude") void $claude().update();
    else if (target.kind === "conversation") nav.go({ kind: "conversation", key: target.key });
    else if (target.kind === "document") channel.land({ slug: target.slug, tab: "document" });
    else void stack.reach(target.raise);
  };

  return { asked, asks, done, earlier, go, hasRaise, heard, hidden, hide, load, markRead, open, raises, showBell };
});
