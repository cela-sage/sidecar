<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import { useEventListener } from "@vueuse/core";

const { root } = defineProps<{ root: string }>();

const channel = $channel();
const reply = useTemplateRef<{ focus: () => void }>("reply");

const items = computed(() =>
  channel.room ? ChannelView.paneOf({ channel: channel.room, cast: channel.cast, root }) : [],
);

const asker = computed(() => {
  const head = items.value.find((one) => one.kind === "post");
  return head?.kind === "post" && head.speaker.kind !== "you" ? head.speaker.name : undefined;
});
const placeholder = computed(() => (asker.value ? `Type your answer, or reply to ${asker.value}` : "Reply"));

const close = (): void => {
  channel.thread = undefined;
};

// Esc is read once the press is done, since the composer and the app's own handler claim theirs first.
useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (event.key !== "Escape" || event.metaKey || event.ctrlKey || event.altKey) return;
  setTimeout(() => {
    if (!event.defaultPrevented) close();
  });
});

watch(
  () => root,
  () => void nextTick(() => reply.value?.focus()),
  { immediate: true },
);

watch(
  () => channel.mark,
  async (id) => {
    if (!id) return;
    await nextTick();
    document.querySelector(`[data-region="channel-thread"] [data-post="${id}"]`)?.scrollIntoView({ block: "center" });
  },
  { immediate: true },
);
</script>

<template>
  <aside class="thread" aria-label="Thread" data-region="channel-thread">
    <header class="head">
      <span class="title">Thread</span>
      <span class="spacer" />
      <Tooltip kbd="esc" label="Close thread"
        ><IconButton icon="x" label="Close thread" size="sm" @click="close"
      /></Tooltip>
    </header>
    <div class="scroll">
      <div class="log" role="log" aria-label="Replies">
        <template v-for="item in items" :key="item.id">
          <ChannelPost
            v-if="item.kind === 'post'"
            is-pane
            :is-focused="item.id === channel.mark"
            :item="item"
            @thread="reply?.focus()"
          />
          <ChannelLine v-else-if="item.kind === 'system'" :item="item" />
          <div v-else class="divider" role="separator">{{ item.text }}</div>
        </template>
      </div>
    </div>
    <ChannelComposer
      v-if="!channel.room?.archived"
      ref="reply"
      class="reply"
      :placeholder="placeholder"
      :thread="root"
    />
  </aside>
</template>

<style scoped>
.thread {
  @apply my-2 mr-2 flex min-h-0 w-100 flex-none flex-col rounded-lg bg-surface-raised settle;
}

.head {
  @apply flex h-13 flex-none items-center gap-2 pr-2.5 pl-4;
}

.title {
  @apply ink-text-body-strong;
}

.spacer {
  @apply flex-1;
}

.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-y-auto;
}

.log {
  @apply flex flex-col gap-3.5 px-2 pt-1 pb-3;
}

.divider {
  @apply flex items-center gap-3 px-2 ink-text-caption text-ink-tertiary before:h-px before:flex-1 before:bg-line before:content-[''] after:h-px after:flex-1 after:bg-line after:content-[''];
}

.reply {
  @apply mx-3 mt-1 mb-3 flex-none;
}
</style>
