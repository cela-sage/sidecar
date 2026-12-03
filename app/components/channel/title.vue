<script lang="ts" setup>
import { Badge, Tooltip } from "@cela/design";

const sc = useSidecar();
const task = $task();
const channel = $channel();

const CREW_MAX = 5;

const meta = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === task.slug));
const crew = computed(() => (channel.room ? ChannelView.crewOf(channel.room, channel.cast) : undefined));
const isArchived = computed(() => !!channel.room?.archived);
const chip = computed(() => ChannelView.chipOf({ task: meta.value?.task, isArchived: isArchived.value }));
const names = computed(() => crew.value?.speakers.map((one) => one.name).join(", ") ?? "");
</script>

<template>
  <div class="channel-title">
    <h1 class="name">
      <ChannelHash class="hash" :slug="task.slug ?? ''" />{{ task.slug }}
    </h1>
    <Badge v-if="chip">{{ chip }}</Badge>
    <span class="spacer" />
    <Tooltip v-if="crew?.speakers.length" label="See who is in this channel">
      <button
        class="crew plain-button focusable"
        type="button"
        :aria-expanded="channel.isMembers"
        :aria-label="`Members: ${names}`"
        :data-open="channel.isMembers"
        @click="channel.toggleMembers()"
      >
        <ChannelFace
          v-for="one in crew.speakers.slice(0, CREW_MAX)"
          :key="one.key"
          look="faded"
          :size="20"
          :speaker="one"
        />
        <span v-if="crew.speakers.length > CREW_MAX" class="more">+{{ crew.speakers.length - CREW_MAX }}</span>
      </button>
    </Tooltip>
  </div>
</template>

<style scoped>
.channel-title {
  @apply flex h-9 min-w-0 items-center gap-3;
}

.name {
  @apply m-0 flex min-w-0 items-center gap-1.5 truncate ink-text-subheading tracking-tight;
}

.hash {
  @apply flex-none font-mono font-normal text-ink-tertiary;
}

.spacer {
  @apply flex-1;
}

.crew {
  @apply inline-flex h-8 flex-none items-center gap-1 rounded-full border-0 bg-transparent px-1.5;
}

.crew[data-open="true"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .crew:hover {
    @apply bg-surface-raised;
  }
}

.more {
  @apply ml-0.5 ink-text-caption text-ink-secondary;
}
</style>
