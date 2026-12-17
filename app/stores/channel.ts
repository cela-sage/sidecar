import { useLocalStorage } from "@vueuse/core";
import type { Channel, ChannelPost } from "~~/shared/types/channel";
import type { Topics } from "~~/shared/types/events";
import type { ComposerRoster } from "~/components/composer/input.vue";
import type { Cast, Speaker } from "~/utils/channel/cast";
import type { MemberChip, RoomKind } from "~/utils/channel/members";
import type { ChannelTab } from "~/utils/channel/view";

export interface Landing {
  slug: string;
  post?: string;
  tab?: ChannelTab;
  thread?: string;
  pair?: string;
  dm?: string;
  asking?: string;
}

const MARK_MS = 2400;

export interface PostInput {
  slug: string;
  text: string;
  thread?: string;
  broadcast?: boolean;
}

export type Saying = Omit<PostInput, "slug">;

export interface Reacting {
  post: string;
  emoji: string;
  remove?: boolean;
}

export const $channel = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const ticket = $ticket();
  const busy = $busy();
  const room = ref<Channel>();
  const tab = ref<ChannelTab>("messages");
  const thread = ref<string>();
  const isMembers = ref(false);
  const mark = ref<string>();
  const pair = ref<string>();
  const asked = ref<string>();
  const since = ref<string>();
  const isSending = ref(false);
  const seen = useLocalStorage<Record<string, string>>("sc:channel-seen", {});
  const used = useLocalStorage<Record<string, number>>("sc:emoji-used", {});
  let landing: Landing | undefined;
  let isFirstRead = false;
  let markTimer: ReturnType<typeof setTimeout> | undefined;

  const cast = computed<Cast>(() => (room.value ? ChannelCast.castOf(room.value, sc.sessions.value) : new Map()));

  const kind = computed((): RoomKind => ChannelMembers.kindOf(sc.catalogue.value, task.slug));

  const chipOf = (who: Speaker): MemberChip | undefined =>
    ChannelMembers.chipOf({
      role: who.role,
      isGuest: !!room.value?.members.find((one) => one.key === who.key)?.guest,
    });

  const artifacts = computed(() =>
    room.value
      ? ChannelArtifacts.of({ cast: cast.value, catalogue: sc.catalogue.value, channel: room.value })
      : { sections: [], total: 0 },
  );

  const working = computed(() => {
    const doing = Object.entries(busy.keys).flatMap(([key, one]) => (one.doing ? [key] : []));
    const busyNow = room.value?.members.flatMap((one) => (one.status === "busy" ? [one.key] : [])) ?? [];
    return new Set([...doing, ...busyNow]);
  });

  const roster = computed<ComposerRoster | undefined>(() => {
    const channel = room.value;
    if (!channel) return undefined;
    return {
      offer: (query) =>
        ChannelPicker.offer({ channel, cast: cast.value, query, busy: working.value, projects: task.projects }),
      tones: (text) => ChannelCast.tonesOf(text, cast.value),
    };
  });

  const read = (slug: string): Promise<Channel> => $fetch<Channel>(`/api/tasks/${encodeURIComponent(slug)}/channel`);

  const send = ({ slug, text, thread: root, broadcast = false }: PostInput): Promise<ChannelPost> =>
    $fetch<ChannelPost>(`/api/tasks/${encodeURIComponent(slug)}/channel`, {
      method: "POST",
      body: { text, ...(root ? { thread: root } : {}), ...(root && broadcast ? { broadcast } : {}) },
    });

  const markSeen = (): void => {
    const latest = room.value && ChannelView.latestOf(room.value);
    if (room.value && latest && tab.value === "messages") seen.value = { ...seen.value, [room.value.slug]: latest };
  };

  const load = async (): Promise<void> => {
    const at = task.slug;
    if (!at) return;
    const got = await read(at).catch(() => undefined);
    if (task.slug !== at || !got) return;
    room.value = got;
    if (thread.value) thread.value = ChannelView.rootOf(got, thread.value);
    if (isFirstRead && !ChannelView.firstNewOf(got.lines, since.value)) since.value = ChannelView.latestOf(got);
    isFirstRead = false;
    markSeen();
  };

  const jump = (id: string): void => {
    const root = room.value && ChannelView.rootOf(room.value, id);
    tab.value = "messages";
    if (root && root !== id) thread.value = root;
    markOf(id);
  };

  const markOf = (id: string): void => {
    mark.value = id;
    clearTimeout(markTimer);
    markTimer = setTimeout(() => (mark.value = undefined), MARK_MS);
  };

  const arrive = (slug: string): void => {
    const wanted = landing?.slug === slug ? landing : undefined;
    landing = undefined;
    tab.value = wanted?.tab ?? ChannelView.tabFor(Tasks.of(sc.catalogue.value).find((one) => one.slug === slug));
    thread.value = wanted?.thread;
    isMembers.value = false;
    pair.value = wanted?.pair;
    asked.value = wanted?.asking;
    since.value = seen.value[slug];
    isFirstRead = true;
    if (room.value?.slug !== slug) room.value = undefined;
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
  const reactFailures = ref<Partial<Record<string, string>>>({});
  // A post or a reaction that failed keeps its sentence, the post's for the composer and a reaction's by the post it was for.
  const post = async (saying: Saying): Promise<boolean> => {
    postFailure.value = undefined;
    const slug = task.slug;
    if (!slug || isSending.value || !saying.text.trim()) return false;
    isSending.value = true;
    try {
      await send({ slug, ...saying });
    } catch (error) {
      postFailure.value = failLine(error, "Could not post in the channel");
      return false;
    } finally {
      isSending.value = false;
    }
    await load();
    return true;
  };

  const react = async ({ post: id, emoji, remove = false }: Reacting): Promise<boolean> => {
    const slug = task.slug;
    if (!slug) return false;
    reactFailures.value = { ...reactFailures.value, [id]: undefined };
    try {
      await $fetch(`/api/tasks/${encodeURIComponent(slug)}/react`, {
        method: "POST",
        body: { post: id, emoji, ...(remove ? { remove } : {}) },
      });
    } catch (error) {
      reactFailures.value = { ...reactFailures.value, [id]: failLine(error, "Could not react") };
      return false;
    }
    if (!remove) used.value = { ...used.value, [emoji]: (used.value[emoji] ?? 0) + 1 };
    await load();
    return true;
  };

  const heard = ({ slug }: Topics["channel.changed"]): void => {
    if (slug === task.slug) void load();
  };

  watch(
    () => task.slug,
    (slug) => {
      if (slug) arrive(slug);
      else room.value = undefined;
    },
    { immediate: true },
  );
  watch(tab, markSeen);
  watch(thread, (root) => {
    if (root) isMembers.value = false;
  });

  const toggleMembers = (): void => {
    isMembers.value = !isMembers.value;
    if (isMembers.value) thread.value = undefined;
  };

  return {
    postFailure,
    reactFailures,
    artifacts,
    asked,
    cast,
    chipOf,
    heard,
    isMembers,
    isSending,
    jump,
    kind,
    land,
    load,
    mark,
    pair,
    post,
    react,
    read,
    room,
    roster,
    seen,
    send,
    since,
    tab,
    thread,
    toggleMembers,
    used,
  };
});
