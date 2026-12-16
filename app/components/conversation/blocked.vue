<script lang="ts" setup>
import { Button, IconButton, Tooltip } from "@cela/design";
import { type BlockedRow, type BlockedState, isApproving } from "~~/shared/types/blocked";

const RECENT_MS = 60_000;
const TIP = "Retries it now, or when its turn ends, and auto mode checks it again";
const NOTE: Partial<Record<BlockedState, string>> = {
  approved: "It retries when this turn ends, and auto mode checks it again.",
  retrying: "A turn started there, and auto mode checks it again.",
  refused: "Auto mode refused it again, so it stays here.",
  letgo: "The model didn't retry it, so it stays here.",
};

const blocked = $blocked();
const sc = useSidecar();
const tree = useOrgTree();

const whenOf = ({ at }: BlockedRow): string => {
  const now = Date.now();
  if (now - at < RECENT_MS) return "now";
  return When.isToday(at, now) ? When.clock(at) : When.day(at);
};

// A gone conversation, or one known by its key alone, names nothing, since a raw key tells the reader nothing.
const whereOf = ({ key, isGone }: BlockedRow): string | undefined => {
  if (isGone) return undefined;
  const place = Org.placeOf(tree.value, key);
  if (place?.group) return `${place.group.project.name} · ${place.row.name}`;
  const session = sc.sessions.value.find((one) => one.key === key);
  return session ? nameOf(session) : undefined;
};

// Auto mode writes its category in brackets and title case, and a row reads it as a sentence.
const categoryOf = (reason: string): string =>
  reason
    .replace(/^\[(.*)\]$/, "$1")
    .split(" ")
    .map((word, at) => (at && /^[A-Z][a-z]+$/.test(word) ? word.toLowerCase() : word))
    .join(" ");

const whyOf = ({ reason, state }: BlockedRow): string => {
  if (state === "approved") return "Approved";
  return state === "retrying" ? "Retrying" : `Auto mode: ${categoryOf(reason)}`;
};

const noteOf = (row: BlockedRow): string | undefined =>
  row.isGone ? "Its conversation was removed, so nothing can retry it." : NOTE[row.state];

onMounted(() => void blocked.load());
</script>

<template>
  <span class="about">What auto mode recently blocked, in every session. Approving adds no rule.</span>
  <p v-if="!blocked.rows.length" class="empty">Auto mode blocked nothing lately.</p>
  <TransitionGroup v-else class="rows" name="row" tag="div">
    <div v-for="row in blocked.rows" :key="row.id" class="row" :data-gone="!!row.isGone" :data-state="row.state">
      <div class="top">
        <span class="what cut">{{ row.what }}</span>
        <span class="when">{{ whenOf(row) }}</span>
      </div>
      <Tooltip class="command-tip" :label="row.command">
        <span class="command cut" tabindex="0">{{ row.command }}</span>
      </Tooltip>
      <div class="foot">
        <span class="why cut">
          <span class="reason">{{ whyOf(row) }}</span>
          <span v-if="whereOf(row)" class="where"> · {{ whereOf(row) }}</span>
        </span>
        <Tooltip
          v-if="!row.isGone && !isApproving(row.state) && !blocked.pressed.includes(row.id)"
          class="act"
          :label="TIP"
        >
          <Button size="sm" variant="primary" @click="blocked.approve(row)">Approve</Button>
        </Tooltip>
        <Tooltip class="x" label="Dismiss">
          <IconButton icon="x" label="Dismiss" size="sm" @click="blocked.dismiss(row)" />
        </Tooltip>
      </div>
      <span v-if="noteOf(row)" class="note" role="status">{{ noteOf(row) }}</span>
    </div>
  </TransitionGroup>
</template>

<style scoped>
.about {
  @apply ink-text-caption text-pretty text-ink-secondary;
}

.empty {
  @apply px-1.5 pt-4.5 pb-5 text-center ink-text-small text-pretty text-ink-secondary;
}

.rows {
  @apply relative flex max-h-96 flex-col gap-0.5 overflow-y-auto;
}

.row {
  @apply flex flex-none flex-col gap-px rounded-md px-2 py-1.75;
  transition: background-color var(--duration-base) var(--ease-out);
}

.row[data-state="approved"] {
  @apply bg-surface;
}

.row[data-state="refused"],
.row[data-state="letgo"],
.row[data-gone="true"] {
  @apply bg-surface;
}

.row-move {
  transition: transform var(--duration-base) var(--ease-out);
}

.row-leave-active {
  @apply absolute inset-x-0;
  transition: opacity var(--duration-quick) var(--ease-out);
}

.row-leave-to {
  @apply opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .row-move {
    transition: none;
  }
}

.cut {
  @apply min-w-0 truncate;
}

.top {
  @apply flex items-baseline gap-2;
}

.what {
  @apply flex-1 ink-text-caption font-medium;
}

.when {
  @apply flex-none ink-text-caption font-mono text-ink-secondary;
}

.command-tip {
  @apply min-w-0;
}

.command {
  @apply block ink-text-caption font-mono leading-4.5;
}

.foot {
  @apply flex min-h-6.5 items-center gap-1.5;
}

.why {
  @apply flex-1 ink-text-caption;
}

.reason {
  @apply text-ink-secondary;
}

.row[data-state="approved"] .reason {
  @apply text-success;
}

.row[data-state="refused"] .reason {
  @apply text-danger;
}

.where {
  @apply text-ink-secondary;
}

.act,
.x {
  @apply hidden;
}

.row:hover .act,
.row:focus-within .act,
.row:hover .x,
.row:focus-within .x,
.row[data-state="approved"] .x,
.row[data-state="refused"] .act,
.row[data-state="refused"] .x,
.row[data-state="letgo"] .act,
.row[data-state="letgo"] .x,
.row[data-gone="true"] .x {
  @apply inline-flex;
}

@media (hover: none) {
  .act,
  .x {
    @apply inline-flex;
  }
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-line;
  }

  .row[data-state="approved"]:hover {
    @apply bg-line;
  }
}

.note {
  @apply ink-text-caption text-pretty text-ink-secondary;
}
</style>
