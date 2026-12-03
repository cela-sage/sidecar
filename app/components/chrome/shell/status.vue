<script lang="ts" setup>
import { ChevronRight } from "@lucide/vue";
import { useNow } from "@vueuse/core";
import { TicketBoard } from "~/utils/ticket/board";

const sc = useSidecar();
const ticket = $ticket();
const task = $task();
const usage = $usage();
const bar = $frontProject();
const now = useNow({ interval: 30_000 });

const plan = computed(() => Usage.rows(usage.limits, now.value.getTime()));

const placeOf = (): string[] => {
  if (ticket.project) {
    const column = ticket.meta ? TicketBoard.columnOf(ticket.meta.task.state)?.title : undefined;
    return ["Board", ...(column ? [column] : []), ...(ticket.meta ? [ticket.meta.title] : [])];
  }
  if (task.slug) return [`#${task.slug}`];
  const session = sc.sessions.value.find((one) => one.key === sc.sessionKey.value);
  return session ? [session.agent?.name ?? nameOf(session)] : [];
};

const crumbs = computed(() => [...(bar.project ? [bar.project.name] : []), ...placeOf()]);
</script>

<template>
  <footer class="status ink-text-caption" data-region="status-line">
    <nav class="crumbs" aria-label="Where you are">
      <template v-for="(name, at) in crumbs" :key="at">
        <UiIcon v-if="at" :icon="ChevronRight" size="xs" />
        <span :data-last="at === crumbs.length - 1">{{ name }}</span>
      </template>
    </nav>
    <span class="grow" />
    <span v-if="ticket.waiting" class="wait"><i class="dot" />{{ ticket.waiting }} wait on you</span>
    <span
      v-for="row in plan"
      :key="row.kind"
      class="use"
      role="img"
      :aria-label="`${row.name} plan usage, ${row.percent} percent`"
      :data-tip="Usage.tip(row)"
    >
      <span class="ink-text-meta">{{ row.label }}</span>
      <span class="meter"><i :style="{ width: `${Math.min(row.percent, 100)}%` }" /></span>
      <span class="ink-text-meta">{{ row.percent }}%</span>
    </span>
  </footer>
</template>

<style scoped>
.status {
  @apply col-span-full flex min-w-0 items-center gap-4 px-4 text-ink-secondary;
}

.crumbs,
.wait,
.use {
  @apply inline-flex min-w-0 flex-none items-center gap-1.5;
}

.crumbs {
  @apply flex-initial;
}

.crumbs [data-last="true"] {
  @apply min-w-0 truncate font-medium text-ink;
}

.grow {
  @apply flex-1;
}

.dot {
  @apply size-1.5 flex-none rounded-full bg-danger;
}

.meter {
  @apply block h-1 w-12 overflow-hidden rounded-full bg-line-strong;
}

.meter i {
  @apply block h-full rounded-full bg-invert;
}
</style>
