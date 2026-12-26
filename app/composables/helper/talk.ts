import type { Helper } from "~~/shared/types/helper";
import { talkOf, type SpotReactions, type Talk } from "~/composables/conversation";
import { HelperThread } from "~/utils/helper/thread";

export interface HelperTalk {
  /** Writes in the thread, which starts a new little one where the last one went home. */
  say: (text: string) => Promise<void>;
  talk: Talk;
}

/** The thread of a little one, as a chat to read and write in outside its room. */
export const useHelperTalk = (helperOf: () => Helper): HelperTalk => {
  const sidecar = $sidecar();
  const { delivery } = $composer();
  const { data: room, refresh } = useApi(() => api.channel.read(helperOf().room), { watch: () => helperOf().room });
  const { run: send } = useAction(api.channel.send);
  const { run: sendReaction } = useAction(api.channel.react);
  const failures = ref<Partial<Record<string, string>>>({});
  const key = computed(() => helperOf().id);

  useEvents().on("channel.changed", ({ data }) => {
    if (data.slug === helperOf().room) void refresh();
  });

  const cast = computed(() => ChannelCast.castOf(room.value ?? { members: [], removed: [] }, sidecar.sessions));
  const posts = computed(() => HelperThread.postsOf(helperOf(), room.value));
  const blocks = computed(() => HelperThread.blocksOf({ cast: cast.value, helper: helperOf(), posts: posts.value }));

  const say = async (text: string): Promise<void> => {
    const { id: thread, room: slug } = helperOf();
    const sent = delivery.note(thread, text);
    try {
      await send(slug, { text, thread });
      await refresh();
    } finally {
      delivery.drop(sent);
    }
  };

  const postAt = (spot: string) => posts.value.find((post) => HelperThread.spotOf(post) === spot);
  const reactionsOf: SpotReactions["reactionsOf"] = (spot) => {
    const post = postAt(spot);
    return post ? ChannelPosted.reactionsOf(post, cast.value) : [];
  };
  const react: SpotReactions["react"] = async ({ spot }, emoji) => {
    const post = postAt(spot)?.id;
    if (!post) return;
    const remove = reactionsOf(spot).some((one) => one.own && one.emoji === emoji);
    failures.value = { ...failures.value, [spot]: undefined };
    await sendReaction(helperOf().room, { emoji, post, ...filled({ remove }) }).catch((error: unknown) => {
      failures.value = { ...failures.value, [spot]: failLine(error, "Could not react") };
    });
    await refresh();
  };

  return {
    say,
    talk: talkOf({
      blocks,
      conversation: computed(() => HelperJob.keyOf(helperOf())),
      hears: true,
      isRead: computed(() => !!room.value),
      key,
      pending: computed(() => delivery.sent.filter((one) => one.key === key.value)),
      reactions: { failureOf: (spot) => failures.value[spot], react, reactionsOf },
    }),
  };
};
