<script lang="ts" setup>
const sc = useSidecar();
const task = $task();
const channel = $channel();

const CREW_MAX = 5;

const meta = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === task.slug));
const crew = computed(() => (channel.room ? ChannelView.crewOf(channel.room, channel.cast) : undefined));
const isArchived = computed(() => !!channel.room?.archived);
const chip = computed(() => ChannelView.chipOf({ task: meta.value?.task, isArchived: isArchived.value }));

const topicTip = computed(() =>
  [meta.value?.description, "The workstream's channel. Agents spawned for it join on their own"]
    .filter(Boolean)
    .join(" · "),
);
</script>

<template>
  <div class="channel-title">
    <ChannelHash class="hash" :slug="task.slug ?? ''" />
    <span class="name">{{ task.slug }}</span>
    <span v-if="chip" class="chip" :data-tip="isArchived ? 'Archived, so its channel is read only' : undefined">{{
      chip
    }}</span>
    <span class="topic" :data-tip="topicTip">{{ meta?.description }}</span>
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
        <ChannelFace
          v-for="one in crew.speakers.slice(0, CREW_MAX)"
          :key="one.key"
          look="faded"
          :size="20"
          :speaker="one"
        />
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
  @apply flex-none text-ink-secondary;
}

.name {
  @apply flex-none ink-text-subheading font-medium tracking-tight;
}

.chip {
  @apply flex-none rounded-full bg-surface-raised px-1.75 py-0.5 ink-text-meta font-medium tracking-widest text-ink-secondary uppercase;
}

.topic {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.crew {
  @apply inline-flex h-7.5 flex-none items-center gap-2 rounded-full border border-line bg-surface pr-2.5 pl-2;
}

.crew[data-open="true"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .crew:hover {
    @apply bg-surface-raised;
  }
}

.stack {
  @apply inline-flex items-center gap-0.75;
}

.crew-count {
  @apply ink-text-meta font-medium text-ink;
}
</style>
