<script lang="ts" setup>
import { Bell, Check, CircleCheck, Copy, CornerDownRight, Link, MessageSquare } from "@lucide/vue";
import type { MoreItem } from "~/components/channel/more-menu.vue";
import { ROLE_NAME } from "~/components/org/agent-card.vue";
import type { PostItem } from "~/utils/channel-view";

const {
  isFocused = false,
  isPane = false,
  item,
} = defineProps<{
  isFocused?: boolean;
  isPane?: boolean;
  item: PostItem;
}>();
const emit = defineEmits<{ thread: [id: string] }>();

const channel = $channel();
const nav = $nav();
const notices = $notices();
const chrome = useChrome();
const files = computed(() => (item.speaker.kind === "you" ? undefined : item.speaker.key));
const replies = computed(() => (item.thread?.count === 1 ? "1 reply" : `${item.thread?.count ?? 0} replies`));
const canReact = computed(() => !!channel.room && !channel.room.archived);
const chip = computed(() => channel.chipOf(item.speaker));
const chipTip = computed(() =>
  chip.value ? `${ROLE_NAME[chip.value.role]}${chip.value.isGuest ? ", a guest here" : ""}` : undefined,
);
const picker = ref<HTMLElement>();
const more = ref<HTMLElement>();

provide(
  ProseKeys.byline,
  computed(() => `${item.speaker.name} · ${clockOf(item.at)}`),
);

const items = computed((): MoreItem[] => {
  const { name, presence } = item.speaker;
  const canOpen = item.speaker.kind !== "you" && presence !== "removed";
  const canRead = item.raise === "waiting" && notices.hasRaise(item.id);
  return [
    ...(canOpen
      ? [
          {
            icon: MessageSquare,
            key: "open" as const,
            label: `Open ${name}'s conversation`,
            tip: `Open ${name}'s conversation in the tree`,
          },
        ]
      : []),
    ...(canRead
      ? [
          {
            icon: CircleCheck,
            key: "read" as const,
            label: "Mark read",
            tip: "Mark read · clears it from your notifications",
          },
        ]
      : []),
    { icon: Link, key: "link", label: "Copy link", tip: "Copy link · {L}" },
    { icon: Copy, key: "id", label: "Copy id", meta: item.id, tip: "For sidecar task … react, in the CLI" },
  ];
});

const react = (emoji: string): void => {
  picker.value = undefined;
  const own = item.reactions.find((one) => one.emoji === emoji)?.own ?? false;
  void channel.react({ post: item.id, emoji, remove: own });
};

const openPicker = (anchor: HTMLElement): void => {
  more.value = undefined;
  picker.value = picker.value === anchor ? undefined : anchor;
};

const openMore = (anchor: HTMLElement): void => {
  picker.value = undefined;
  more.value = more.value === anchor ? undefined : anchor;
};

const copy = async (text: string, said: string): Promise<void> => {
  await navigator.clipboard
    .writeText(text)
    .then(() => chrome.toast(said))
    .catch(() => chrome.toast("The clipboard refused the copy", "destructive"));
};

const pick = (key: MoreItem["key"]): void => {
  more.value = undefined;
  if (key === "open") nav.go({ kind: "conversation", key: item.speaker.key });
  else if (key === "id") void copy(item.id, `Copied ${item.id}`);
  else if (key === "link" && channel.room)
    void copy(ChannelLink.of({ origin: location.origin, post: item.id, slug: channel.room.slug }), "Copied the link");
  else if (key === "read") void notices.markRead(item.id);
};
</script>

<template>
  <article
    class="post"
    :data-focused="isFocused"
    :data-post="item.id"
    :data-pane="isPane"
    :data-presence="item.speaker.presence"
    :data-raise="item.raise"
  >
    <span class="avatar">
      <ChannelFace is-openable look="plain" :size="isPane ? 32 : 36" :speaker="item.speaker" />
      <span v-if="item.speaker.presence === 'removed'" class="gone" aria-hidden="true" />
    </span>
    <div class="body">
      <div class="head">
        <span class="name" :data-tip="item.speaker.work">{{ item.speaker.name }}</span>
        <span v-if="chip" class="role" :data-tip="chipTip">{{ chip.role }}</span>
        <time class="at" :datetime="item.at">{{ clockOf(item.at) }}</time>
      </div>
      <button
        v-if="item.replyTo && !isPane"
        class="reply-to plain-button focusable"
        data-tip="Open the thread"
        type="button"
        @click="emit('thread', item.replyTo.id)"
      >
        <UiIcon :icon="CornerDownRight" size="xs" /><span class="reply-to-lead">replied to a thread:</span
        ><span class="reply-to-text">{{ item.replyTo.text }}</span>
      </button>
      <Prose v-if="item.text" class="text" :cast="channel.cast" :files-of="files" is-framed :value="item.text" />
      <ProseMediaSet
        v-if="item.pictures.length"
        class="pictures"
        :conversation="files"
        :paths="item.pictures.join('\n')"
      />
      <ProsePage v-for="path in item.pages" :key="path" class="pictures" :conversation="files" :path="path" />
      <ChannelReactions
        :is-locked="!canReact"
        :reactions="item.reactions"
        @add="openPicker"
        @toggle="react($event.emoji)"
      />
      <ChannelFinished v-if="item.isFinished" :item="item" />
      <p v-if="item.reach" class="reach"><UiIcon :icon="Bell" size="xs" />{{ item.reach }}</p>
      <p v-if="item.isBroadcast && isPane" class="reach">
        <UiIcon :icon="CornerDownRight" size="xs" />Also sent to the channel
      </p>
      <div v-for="one in item.outside" :key="one.key" class="token">
        <span class="token-title">{{ one.name }} gets one read, and picks what to spend it on</span>
        <div class="choices">
          <span class="choice" :data-on="false">
            <span class="choice-name">This message</span>
            <span class="choice-meta">1 message</span>
          </span>
          <span class="choice" :data-on="!!one.read">
            <span class="choice-name"><UiIcon v-if="one.read" :icon="Check" size="xs" />The channel up to here</span>
            <span class="choice-meta">{{
              one.read
                ? `${plural(one.lines, "message")} · ${one.name} read it at ${clockOf(one.read)}`
                : plural(one.lines, "message")
            }}</span>
          </span>
        </div>
      </div>
      <button
        v-if="item.thread && !isPane"
        class="thread plain-button focusable"
        data-tip="Open the thread"
        type="button"
        @click="emit('thread', item.id)"
      >
        <span class="stack">
          <ChannelFace v-for="who in item.thread.who" :key="who.key" is-stacked look="plain" :size="20" :speaker="who" />
        </span>
        <span class="count" :data-waiting="item.thread.isWaiting">{{ replies }}</span>
        <span class="last">Last reply {{ clockOf(item.thread.last) }}</span>
      </button>
    </div>
    <ChannelPostBar
      v-if="canReact"
      :can-reply="!isPane"
      :is-more-open="!!more"
      :is-picking="!!picker"
      :reactions="item.reactions"
      @add="openPicker"
      @more="openMore"
      @quick="react"
      @reply="emit('thread', item.id)"
    />
    <LazyChannelEmojiPicker v-if="picker" :anchor="picker" @close="picker = undefined" @pick="react" />
    <LazyChannelMoreMenu v-if="more" :anchor="more" :items="items" @close="more = undefined" @pick="pick" />
  </article>
</template>

<style scoped>
.post {
  @apply relative grid grid-cols-[--spacing(9)_minmax(0,1fr)] gap-x-2.5 px-5 py-2;
}

.post[data-focused="true"],
.post[data-raise="waiting"] {
  --pill-bg: var(--raised);
}

.post:hover :deep(.reactions .add) {
  @apply opacity-100;
}

.post:hover :deep(.bar),
.post:has(:focus-visible) :deep(.bar) {
  @apply opacity-100;
  pointer-events: auto;
}

.post[data-pane="true"] {
  @apply grid-cols-[--spacing(8)_minmax(0,1fr)] px-4;
}

.post[data-focused="true"] {
  @apply mx-2.5 rounded-box bg-sunken px-2.5;
}

@media (hover: hover) and (pointer: fine) {
  .post:hover {
    --pill-bg: var(--raised);
    @apply mx-2.5 rounded-box bg-sunken px-2.5;
  }

  .post[data-pane="true"]:hover {
    @apply mx-1.5;
  }
}

.post[data-raise="waiting"] {
  @apply mx-2.5 rounded-box bg-error-soft px-2.5;
}

.post[data-raise="waiting"][data-pane="true"] {
  @apply mx-1.5;
}

.post[data-raise="waiting"][data-focused="true"] {
  @apply ring-2 ring-error/45 ring-inset;
}

.avatar {
  @apply flex flex-col items-center gap-1.5 justify-self-end pt-0.5;
}

.gone {
  @apply h-0.75 w-4 rounded-full bg-border-strong;
}

.body {
  @apply flex min-w-0 flex-col gap-0.75;
}

.head {
  @apply flex flex-wrap items-baseline gap-1.75;
}

.name {
  @apply typo-body font-extrabold tracking-tight text-fg;
}

.post[data-presence="removed"] .name {
  @apply text-subtle;
}

.post[data-presence="removed"] .text {
  @apply text-muted;
}

.role {
  @apply flex-none rounded-sm bg-sunken px-1.25 py-px typo-mono-pico font-semibold tracking-wide text-muted;
}

.at {
  @apply typo-mono-micro text-subtle;
}

.text {
  @apply typo-body leading-relaxed text-pretty text-fg;
}

.pictures {
  @apply w-full;
}

.reply-to {
  @apply flex min-w-0 items-center gap-1.5 self-start border-0 bg-transparent p-0 text-left typo-caption text-muted;
}

.reply-to-lead {
  @apply flex-none;
}

.reply-to-text {
  @apply min-w-0 truncate text-primary-deep;
}

@media (hover: hover) and (pointer: fine) {
  .reply-to:hover .reply-to-text {
    @apply underline underline-offset-2;
  }
}

.reach {
  @apply m-0 flex items-center gap-1.5 typo-mono-micro font-medium tracking-wide text-muted;
}

.token {
  @apply mt-1.5 flex max-w-130 flex-col gap-2 rounded-xl border border-border bg-canvas px-3 pt-2.5 pb-3;
}

.token-title {
  @apply typo-caption-strong text-fg;
}

.choices {
  @apply grid grid-cols-2 gap-1.5;
}

.choice {
  @apply flex flex-col gap-0.75 rounded-lg border border-border bg-raised px-2.5 py-2;
}

.choice[data-on="true"] {
  @apply border-border-strong;
}

.choice-name {
  @apply flex items-center gap-1.5 typo-caption-medium text-muted;
}

.choice[data-on="true"] .choice-name {
  @apply text-fg;
}

.choice-meta {
  @apply typo-mono-micro text-muted;
}

.thread {
  @apply -ml-1.5 inline-flex h-7.5 items-center gap-2 self-start rounded-lg border border-transparent bg-transparent pr-2.5 pl-1.5 transition-colors duration-(--duration-fast) ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .thread:hover {
    @apply border-border bg-raised;
  }
}

.stack {
  @apply inline-flex items-center;
}

.stack > :not(:first-child) {
  @apply -ml-1.5;
}

.count {
  @apply typo-caption-strong whitespace-nowrap text-primary-deep;
}

.count[data-waiting="true"] {
  @apply text-error;
}

.last {
  @apply typo-caption whitespace-nowrap text-muted;
}

@media (prefers-reduced-motion: reduce) {
  .thread {
    @apply transition-none;
  }
}
</style>
