<script lang="ts" setup>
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
    <UiStateMessage v-if="!dms.length" align="center" class="empty"
      >No DMs yet. A relay between two of this workstream's agents shows here.</UiStateMessage
    >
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
            <ChannelFace :size="22" :speaker="dm.pair[0]" />
            <ChannelFace class="second" is-stacked :size="22" :speaker="dm.pair[1]" />
          </span>
          <span class="pair-words">
            <span class="pair-names">{{ dm.names }}</span>
            <span class="pair-last">{{ dm.last }}</span>
          </span>
          <time class="at" :datetime="dm.at">{{ clockOf(dm.at) }}</time>
        </button>
      </nav>
      <section v-if="open" class="read" :aria-label="open.names">
        <header class="read-head">
          <span class="duo">
            <ChannelFace :size="22" :speaker="open.pair[0]" />
            <ChannelFace class="second" is-stacked :size="22" :speaker="open.pair[1]" />
          </span>
          <span class="read-names">{{ open.names }}</span>
          <span class="chip">DM</span>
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
                    <span class="said-name" :data-tip="one.from.face ? undefined : ChannelCast.tipOf(one.from)">{{
                      one.from.name
                    }}</span>
                  </ChannelPeek>
                  <OrgRoleTag :role="one.from.role" />
                  <time class="at" :datetime="one.at">{{ clockOf(one.at) }}</time>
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
  @apply flex-1 py-10;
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
  @apply flex items-center gap-2.5 rounded-lg border border-transparent bg-transparent p-2 text-left text-ink;
}

.pair[aria-current="true"] {
  @apply border-line-strong bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .pair:not([aria-current="true"]):hover {
    @apply bg-surface-raised;
  }
}

.duo {
  @apply relative h-7.5 w-8.5 flex-none;
}

.duo > :first-child {
  @apply absolute top-0 left-0;
}

.second {
  @apply absolute top-2 left-3;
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

.chip {
  @apply flex-none rounded-full bg-surface-raised px-1.75 py-0.5 ink-text-meta font-medium tracking-widest text-ink-secondary;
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
