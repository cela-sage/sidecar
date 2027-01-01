import { refAutoReset } from "@vueuse/core";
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

export type ChannelBeside =
  { kind: "document" } | { kind: "dms"; pair?: string } | { kind: "made" } | { kind: "thread"; root: string };

const MARK_MS = 2400;

export interface Saying {
  text: string;
  thread?: string;
}

export interface KeptWords extends Saying {
  slug: string;
}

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
  const sidecar = $sidecar();
  const task = $task();
  const ticket = $ticket();
  const got = ref<Channel>();
  const held = ref<ChannelPost[]>([]);
  const room = computed(() =>
    got.value && held.value.length ? ChannelView.holding(got.value, held.value) : got.value,
  );
  const beside = ref<ChannelBeside>();
  const page = ref<string>();
  const mark = refAutoReset<string | undefined>(undefined, MARK_MS);
  const drafts = ref<Partial<Record<string, string>>>({});
  const focusAsked = ref(0);
  const since = ref<string>();
  const saved = $saved();
  const kept = new Map<string, Channel>();
  let landing: Landing | undefined;
  let isFirstRead = false;

  const cast = computed<Cast>(() => (room.value ? ChannelCast.castOf(room.value, sidecar.sessions) : new Map()));

  const kind = computed((): RoomKind => ChannelKind.of(sidecar.catalogue, task.slug));

  const thread = computed(() => (beside.value?.kind === "thread" ? beside.value.root : undefined));
  const crew = computed(() => (room.value ? ChannelView.crewOf(room.value, cast.value) : []));

  const draft = computed({
    get: () => drafts.value[thread.value ?? task.slug ?? ""] ?? "",
    set: (text) => (drafts.value = { ...drafts.value, [thread.value ?? task.slug ?? ""]: text }),
  });

  const artifacts = computed(() =>
    room.value ? ChannelArtifacts.of({ cast: cast.value, catalogue: sidecar.catalogue, channel: room.value }) : [],
  );

  const roster = computed<ComposerRoster | undefined>(() => {
    if (!room.value) return undefined;
    return {
      members: crew.value.map((one) => one.key),
      namesIn: (said) => PromptNames.speakers(said, cast.value),
    };
  });

  const { run: read } = useAction(api.channel.read);
  const { run: send } = useAction(api.channel.send);
  const { run: sendReaction } = useAction(api.channel.react);

  const see = (slug: string, at = new Date().toISOString()): void => {
    saved.channel.seen = { ...saved.channel.seen, [slug]: at };
  };

  const markSeen = (): void => {
    const latest = room.value && ChannelView.latestOf(room.value);
    if (room.value && latest) see(room.value.slug, latest);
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

  const back = (): void => {
    if (page.value) page.value = undefined;
    else if (beside.value?.kind === "dms" && beside.value.pair) beside.value = { kind: "dms" };
    else beside.value = undefined;
  };

  const showPage = (at: string): boolean => {
    const isPage = !!task.slug && sidecar.catalogue.some((one) => one.slug === at && one.kind !== "web");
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
    since.value = saved.channel.seen[slug];
    isFirstRead = true;
    if (got.value?.slug !== slug) got.value = kept.get(slug);
    const settle = async (): Promise<void> => {
      await load();
      if (wanted?.post) jump(wanted.post);
      else if (wanted?.dm) markOf(wanted.dm);
    };
    void settle();
  };

  const fieldOf = async ({ slug, thread: root = slug }: Omit<KeptWords, "text">): Promise<string> => {
    const now = await read(slug).catch(() => undefined);
    return now ? (ChannelView.rootOf(now, root) ?? slug) : root;
  };

  /** Puts words in the field of a thread, above what stands there, for the user to send. */
  const keepWords = async ({ slug, text, thread: root }: KeptWords): Promise<void> => {
    if (ChannelKind.isOfChief(sidecar.catalogue, slug)) {
      const at = root && $helper().of(root) ? root : $chief().talk;
      return $composer().draft.keepWords(at, text);
    }
    const at = await fieldOf({ slug, ...filled({ thread: root }) });
    drafts.value = { ...drafts.value, [at]: [text, drafts.value[at]].filter(Boolean).join("\n\n") };
    focusAsked.value += 1;
  };

  const landAtChief = ({ post, thread: root }: Landing): void => {
    const chief = $chief();
    const id = root ?? post;
    if (id && $helper().of(id)) chief.openJob(id);
    else chief.call();
  };

  const land = (to: Landing): void => {
    if (ChannelKind.isOfChief(sidecar.catalogue, to.slug)) return landAtChief(to);
    const run = (): void => {
      if (ticket.isTicket(to.slug)) return ticket.open(to.slug);
      landing = to;
      if (task.slug === to.slug) arrive(to.slug);
      else task.show({ slug: to.slug });
    };
    void $chief().cross({ isInto: false, run });
  };

  const postFailure = ref<string>();
  const failures = ref<Partial<Record<string, string>>>({});

  const deliver = async (saying: Saying): Promise<string | undefined> => {
    const slug = task.slug;
    if (!slug || !saying.text.trim()) return "There is nothing to post";
    const mine = ChannelPosted.mine(saying);
    held.value = [...held.value, mine];
    let failure: string | undefined;
    await send(slug, saying).catch((error: unknown) => {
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
      await sendReaction(slug, { emoji, post: id, ...filled({ remove }) });
    } catch (error) {
      failures.value = { ...failures.value, [id]: failLine(error, "Could not react") };
      return false;
    }
    if (!remove)
      saved.channel.emojiUsed = { ...saved.channel.emojiUsed, [emoji]: (saved.channel.emojiUsed[emoji] ?? 0) + 1 };
    await load();
    return true;
  };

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
    keepWords,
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
    see,
    show,
    showPage,
    since,
    thread,
    warm,
  };
});
