<script lang="ts" setup>
import { X } from "@lucide/vue";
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
const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

const whenOf = ({ at }: BlockedRow): string => {
  const now = Date.now();
  if (now - at < RECENT_MS) return "now";
  return new Date(at).toDateString() === new Date(now).toDateString() ? time.format(at) : day.format(at);
};

const whereOf = ({ key }: BlockedRow): string => {
  const place = Org.placeOf(tree.value, key);
  if (place?.group) return `${place.group.project.name} · ${place.row.name}`;
  const session = sc.sessions.value.find((one) => one.key === key);
  return session ? nameOf(session) : key;
};

const whyOf = ({ reason, state }: BlockedRow): string => {
  if (state === "approved") return "Approved";
  return state === "retrying" ? "Retrying" : `Auto mode: ${reason}`;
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
        <span class="what fades">{{ row.what }}</span>
        <span class="when">{{ whenOf(row) }}</span>
      </div>
      <span class="command fades" :data-tip="row.command">{{ row.command }}</span>
      <div class="foot">
        <span class="why fades">
          <span class="reason" :class="{ shimmer: row.state === 'retrying' }">{{ whyOf(row) }}</span>
          <span class="where"> · {{ whereOf(row) }}</span>
        </span>
        <UiButton
          v-if="!row.isGone && !isApproving(row.state) && !blocked.pressed.includes(row.id)"
          class="act"
          :data-tip="TIP"
          size="xs"
          variant="primary"
          @click="blocked.approve(row)"
        >
          Approve
        </UiButton>
        <button
          aria-label="Dismiss"
          class="x plain-button focusable"
          data-tip="Dismiss"
          type="button"
          @click="blocked.dismiss(row)"
        >
          <UiIcon :icon="X" size="xs" />
        </button>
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
  @apply bg-surface-raised;
}

.row[data-state="refused"],
.row[data-state="letgo"],
.row[data-gone="true"] {
  @apply bg-surface-raised;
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

.fades {
  @apply min-w-0 overflow-hidden whitespace-nowrap;
  mask-image: linear-gradient(to right, black calc(100% - --spacing(4)), transparent);
}

.top {
  @apply flex items-baseline gap-2;
}

.what {
  @apply flex-1 ink-text-caption font-medium;
}

.when {
  @apply flex-none font-mono ink-text-caption text-ink-secondary;
}

.command {
  @apply font-mono ink-text-caption leading-4.5;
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

.x {
  @apply size-5.5 flex-none items-center justify-center rounded-sm border-0 bg-transparent text-ink-secondary;
}

.x:hover {
  @apply bg-surface text-ink;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-surface-raised;
  }

  .row[data-state="approved"]:hover {
    @apply bg-surface-raised;
  }
}

.note {
  @apply ink-text-caption text-pretty text-ink-secondary;
}
</style>
