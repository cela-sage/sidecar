<script lang="ts" setup>
import { Hash } from "@lucide/vue";

const sc = useSidecar();
const task = $task();
const channel = $channel();

const CREW_MAX = 5;

const meta = computed(() => Tasks.of(sc.catalogue.value).find((one) => one.slug === task.slug));
const title = computed(() => channel.room?.title || meta.value?.title || deslug(task.slug ?? ""));
const crew = computed(() => (channel.room ? ChannelView.crewOf(channel.room, channel.cast) : undefined));
const isArchived = computed(() => !!channel.room?.archived);
const chip = computed(() => ChannelView.chipOf({ task: meta.value?.task, isArchived: isArchived.value }));

const topic = computed(() => ChannelView.topicOf({ title: title.value, description: meta.value?.description }));
const topicTip = computed(() =>
  [meta.value?.description, "The workstream's channel. Agents spawned for it join on their own"]
    .filter(Boolean)
    .join(" · "),
);
</script>

<template>
  <div class="channel-title">
    <UiIcon class="hash" :icon="Hash" size="md" />
    <span class="name">{{ task.slug }}</span>
    <span v-if="chip" class="chip" :data-tip="isArchived ? 'Archived, so its channel is read only' : undefined">{{
      chip
    }}</span>
    <span class="topic" :data-tip="topicTip">{{ topic }}</span>
    <button
      v-if="crew?.speakers.length"
      class="crew plain-button focusable"
      data-tip="See who is in this channel"
      type="button"
      :aria-expanded="channel.isMembers"
      :data-open="channel.isMembers"
      @click="channel.toggleMembers()"
    >
      <span class="stack">
        <ChannelFace v-for="one in crew.speakers.slice(0, CREW_MAX)" :key="one.key" :size="20" :speaker="one" />
      </span>
      <span class="crew-count">{{ crew.speakers.length }}</span>
    </button>
  </div>
</template>

<style scoped>
.channel-title {
  @apply flex min-w-0 flex-1 items-center gap-2.5 pr-1 pl-2;
}

.hash {
  @apply flex-none text-muted;
}

.name {
  @apply flex-none typo-heading font-extrabold tracking-tight;
}

.chip {
  @apply flex-none rounded-full bg-sunken px-1.75 py-0.5 typo-mono-pico font-semibold tracking-widest text-muted uppercase;
}

.topic {
  @apply min-w-0 flex-1 truncate typo-caption text-muted;
}

.crew {
  @apply inline-flex h-7.5 flex-none items-center gap-2 rounded-full border border-border bg-raised pr-2.5 pl-2;
}

.crew[data-open="true"] {
  @apply bg-sunken;
}

@media (hover: hover) and (pointer: fine) {
  .crew:hover {
    @apply bg-sunken;
  }
}

.stack {
  @apply inline-flex items-center gap-0.75;
}

.crew-count {
  @apply typo-mono-micro font-semibold text-fg;
}
</style>
