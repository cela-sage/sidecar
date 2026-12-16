<script lang="ts" setup>
import { Badge, Button, Icon, Tag, Tooltip } from "@cela/design";
import type { DmResult, ThreadResult } from "~~/shared/types/search";
import type { AgentPresence, LiveSession } from "~~/shared/types/session";
import type { Speaker } from "~/utils/channel-cast";
import type { PlaceName } from "~/utils/tasks";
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
  const key = Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug)?.task.project;
  return task.projects.find((one) => one.key === key)?.name ?? key ?? "";
};

const placeOf = (slug: string): PlaceName => Tasks.nameOf(sc.catalogue.value, slug);

const isArchived = (slug: string): boolean =>
  Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug)?.task.state === "archived";

const agentParts = computed(() => {
  if (row.type !== "agent") return undefined;
  const session = sessionOf(row.result.key);
  const seat = session?.seat;
  const where = seat?.project ? task.projects.find((one) => one.key === seat.project)?.token : undefined;
  return { role: Seated.tagOf(seat?.role), where, status: session?.status };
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
    {{ row.label }}<Badge>{{ row.count }}</Badge>
  </div>

  <div v-else-if="row.type === 'hint'" class="hint">
    <Icon class="hint-icon" name="listFilter" :size="14" />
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
      <span v-if="agentParts.status === 'busy'" class="status"><span class="dot breathe" />working</span>
      <span v-else-if="agentParts.status === 'waiting'" class="needs">waits on you</span>
      <span v-if="agentParts.where" class="where">{{ agentParts.where }}</span>
    </template>
    <Tooltip v-else-if="wentOff" label="Opens the channel with its name in the prompt, and an @ wakes it">
      <Button size="sm" variant="secondary" @click.stop="search.askAgent(row.result)">Ask</Button>
    </Tooltip>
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
    <span class="slug"
      >{{ placeOf(row.result.slug).name
      }}<span v-if="placeOf(row.result.slug).domain" class="domain"> {{ placeOf(row.result.slug).domain }}</span></span
    >
    <span v-if="isArchived(row.result.slug)" class="chip">Archived</span>
    <span class="line">{{ row.result.title === placeOf(row.result.slug).name ? "" : row.result.title }}</span>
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
        <Tag class="in-slug" kind="channel"
          >{{ placeOf(SearchRows.slugOf(row.result, search.here)).name
          }}<span v-if="placeOf(SearchRows.slugOf(row.result, search.here)).domain" class="domain">
            {{ placeOf(SearchRows.slugOf(row.result, search.here)).domain }}</span
          ></Tag
        >
        <time class="at">{{ When.stamp(row.result.at) }}</time>
        <span class="spacer" />
        <Tooltip v-if="metaOf(row.result)?.tip" :label="metaOf(row.result)?.tip ?? ''">
          <span class="meta">{{ metaOf(row.result)?.label }}</span>
        </Tooltip>
        <span v-else-if="metaOf(row.result)" class="meta">{{ metaOf(row.result)?.label }}</span>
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
    <Icon v-if="row.isYou" class="you" name="user" :size="14" />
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
  @apply flex items-center gap-2 px-2.5 pt-3 pb-1 ink-label text-ink-tertiary;
}

.hint {
  @apply flex min-h-8.5 items-center gap-2.5 px-2.5;
}

.hint-icon {
  @apply flex-none text-ink-tertiary;
}

.token {
  @apply flex-none ink-text-meta whitespace-nowrap text-ink;
}

.note {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.more {
  @apply self-start bg-transparent px-2.5 pt-1.5 pb-0.5 pl-11 ink-text-caption font-medium text-ink-secondary;
}

.more:hover {
  @apply text-ink;
}

.row {
  @apply box-border flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5;
}

.row[data-selected="true"],
.row:hover {
  @apply bg-surface-raised;
}

.agent,
.channel {
  @apply min-h-9.5;
}

.thread {
  @apply items-start py-1.75;
}

.name {
  @apply flex-none ink-text-body font-medium tracking-tight whitespace-nowrap;
}

.name[data-removed="true"] {
  @apply text-ink-tertiary;
}

.role,
.chip {
  @apply flex-none rounded-sm bg-surface-raised px-1.25 py-px ink-text-meta font-medium tracking-wide text-ink-secondary;
}

.chip {
  @apply rounded-full uppercase;
}

.line {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

[data-hit="true"] {
  @apply font-medium text-ink;
}

.where {
  @apply flex-none ink-text-meta font-medium tracking-widest text-ink-tertiary;
}

.status {
  @apply flex flex-none items-center gap-1.25 ink-text-caption text-ink-secondary;
}

.dot {
  @apply block size-1.5 flex-none rounded-full bg-ink-tertiary;
}

.needs {
  @apply flex-none ink-text-caption font-medium text-danger;
}

.hash,
.you {
  @apply flex-none text-ink-secondary;
}

.slug {
  @apply flex-none ink-text-body font-medium whitespace-nowrap text-ink;
}

.said {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.said-head {
  @apply flex min-w-0 items-baseline gap-1.5;
}

.to,
.in-slug {
  @apply flex-none;
}

.domain {
  @apply font-normal text-ink-secondary;
}

.in-slug {
  @apply min-w-0 flex-initial truncate font-medium;
}

.at,
.meta {
  @apply flex-none ink-text-meta text-ink-tertiary;
}

.spacer {
  @apply flex-1;
}

.said-line {
  @apply line-clamp-2 ink-text-body leading-snug text-pretty text-ink-secondary;
}
</style>
