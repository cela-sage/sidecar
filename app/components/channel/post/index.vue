<script lang="ts" setup>
import { Button, ErrorLine, Icon, Message, QuestionCard } from "@cela/design";
import { Handles } from "~~/shared/utils/handles";
import { Plain } from "~~/shared/utils/plain";
import { agentOf } from "~/components/channel/face.vue";
import type { MoreItem } from "~/components/channel/post/more-menu.vue";
import type { PostItem } from "~/utils/channel/view";

const SENTENCE = /^(.+?[.?!])(\s|$)/;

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
const sc = useSidecar();
const nav = $nav();
const copy = useCopy();
const files = computed(() => (item.speaker.kind === "you" ? undefined : item.speaker.key));
const canReact = computed(() => !!channel.room && !channel.room.archived);
const agent = computed(() => agentOf(item.speaker));
const time = computed(() => When.stamp(item.at));
const isFollow = computed(() => !isPane && !item.opensGroup);
const isYou = computed(() => item.speaker.kind === "you");
const isAsking = computed(() => item.raise === "waiting");

const aimed = computed(() => {
  const plain = Plain.of(item.text).trim();
  const names: string[] = [];
  let cursor = 0;
  for (const { start, end, word } of Handles.of(plain)) {
    if (plain.slice(cursor, start).trim()) break;
    const mark = ChannelCast.markOf(word, channel.cast);
    if (!mark || mark.tone === "boss") break;
    names.push(mark.speaker?.name ?? "everyone");
    cursor = end;
  }
  return { names, text: plain.slice(cursor).trim() };
});

const named = (text: string): string => {
  let out = text;
  for (const { start, end, word } of Handles.of(text).toReversed()) {
    const label = ChannelCast.markOf(word, channel.cast)?.label;
    if (label) out = `${out.slice(0, start)}${label}${out.slice(end)}`;
  }
  return out;
};

const summary = computed(() => {
  const plain = named(aimed.value.text);
  if (!plain) return item.pictures.length ? "Shared a picture" : "Shared a page";
  return plain.match(SENTENCE)?.[1] ?? plain;
});
const reach = computed(() =>
  item.reach && (item.reach.includes(" · ") || !aimed.value.names.length) ? item.reach : undefined,
);
const hasFoot = computed(
  () => !!(reach.value || item.reactions.length || item.isFinished || item.outside.length || item.thread),
);
const answers = computed(() => [
  { label: "Yes", reason: `Reacts with a check, and ${item.speaker.name} goes on` },
  { label: "No", reason: `Reacts with a cross, and ${item.speaker.name} stops` },
]);
const kicker = computed(() =>
  isPane ? `${item.speaker.name} asks · ${time.value}` : `${item.speaker.name} asks, in # ${channel.room ? Tasks.saidOf(sc.catalogue.value, channel.room.slug) : ""}`,
);

provide(
  ProseKeys.byline,
  computed(() => `${item.speaker.name} · ${time.value}`),
);

const items = computed((): MoreItem[] => {
  const { name, presence } = item.speaker;
  const canOpen = !isYou.value && presence !== "removed";
  return [
    ...(canOpen ? [{ key: "open" as const, label: `Open ${name}'s conversation` }] : []),
    { key: "link", label: "Copy link", kbd: "L" },
    { key: "id", label: "Copy id" },
  ];
});

const picker = ref<HTMLElement>();
const isMoreOpen = ref(false);

const react = (emoji: string): void => {
  picker.value = undefined;
  const own = item.reactions.find((one) => one.emoji === emoji)?.own ?? false;
  void channel.react({ post: item.id, emoji, remove: own });
};

const answer = (choice: number | "other"): void => {
  if (choice === "other") return emit("thread", item.id);
  react(choice === 0 ? "✅" : "❌");
};

const openPicker = (anchor: HTMLElement): void => {
  isMoreOpen.value = false;
  picker.value = picker.value === anchor ? undefined : anchor;
};

const pick = (key: MoreItem["key"]): void => {
  isMoreOpen.value = false;
  if (key === "open") nav.go({ kind: "conversation", key: item.speaker.key });
  else if (key === "id") void copy(item.id, `Copied ${item.id}`);
  else if (key === "link" && channel.room)
    void copy(ChannelLink.of({ origin: location.origin, post: item.id, slug: channel.room.slug }), "Copied the link");
};
</script>

<template>
  <article
    class="post"
    :data-focused="isFocused"
    :data-follow="isFollow"
    :data-post="item.id"
    :data-pane="isPane"
    :data-presence="item.speaker.presence"
    :data-raise="item.raise"
  >
    <div v-if="isAsking" class="ask">
      <QuestionCard
        :agent="agent"
        :footer="`Your answer wakes ${item.speaker.name}.`"
        :kicker="kicker"
        :options="answers"
        other="Something else"
        :question="summary"
        @pick="answer"
      />
      <Button v-if="!isPane" size="sm" variant="ghost" @click="emit('thread', item.id)">Open thread</Button>
    </div>

    <Message
      v-else
      :follow="isFollow"
      :from="isYou ? 'person' : 'agent'"
      :name="isYou ? 'You' : item.speaker.name"
      :rank="agent.rank"
      :state="agent.state"
      :time="isFollow ? When.clock(item.at) : time"
    >
      <template v-if="!isPane && !isYou" #face>
        <span class="face"><ChannelFace is-openable look="plain" :size="32" :speaker="item.speaker" /></span>
      </template>
      <div v-if="isPane" class="stack">
        <ChannelPostBody :files="files" is-pane :item="item" />
        <ChannelPostFoot is-pane :item="item" @add="openPicker" @react="react" />
      </div>
      <ChannelPostBody v-else :files="files" :is-pane="false" :item="item" @thread="emit('thread', $event)" />
      <template v-if="!isPane && hasFoot" #foot>
        <ChannelPostFoot :is-pane="false" :item="item" @add="openPicker" @react="react" @thread="emit('thread', $event)" />
        <p v-if="reach" class="reach"><Icon name="atSign" :size="12" />{{ reach }}</p>
      </template>
    </Message>

    <ChannelPostBar
      v-if="canReact && !isAsking"
      v-model:more-open="isMoreOpen"
      :can-reply="!isPane"
      :is-picking="!!picker"
      :reactions="item.reactions"
      @add="openPicker"
      @quick="react"
      @reply="emit('thread', item.id)"
    >
      <template #more><ChannelPostMoreMenu :items="items" @pick="pick" /></template>
    </ChannelPostBar>
    <ErrorLine v-if="channel.reactFailures[item.id]" class="react-failed" :text="channel.reactFailures[item.id] ?? ''" />
    <LazyChannelPostEmojiPicker v-if="picker" :anchor="picker" @close="picker = undefined" @pick="react" />
  </article>
</template>

<style scoped>
.react-failed {
  @apply mt-1 pl-10;
}

.post {
  @apply relative rounded-lg px-2.5 py-1;
}

.post[data-focused="true"] {
  @apply bg-surface-raised;
}

.post[data-follow="true"] {
  @apply -mt-6;
}

.post:hover :deep(.bar),
.post:has(:focus-visible) :deep(.bar) {
  @apply opacity-100;
  pointer-events: auto;
}

.ask {
  @apply flex flex-col items-end gap-1;
}

.ask > :first-child {
  @apply w-full;
}

.reach {
  @apply m-0 flex items-center gap-1.5 ink-text-caption text-ink-tertiary;
}

.face {
  @apply flex-none self-start;
}

.stack {
  @apply flex min-w-0 flex-col gap-1;
}

.post[data-presence="removed"] {
  @apply opacity-60;
}
</style>
