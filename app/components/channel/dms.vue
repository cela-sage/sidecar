<script lang="ts" setup>
import { Badge } from "@cela/design";

const channel = $channel();

const dms = computed(() => (channel.room ? ChannelView.dmsOf(channel.room, channel.cast) : []));
const open = computed(() => dms.value.find((one) => one.id === channel.pair) ?? dms.value[0]);

watch(
  () => channel.mark,
  async (at) => {
    if (!at) return;
    await nextTick();
    document.querySelector(`[data-region="channel-dms"] [data-said="${at}"]`)?.scrollIntoView({ block: "center" });
  },
  { immediate: true },
);
</script>

<template>
  <div class="dms" data-region="channel-dms">
    <p v-if="!dms.length" class="empty">No DMs yet. A relay between two of this workstream's agents shows here.</p>
    <template v-else>
      <nav class="list" aria-label="DMs between agents">
        <div class="list-head">
          <span class="eyebrow mono-meta">Between agents</span>
          <span class="sub">you can read every one</span>
        </div>
        <button
          v-for="dm in dms"
          :key="dm.id"
          class="pair plain-button focusable"
          type="button"
          :aria-current="dm.id === open?.id"
          @click="channel.pair = dm.id"
        >
          <span class="duo">
            <span class="first"><ChannelFace :size="22" :speaker="dm.pair[0]" /></span>
            <span class="second"><ChannelFace is-stacked :size="22" :speaker="dm.pair[1]" /></span>
          </span>
          <span class="pair-words">
            <span class="pair-names">{{ dm.names }}</span>
            <span class="pair-last">{{ dm.last }}</span>
          </span>
          <time class="at" :datetime="dm.at">{{ When.stamp(dm.at) }}</time>
        </button>
      </nav>
      <section v-if="open" class="read" :aria-label="open.names">
        <header class="read-head">
          <span class="duo">
            <span class="first"><ChannelFace :size="22" :speaker="open.pair[0]" /></span>
            <span class="second"><ChannelFace is-stacked :size="22" :speaker="open.pair[1]" /></span>
          </span>
          <span class="read-names">{{ open.names }}</span>
          <Badge>DM</Badge>
          <span class="spacer" />
          <span class="note">Only they get notified. Neither sees that you read it.</span>
        </header>
        <div class="scroll">
          <div class="log" role="log" :aria-label="`DMs between ${open.names}`">
            <div
              v-for="(one, at) in open.messages"
              :key="at"
              class="said"
              :data-focused="one.at === channel.mark"
              :data-said="one.at"
            >
              <ChannelFace is-openable look="plain" :size="36" :speaker="one.from" />
              <div class="said-body">
                <div class="said-head">
                  <ChannelPeek :speaker="one.from">
                    <span class="said-name">{{ one.from.name }}</span>
                  </ChannelPeek>
                  <OrgRoleTag :role="one.from.role" />
                  <time class="at" :datetime="one.at">{{ When.stamp(one.at) }}</time>
                </div>
                <Prose class="said-text" is-framed :value="one.text" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.dms {
  @apply flex min-h-0 flex-1;
}

.empty {
  @apply state-line flex-1 py-10 text-center;
}

.list {
  @apply box-border flex w-75 flex-none flex-col gap-0.5 overflow-y-auto border-r border-r-line px-2 py-2.5;
}

.list-head {
  @apply flex items-baseline gap-2 px-2 pt-1 pb-2;
}

.eyebrow {
  @apply text-ink-tertiary;
}

.sub {
  @apply ink-text-caption text-ink-secondary;
}

.pair {
  @apply flex items-center gap-2.5 rounded-md border-0 bg-transparent p-2 text-left text-ink;
}

.pair[aria-current="true"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .pair:not([aria-current="true"]):hover {
    @apply bg-surface-raised;
  }
}

.duo {
  @apply relative h-7.5 w-8.5 flex-none;
}

/* Each face sits in a span of the stack's own, since a face whose agent has a card is a Popover with two root nodes and drops a class. */
.first {
  @apply absolute top-0 left-0 flex;
}

.second {
  @apply absolute top-2 left-3 flex;
}

.pair-words {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.pair-names {
  @apply ink-text-caption font-medium;
}

.pair-last {
  @apply truncate ink-text-caption text-ink-secondary;
}

.at {
  @apply flex-none ink-text-meta text-ink-tertiary;
}

.read {
  @apply flex min-w-0 flex-1 flex-col;
}

.read-head {
  @apply flex h-13 flex-none items-center gap-2.5 border-b border-b-line px-5;
}

.read-names {
  @apply ink-text-body-strong font-medium tracking-tight;
}

.spacer {
  @apply flex-1;
}

.note {
  @apply truncate ink-text-caption text-ink-secondary;
}

.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-y-auto;
}

.log {
  @apply flex flex-col gap-4 px-5 pt-4 pb-(--float-clear);
}

.said {
  @apply grid grid-cols-[--spacing(9)_minmax(0,1fr)] gap-x-2.5;
}

.said[data-focused="true"] {
  @apply -mx-2.5 rounded-lg bg-surface-raised p-2.5;
}

.said-body {
  @apply flex min-w-0 flex-col gap-0.75;
}

.said-head {
  @apply flex items-baseline gap-1.75;
}

.said-name {
  @apply ink-text-body font-medium;
}

.said-text {
  @apply ink-text-body leading-relaxed text-pretty;
}
</style>
