<script lang="ts" setup>
import { ErrorLine } from "@cela/design";
import type { PostItem } from "~/utils/channel/post";

const {
  isRoot = false,
  isWhole = false,
  item,
} = defineProps<{
  /** A post in the channel is a card of its own that opens its thread. */
  isRoot?: boolean;
  /** Its thread is open, so all of it is read there. */
  isWhole?: boolean;
  item: PostItem;
}>();

const channel = $channel();
const copy = useCopy();
const helpers = $helper();

const isYou = computed(() => item.speaker.kind === "you");
const isLittle = computed(() => item.speaker.role === "OA");
const files = computed(() => (isYou.value ? undefined : item.speaker.key));
const canReact = computed(() => !!channel.room && !channel.room.archived && !item.id.startsWith("held:"));
const isOpen = ref(channel.mark === item.id);
// What Chief of Staff told a little one is the little one's to read, so only its title stands open.
const isBrief = computed(() => !isYou.value && !!helpers.of(item.id));
const shown = computed(() => {
  if (isBrief.value) return 1;
  return isWhole ? undefined : item.shown;
});
const reveal = computed(() => {
  if (isBrief.value) return "The brief";
  return isOpen.value ? "Less" : "More";
});
const isAsked = computed(() => item.answers.length > 0 && canReact.value);
const isActive = computed(() => isRoot && channel.thread === item.id);
const place = computed(() =>
  isYou.value || !channel.room ? undefined : { by: item.speaker.key, id: item.id, channel: channel.room.slug },
);

provide(
  ProseKeys.byline,
  computed(() => `${item.speaker.name} · ${When.stamp(item.at)}`),
);

watch(
  () => channel.mark === item.id,
  (isMarked) => {
    if (isMarked) isOpen.value = true;
  },
);

const picker = ref<HTMLElement>();
const openPicker = (anchor: HTMLElement): void => {
  picker.value = picker.value === anchor ? undefined : anchor;
};

const react = (emoji: string): void => {
  picker.value = undefined;
  const own = item.reactions.find((one) => one.emoji === emoji)?.own ?? false;
  void channel.react({ post: item.id, emoji, remove: own });
};

const copyLink = (): void => {
  if (!channel.room) return;
  void copy(ChannelLink.of({ origin: location.origin, post: item.id, slug: channel.room.slug }), "Copied the link");
};
</script>

<template>
  <article
    class="post"
    :data-active="isActive"
    :data-by="item.speaker.kind"
    :data-following="item.isFollowing"
    :data-marked="item.id === channel.mark"
    :data-post="item.id"
    :data-root="isRoot"
  >
    <span class="face" :data-little="isLittle && !item.isFollowing">
      <ChannelFace
        v-if="!item.isFollowing"
        is-openable
        look="faded"
        :size="isLittle ? 24 : 36"
        :speaker="item.speaker"
      />
    </span>
    <div class="says">
      <ChannelBy v-if="!item.isFollowing" :at="item.at" :speaker="item.speaker" />
      <MarkdownMessage
        v-if="item.text"
        class="text"
        :data-cut="!!shown && !isOpen"
        :cast="channel.cast"
        :files-of="files"
        is-framed
        :post="place"
        :shown="isOpen ? undefined : shown"
        :value="item.text"
      />
      <ConversationReveal v-if="shown" v-model:open="isOpen" class="more" :label="reveal" />
      <MarkdownMediaSet v-if="item.pictures.length" :conversation="files" :paths="item.pictures.join('\n')" />
      <MarkdownPage v-for="path in item.pages" :key="path" :conversation="files" :path="path" />
      <ConversationAttached
        v-if="item.attached.length"
        class="attached"
        :attached="item.attached"
        :conversation="item.speaker.key"
      />
      <ChannelPostReactions
        :is-locked="!canReact"
        :reactions="item.reactions"
        @add="openPicker"
        @toggle="react($event.emoji)"
      />
      <ChannelPostFinished v-if="item.isFinished" :item="item" />
      <ErrorLine v-if="item.missed" :text="item.missed" />
      <ChannelPostAnswers v-if="isAsked" :item="item" />
      <ErrorLine v-if="channel.failures[item.id]" :text="channel.failures[item.id] ?? ''" />
      <ChannelPostReplies v-if="isRoot && (item.thread.count || !isAsked)" :item="item" />
    </div>
    <ChannelPostBar
      v-if="canReact"
      :is-picking="!!picker"
      :reactions="item.reactions"
      @add="openPicker"
      @link="copyLink"
      @quick="react"
    />
    <LazyChannelPostEmojiPicker v-if="picker" :anchor="picker" @close="picker = undefined" @pick="react" />
  </article>
</template>

<style scoped>
.post {
  @apply relative flex gap-3 rounded-lg transition-colors duration-base ease-out;
}

.post[data-following="true"] {
  @apply -mt-3;
}

.post[data-root="true"] {
  @apply bg-surface-raised/50 px-4 pt-3.5 pb-2.5 [--ink-fill:var(--surface)];
}

.post[data-active="true"],
.post[data-marked="true"] {
  @apply bg-surface-raised;
}

.face {
  @apply w-9 flex-none pt-0.5;
}

.face[data-little="true"] {
  @apply grid h-9.5 place-items-center;
}

.says {
  @apply flex min-w-0 flex-1 flex-col gap-1;
}

.text {
  @apply max-w-170 ink-text-body-lg wrap-anywhere;
}

.attached {
  @apply mt-1 max-w-110;
}

/* A report of one long paragraph is cut within it. */
.text[data-cut="true"] {
  @apply line-clamp-3;
}

.post:hover > :deep(.bar),
.post:has(:focus-visible) > :deep(.bar) {
  @apply pointer-events-auto opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .post {
    @apply transition-none;
  }
}
</style>
