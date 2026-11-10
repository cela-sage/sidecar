<script lang="ts" setup>
import { Search, X } from "@lucide/vue";
import { useEventListener } from "@vueuse/core";
import type { Speaker } from "~/utils/channel-cast";
import type { RoomKind } from "~/utils/channel-view";

const sc = useSidecar();
const nav = $nav();
const task = $task();
const channel = $channel();
const tree = useOrgTree();
const query = ref("");

const kind = computed((): RoomKind => {
  const meta = Tasks.of(sc.catalogue.value).find((one) => one.slug === task.slug);
  if (!meta) return "other";
  if (Workstreams.isDomain(meta.task)) return "domain";
  return Workstreams.isTeam(meta.task) ? "team" : "other";
});

const list = computed(() =>
  channel.room
    ? ChannelView.membersOf(channel.room, channel.cast, { kind: kind.value, query: query.value })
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
      <UiIconButton :icon="X" aria-label="Close" data-tip="Close · {esc}" size="xs" @click="close" />
    </header>
    <UiTextInput v-model="query" class="find" aria-label="Find members" placeholder="Find members" type="search">
      <template #leading><UiIcon :icon="Search" size="xs" /></template>
    </UiTextInput>
    <div class="list" role="list">
      <template v-for="group in list.groups" :key="group.label">
        <div class="group mono-meta">
          {{ group.label }}<span v-if="group.count" class="count" :data-tip="group.countTip">{{ group.count }}</span>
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
              <span class="name">{{ speaker.name }}</span>
              <span v-if="chip" class="chip">{{ chip }}</span>
            </span>
            <span class="work">{{ workOf(speaker) }}</span>
          </span>
          <span v-if="isForYou(speaker)" class="state" data-for-you="true">waits on you</span>
          <span v-else-if="isWorking(speaker)" class="state"><OrgMark mark="working" />working</span>
          <UiButton class="go" data-tip="Opens its conversation" size="xs" variant="outline" @click.stop="open(speaker)"
            >Open</UiButton
          >
        </div>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.members {
  @apply flex min-h-0 w-100 flex-none flex-col border-l border-l-border bg-raised settle;
}

.head {
  @apply flex h-13 flex-none items-center gap-2.25 border-b border-b-border pr-2.5 pl-4;
}

.title {
  @apply typo-body-strong font-extrabold tracking-tight;
}

.total {
  @apply typo-mono-micro text-muted;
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
  @apply flex items-center gap-2 px-2.5 pt-3 pb-1 text-subtle;
}

.count {
  @apply tracking-normal text-muted;
}

.note {
  @apply m-0 px-2.5 pb-1 typo-caption leading-snug text-pretty text-muted;
}

.row {
  @apply box-border flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-sunken;
  }
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-px;
}

.top {
  @apply flex min-w-0 items-center gap-1.5;
}

.name {
  @apply flex-none typo-body-strong text-fg;
}

.row[data-offline="true"] .name {
  @apply text-muted;
}

.chip {
  @apply flex-none rounded-sm bg-sunken px-1.25 py-px typo-mono-pico font-semibold tracking-wide text-muted;
}

.work {
  @apply truncate typo-caption text-muted;
}

.state {
  @apply inline-flex flex-none items-center gap-1.25 typo-caption text-muted;
}

.state[data-for-you="true"] {
  @apply font-semibold text-error;
}

.go {
  @apply flex-none opacity-0;
}

.row:hover .go,
.go:focus-visible {
  @apply opacity-100;
}
</style>
