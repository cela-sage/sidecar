<script lang="ts" setup>
import { Button, IconButton, TextField, Tooltip } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import type { Speaker } from "~/utils/channel-cast";

const nav = $nav();
const channel = $channel();
const tree = useOrgTree();
const query = ref("");

const list = computed(() =>
  channel.room
    ? ChannelMembers.of({ channel: channel.room, cast: channel.cast, kind: channel.kind, query: query.value })
    : { total: "0", groups: [] },
);

const rowOf = (one: Speaker) => Org.placeOf(tree.value, one.key)?.row;
const workOf = (one: Speaker): string => rowOf(one)?.work ?? one.work;
const isWorking = (one: Speaker): boolean => rowOf(one)?.mark === "working";
const isForYou = (one: Speaker): boolean => Org.isForYou(rowOf(one)?.mark);

const open = (one: Speaker): void => nav.go({ kind: "conversation", key: one.key });

const close = (): void => {
  channel.isMembers = false;
};

useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (event.key !== "Escape" || event.metaKey || event.ctrlKey || event.altKey) return;
  setTimeout(() => {
    if (!event.defaultPrevented) close();
  });
});
</script>

<template>
  <aside class="members" :aria-label="`Members of ${channel.room?.slug}`" data-region="channel-members">
    <header class="head">
      <span class="title">Members</span>
      <span class="total">{{ list.total }}</span>
      <span class="spacer" />
      <Tooltip kbd="esc" label="Close"><IconButton icon="x" label="Close" size="sm" @click="close" /></Tooltip>
    </header>
    <TextField
      v-model="query"
      class="find"
      aria-label="Find members"
      icon="search"
      placeholder="Find members"
      type="search"
    />
    <div class="list" role="list">
      <template v-for="group in list.groups" :key="group.label">
        <div class="group mono-meta">
          {{ group.label }}
          <Tooltip v-if="group.count && group.countTip" :label="group.countTip"
            ><span class="count">{{ group.count }}</span></Tooltip
          >
          <span v-else-if="group.count" class="count">{{ group.count }}</span>
        </div>
        <p v-if="group.note" class="note">{{ group.note }}</p>
        <div
          v-for="{ speaker, chip } in group.rows"
          :key="speaker.key"
          class="row"
          role="listitem"
          :data-offline="speaker.presence !== 'online'"
          @click="open(speaker)"
        >
          <ChannelFace :size="28" :speaker="speaker" />
          <span class="words">
            <span class="top">
              <ChannelPeek :speaker="speaker"
                ><span class="name">{{ speaker.name }}</span></ChannelPeek
              >
              <span v-if="chip" class="chip">{{ chip }}</span>
            </span>
            <span class="work">{{ workOf(speaker) }}</span>
          </span>
          <span v-if="isForYou(speaker)" class="state" data-for-you="true">waits on you</span>
          <span v-else-if="isWorking(speaker)" class="state"><OrgMark mark="working" />working</span>
          <Button class="go" size="sm" variant="secondary" @click.stop="open(speaker)">Open</Button>
        </div>
      </template>
    </div>
  </aside>
</template>

<style scoped>
/* Below 800 pt the messages beside it would keep less than a line a person reads, so it lies over them instead. */
.members {
  @apply m-2 ml-0 flex min-h-0 w-100 flex-none flex-col rounded-lg bg-surface-raised settle @max-[50rem]:absolute @max-[50rem]:inset-y-0 @max-[50rem]:right-0 @max-[50rem]:z-10 @max-[50rem]:shadow-(--shadow-float);
}

.head {
  @apply flex h-13 flex-none items-center gap-2.25 pr-2.5 pl-4;
}

.title {
  @apply ink-text-body-strong;
}

.total {
  @apply ink-text-meta text-ink-secondary;
}

.spacer {
  @apply flex-1;
}

.find {
  @apply mx-3 mt-2.5 mb-1 flex-none;
}

.list {
  @apply flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-1.5 pt-0.5 pb-2.5;
}

.group {
  @apply flex items-center gap-2 px-2.5 pt-3 pb-1 text-ink-tertiary;
}

.count {
  @apply tracking-normal text-ink-secondary;
}

.note {
  @apply m-0 px-2.5 pb-1 ink-text-caption text-pretty text-ink-secondary;
}

.row {
  @apply box-border flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-line;
  }
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-px;
}

.top {
  @apply flex min-w-0 items-center gap-1.5;
}

.name {
  @apply flex-none ink-text-body-strong text-ink;
}

.row[data-offline="true"] .name {
  @apply text-ink-secondary;
}

.chip {
  @apply flex-none rounded-xs bg-surface px-1.25 py-px ink-text-meta text-ink-secondary;
}

.work {
  @apply truncate ink-text-caption text-ink-secondary;
}

.state {
  @apply inline-flex flex-none items-center gap-1.25 ink-text-caption text-ink-secondary;
}

.state[data-for-you="true"] {
  @apply rounded-xs bg-invert px-1.5 font-medium text-on-invert;
}

.go {
  @apply flex-none opacity-0;
}

.row:hover .go,
.go:focus-visible {
  @apply opacity-100;
}
</style>
