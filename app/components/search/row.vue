<script lang="ts" setup>
import { ListFilter, User } from "@lucide/vue";
import type { DmResult, ThreadResult } from "~~/shared/types/search";
import type { AgentPresence, LiveSession } from "~~/shared/types/session";
import type { Speaker } from "~/utils/channel-cast";
import type { SearchRow } from "~/utils/search-rows";

const { row } = defineProps<{ row: SearchRow }>();

const sc = useSidecar();
const nav = $nav();
const task = $task();
const search = $search();

const isSelected = computed(() => search.isSelected(row));

const sessionOf = (key: string): LiveSession | undefined => sc.sessions.value.find((one) => one.key === key);

const speakerOf = (key: string, name: string): Speaker => {
  const session = sessionOf(key);
  const you = key === "YOU";
  const presence: AgentPresence = you ? "online" : (session?.presence ?? "removed");
  return {
    key,
    kind: you ? "you" : "agent",
    name,
    work: "",
    ...(session?.agent ? { face: session.agent } : {}),
    isMember: false,
    presence,
  };
};

const placeLabel = computed(() => (row.type === "place" ? nav.labelOf(row.place) : ""));
const placeWhere = computed(() => (row.type === "place" && row.place.kind === "channel" ? "Channel" : "Agent"));

const whereOf = (slug: string): string => {
  if (slug === task.slug) return "open now";
  return Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug)?.task.project ?? "";
};

const isArchived = (slug: string): boolean =>
  Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug)?.task.state === "archived";

const agentParts = computed(() => {
  if (row.type !== "agent") return undefined;
  const session = sessionOf(row.result.key);
  const title = session?.name ? Titles.parse(session.name) : undefined;
  return { role: title?.role, where: title?.token, status: session?.status };
});

const wentOff = computed(() => row.type === "agent" && sessionOf(row.result.key)?.presence === "offline");

const postsOf = (count: number): string => `${count} ${count === 1 ? "post" : "posts"}`;

const metaOf = (result: ThreadResult | DmResult): { label: string; tip: string } | undefined => {
  if (result.kind === "dm")
    return { label: "direct message", tip: "Between two agents, and you can read it. It opens on their DMs" };
  if (result.byMeaning) return { label: "by meaning", tip: "None of your words are here. It matched on what it means" };
  if (result.inReply) return { label: "in a reply", tip: "The words are in a reply, and the thread opens on it" };
  return result.replies
    ? { label: `${result.replies} ${result.replies === 1 ? "reply" : "replies"}`, tip: "" }
    : undefined;
};

const pick = (): void => search.pick(row);
</script>

<template>
  <div v-if="row.type === 'head'" class="head">
    {{ row.label }}<span class="count">{{ row.count }}</span>
  </div>

  <div v-else-if="row.type === 'hint'" class="hint">
    <UiIcon class="hint-icon" :icon="ListFilter" size="sm" />
    <span class="token">{{ row.token }}</span>
    <span class="note">{{ row.note }}</span>
  </div>

  <button v-else-if="row.type === 'more'" class="more plain-button" type="button" @click="pick">{{ row.label }}</button>

  <div
    v-else-if="row.type === 'agent' && agentParts"
    :aria-selected="isSelected"
    class="row agent"
    :data-selected="isSelected"
    role="option"
    @click="pick"
  >
    <ChannelFace is-bare :size="24" :speaker="speakerOf(row.result.key, row.result.name)" />
    <span class="name">{{ row.result.name }}</span>
    <span v-if="agentParts.role" class="role">{{ agentParts.role }}</span>
    <span class="line">
      <span v-for="(one, at) in row.result.line" :key="at" :data-hit="!!one.hit">{{ one.text }}</span>
      <template v-if="row.result.knows">
        · {{ postsOf(row.result.knows.posts) }}{{ wentOff ? ", then went offline" : "" }}</template
      >
    </span>
    <template v-if="!row.result.knows">
      <span v-if="agentParts.status === 'busy'" class="status"><span class="spin" />working</span>
      <span v-else-if="agentParts.status === 'waiting'" class="needs">waits on you</span>
      <span v-if="agentParts.where" class="where">{{ agentParts.where }}</span>
    </template>
    <UiButton
      v-else-if="wentOff"
      data-tip="Opens the channel with its name in the prompt. An @ wakes it"
      size="xs"
      variant="outline"
      @click.stop="search.askAgent(row.result)"
      >Ask</UiButton
    >
  </div>

  <div
    v-else-if="row.type === 'channel'"
    :aria-selected="isSelected"
    class="row channel"
    :data-selected="isSelected"
    role="option"
    @click="pick"
  >
    <ChannelHash class="hash" :slug="row.result.slug" />
    <span class="slug">{{ row.result.slug }}</span>
    <span v-if="isArchived(row.result.slug)" class="chip">Archived</span>
    <span class="line">{{ row.result.title }}</span>
    <span class="where">{{ whereOf(row.result.slug) }}</span>
  </div>

  <div
    v-else-if="row.type === 'thread'"
    :aria-selected="isSelected"
    class="row thread"
    :data-selected="isSelected"
    role="option"
    @click="pick"
  >
    <ChannelFace is-bare :size="24" :speaker="speakerOf(row.result.by, row.result.who)" />
    <span class="said">
      <span class="said-head">
        <span class="name" :data-removed="!sessionOf(row.result.by) && row.result.by !== 'YOU'">{{
          row.result.who
        }}</span>
        <span v-if="row.result.kind === 'dm'" class="to">to {{ row.result.whom }}</span>
        <span class="to">in</span>
        <span class="in-slug">#{{ SearchRows.slugOf(row.result, search.here) }}</span>
        <time class="at">{{ clockOf(row.result.at) }}</time>
        <span class="spacer" />
        <span v-if="metaOf(row.result)" class="meta" :data-tip="metaOf(row.result)?.tip">{{
          metaOf(row.result)?.label
        }}</span>
      </span>
      <span class="said-line">
        <span v-for="(one, at) in row.result.line" :key="at" :data-hit="!!one.hit">{{ one.text }}</span>
      </span>
    </span>
  </div>

  <div
    v-else-if="row.type === 'offer'"
    :aria-selected="isSelected"
    class="row agent"
    :data-selected="isSelected"
    role="option"
    @click="pick"
  >
    <UiIcon v-if="row.isYou" class="you" :icon="User" size="sm" />
    <ChannelHash v-else-if="row.chip.key === 'in'" class="hash" :slug="row.chip.value" />
    <span class="name">{{ row.label }}</span>
    <span class="line">{{ row.note }}</span>
  </div>

  <div
    v-else-if="row.type === 'place'"
    :aria-selected="isSelected"
    class="row agent"
    :data-selected="isSelected"
    role="option"
    @click="pick"
  >
    <ChannelHash v-if="row.place.kind === 'channel'" class="hash" :slug="row.place.slug" />
    <ChannelFace v-else is-bare :size="24" :speaker="speakerOf(row.place.key, placeLabel)" />
    <span class="name">{{ placeLabel }}</span>
    <span class="line" />
    <span class="where">{{ placeWhere }}</span>
  </div>
</template>

<style scoped>
.head {
  @apply flex items-center gap-2 px-2.5 pt-3 pb-1 typo-mono-pico font-medium tracking-widest text-subtle uppercase;
}

.count {
  @apply text-muted;
}

.hint {
  @apply flex min-h-8.5 items-center gap-2.5 px-2.5;
}

.hint-icon {
  @apply flex-none text-subtle;
}

.token {
  @apply flex-none typo-mono-meta whitespace-nowrap text-fg;
}

.note {
  @apply min-w-0 flex-1 truncate typo-caption text-muted;
}

.more {
  @apply self-start bg-transparent px-2.5 pt-1.5 pb-0.5 pl-11 typo-caption-strong text-muted;
}

.more:hover {
  @apply text-fg;
}

.row {
  @apply box-border flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5;
}

.row[data-selected="true"],
.row:hover {
  @apply bg-sunken;
}

.agent,
.channel {
  @apply min-h-9.5;
}

.thread {
  @apply items-start py-1.75;
}

.name {
  @apply flex-none typo-body font-bold tracking-tight whitespace-nowrap;
}

.name[data-removed="true"] {
  @apply text-subtle;
}

.role,
.chip {
  @apply flex-none rounded-sm bg-sunken px-1.25 py-px typo-mono-pico font-semibold tracking-wide text-muted;
}

.chip {
  @apply rounded-full uppercase;
}

.line {
  @apply min-w-0 flex-1 truncate typo-caption text-muted;
}

[data-hit="true"] {
  @apply font-extrabold text-fg;
}

.where {
  @apply flex-none typo-mono-micro font-medium tracking-widest text-subtle;
}

.status {
  @apply flex flex-none items-center gap-1.25 typo-caption text-muted;
}

.spin {
  @apply block size-2.5 animate-spin rounded-full border-2 border-border-strong border-t-primary;
}

.needs {
  @apply flex-none typo-caption-strong text-error;
}

.hash,
.you {
  @apply flex-none text-muted;
}

.slug {
  @apply flex-none typo-body font-semibold whitespace-nowrap text-fg;
}

.said {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.said-head {
  @apply flex min-w-0 items-baseline gap-1.5;
}

.to,
.in-slug {
  @apply flex-none typo-caption text-muted;
}

.in-slug {
  @apply min-w-0 flex-initial truncate font-semibold;
}

.at,
.meta {
  @apply flex-none typo-mono-micro text-subtle;
}

.spacer {
  @apply flex-1;
}

.said-line {
  @apply line-clamp-2 typo-body leading-snug text-pretty text-muted;
}
</style>
