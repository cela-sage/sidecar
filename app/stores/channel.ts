import { useLocalStorage } from "@vueuse/core";
import type { Channel, ChannelPost } from "~~/shared/types/channel";
import type { AskReply } from "~~/shared/types/asks";
import type { Topics } from "~~/shared/types/events";
import type { ComposerRoster } from "~/components/composer/input.vue";
import type { Cast } from "~/utils/channel/cast";
import type { RoomKind } from "~/utils/channel/kind";

export interface Landing {
  slug: string;
  post?: string;
  thread?: string;
  pair?: string;
  dm?: string;
  asking?: string;
}

/** What stands on the channel's right: one post's thread, what its agents made, what they told each other or its document. */
export type ChannelBeside =
  { kind: "document" } | { kind: "dms"; pair?: string } | { kind: "made" } | { kind: "thread"; root: string };

const MARK_MS = 2400;

export interface PostInput {
  slug: string;
  text: string;
  thread?: string;
}

export type Saying = Omit<PostInput, "slug">;

export interface Reacting {
  post: string;
  emoji: string;
  remove?: boolean;
}

export interface Answering {
  post: string;
  reply: AskReply;
  thread: string;
}

export const $channel = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const ticket = $ticket();
  const got = ref<Channel>();
  const held = ref<ChannelPost[]>([]);
  const room = computed(() =>
    got.value && held.value.length ? ChannelView.holding(got.value, held.value) : got.value,
  );
  const beside = ref<ChannelBeside>();
  const page = ref<string>();
  const mark = ref<string>();
  const drafts = ref<Partial<Record<string, string>>>({});
  const focusAsked = ref(0);
  const since = ref<string>();
  const seen = useLocalStorage<Record<string, string>>("sc:channel-seen", {});
  const used = useLocalStorage<Record<string, number>>("sc:emoji-used", {});
  const kept = new Map<string, Channel>();
  let landing: Landing | undefined;
  let isFirstRead = false;
  let markTimer: ReturnType<typeof setTimeout> | undefined;

  const cast = computed<Cast>(() => (room.value ? ChannelCast.castOf(room.value, sc.sessions.value) : new Map()));

  const kind = computed((): RoomKind => ChannelKind.of(sc.catalogue.value, task.slug));

  const thread = computed(() => (beside.value?.kind === "thread" ? beside.value.root : undefined));
  const crew = computed(() => (room.value ? ChannelView.crewOf(room.value, cast.value) : []));

  const draft = computed({
    get: () => drafts.value[thread.value ?? task.slug ?? ""] ?? "",
    set: (text) => (drafts.value = { ...drafts.value, [thread.value ?? task.slug ?? ""]: text }),
  });

  const artifacts = computed(() =>
    room.value ? ChannelArtifacts.of({ cast: cast.value, catalogue: sc.catalogue.value, channel: room.value }) : [],
  );

  const roster = computed<ComposerRoster | undefined>(() => {
    if (!room.value) return undefined;
    return {
      members: crew.value.map((one) => one.key),
      tones: (text) => ChannelCast.tonesOf(text, cast.value),
    };
  });

  const read = (slug: string): Promise<Channel> => $fetch<Channel>(`/api/tasks/${encodeURIComponent(slug)}/channel`);

  const send = ({ slug, text, thread: root }: PostInput): Promise<ChannelPost> =>
    $fetch<ChannelPost>(`/api/tasks/${encodeURIComponent(slug)}/channel`, {
      method: "POST",
      body: { text, ...(root ? { thread: root } : {}) },
    });

  const markSeen = (): void => {
    const latest = room.value && ChannelView.latestOf(room.value);
    if (room.value && latest) seen.value = { ...seen.value, [room.value.slug]: latest };
  };

  const load = async (): Promise<void> => {
    const at = task.slug;
    if (!at) return;
    const now = await read(at).catch(() => undefined);
    if (now) kept.set(at, now);
    if (task.slug !== at || !now) return;
    got.value = now;
    const root = thread.value && ChannelView.rootOf(now, thread.value);
    if (thread.value) beside.value = root ? { kind: "thread", root } : undefined;
    if (isFirstRead && !ChannelView.firstNewOf(now.lines, since.value)) since.value = ChannelView.latestOf(now);
    isFirstRead = false;
    markSeen();
  };

  /** Reads a channel the pointer is on its way to, so its first press opens on its posts. */
  const warm = async (slug: string): Promise<void> => {
    if (kept.has(slug)) return;
    const now = await read(slug).catch(() => undefined);
    if (now && !kept.has(slug)) kept.set(slug, now);
  };

  const show = (next: ChannelBeside): void => {
    page.value = undefined;
    beside.value = next;
  };

  const openThread = (root: string): void => {
    show({ kind: "thread", root });
    focusAsked.value += 1;
  };

  // The page folds first, then what stood beside the channel, so Esc always goes one step back.
  const back = (): void => {
    if (page.value) page.value = undefined;
    else if (beside.value?.kind === "dms" && beside.value.pair) beside.value = { kind: "dms" };
    else beside.value = undefined;
  };

  const showPage = (at: string): boolean => {
    const isPage = !!task.slug && sc.catalogue.value.some((one) => one.slug === at && one.kind !== "web");
    if (isPage) page.value = at;
    return isPage;
  };

  const jump = (id: string): void => {
    const root = room.value && ChannelView.rootOf(room.value, id);
    if (root && root !== id) openThread(root);
    markOf(id);
  };

  const markOf = (id: string): void => {
    mark.value = id;
    clearTimeout(markTimer);
    markTimer = setTimeout(() => (mark.value = undefined), MARK_MS);
  };

  const besideOf = ({ thread: root, pair }: Partial<Landing> = {}): ChannelBeside | undefined => {
    if (root) return { kind: "thread", root };
    return pair ? { kind: "dms", pair } : undefined;
  };

  const arrive = (slug: string): void => {
    const wanted = landing?.slug === slug ? landing : undefined;
    landing = undefined;
    page.value = undefined;
    beside.value = besideOf(wanted);
    if (wanted?.asking) drafts.value = { ...drafts.value, [slug]: `${wanted.asking} ${drafts.value[slug] ?? ""}` };
    focusAsked.value += 1;
    since.value = seen.value[slug];
    isFirstRead = true;
    if (got.value?.slug !== slug) got.value = kept.get(slug);
    const settle = async (): Promise<void> => {
      await load();
      if (wanted?.post) jump(wanted.post);
      else if (wanted?.dm) markOf(wanted.dm);
    };
    void settle();
  };

  const land = (to: Landing): void => {
    if (ticket.isTicket(to.slug)) {
      ticket.open(to.slug);
      return;
    }
    landing = to;
    if (task.slug === to.slug) arrive(to.slug);
    else task.show({ slug: to.slug });
  };

  const postFailure = ref<string>();
  const failures = ref<Partial<Record<string, string>>>({});

  const deliver = async (saying: Saying): Promise<string | undefined> => {
    const slug = task.slug;
    if (!slug || !saying.text.trim()) return "There is nothing to post";
    const mine = ChannelPosted.mine(saying);
    held.value = [...held.value, mine];
    let failure: string | undefined;
    await send({ slug, ...saying }).catch((error: unknown) => {
      failure = failLine(error, "Could not post in the channel");
    });
    if (!failure) await load();
    held.value = held.value.filter((one) => one.id !== mine.id);
    return failure;
  };

  const post = async (saying: Saying): Promise<boolean> => {
    postFailure.value = undefined;
    postFailure.value = await deliver(saying);
    return !postFailure.value;
  };

  const react = async ({ post: id, emoji, remove = false }: Reacting): Promise<boolean> => {
    const slug = task.slug;
    if (!slug) return false;
    failures.value = { ...failures.value, [id]: undefined };
    try {
      await $fetch(`/api/tasks/${encodeURIComponent(slug)}/react`, {
        method: "POST",
        body: { post: id, emoji, ...(remove ? { remove } : {}) },
      });
    } catch (error) {
      failures.value = { ...failures.value, [id]: failLine(error, "Could not react") };
      return false;
    }
    if (!remove) used.value = { ...used.value, [emoji]: (used.value[emoji] ?? 0) + 1 };
    await load();
    return true;
  };

  /** Answers a post that waits on you, a yes or a no as a reaction and words as a reply. */
  const answer = async ({ post: id, reply: { pick, text }, thread: root }: Answering): Promise<void> => {
    if (pick) await react({ post: id, emoji: pick });
    if (text) failures.value = { ...failures.value, [id]: await deliver({ text, thread: root }) };
  };

  const heard = ({ slug }: Topics["channel.changed"]): void => {
    if (slug === task.slug) void load();
  };

  watch(
    () => task.slug,
    (slug) => {
      if (slug) arrive(slug);
      else got.value = undefined;
    },
    { immediate: true },
  );
  return {
    answer,
    artifacts,
    back,
    beside,
    cast,
    crew,
    draft,
    failures,
    focusAsked,
    heard,
    jump,
    kind,
    land,
    load,
    mark,
    openThread,
    page,
    post,
    postFailure,
    react,
    read,
    room,
    roster,
    seen,
    show,
    showPage,
    since,
    thread,
    used,
    warm,
  };
});
