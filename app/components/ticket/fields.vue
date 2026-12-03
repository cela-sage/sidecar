<script lang="ts" setup>
import { ChevronDown } from "@lucide/vue";
import { Priority } from "~~/shared/types/task";
import { Titles } from "~~/shared/utils/titles";
import { Workstreams } from "~~/shared/utils/workstream";
import type { TicketSet } from "~/stores/ticket";
import type { TaskMeta } from "~/utils/tasks";

const { meta } = defineProps<{ meta: TaskMeta }>();

const sc = useSidecar();
const ticket = $ticket();
const nav = $nav();

const canSet = computed(() => meta.task.state === "backlog");
const domain = computed(() => Tasks.domainOf(sc.catalogue.value, meta)?.title);
const parent = computed(() => {
  const slug = meta.task.parent;
  return slug ? (sc.catalogue.value.find((one) => one.slug === slug)?.title ?? slug) : undefined;
});
const teams = computed(() =>
  Tasks.withDomains(sc.catalogue.value).filter(
    (one) => Workstreams.isTeam(one.task) && one.task.project === meta.task.project,
  ),
);
const lead = computed(() => {
  const { team } = meta.task;
  if (!team) return undefined;
  const seat = Tasks.railOf(sc.sessions.value, team).find((one) => Titles.parse(nameOf(one))?.role === "AL");
  return seat ? (seat.agent?.name ?? nameOf(seat)) : undefined;
});

const set = (fields: TicketSet, close: () => void): void => {
  close();
  void ticket.set(meta.slug, fields);
};
</script>

<template>
  <div class="fields" role="group" aria-label="What you set during refinement">
    <UiPopover placement="bottom" width="w-48">
      <template #trigger>
        <UiChip data-tip="The priority orders the tickets in todo" :disabled="!canSet" size="xs">
          Priority
          <TicketPriority v-if="meta.task.priority" :level="meta.task.priority" />
          <strong>{{ meta.task.priority ?? "none" }}</strong>
          <UiIcon v-if="canSet" :icon="ChevronDown" size="xs" />
        </UiChip>
      </template>
      <template #default="{ close }">
        <UiMenuItem
          v-for="one in Priority"
          :key="one"
          :aria-pressed="meta.task.priority === one"
          @click="set({ priority: one }, close)"
        >
          <TicketPriority :level="one" />{{ one }}
        </UiMenuItem>
      </template>
    </UiPopover>
    <UiPopover placement="bottom" width="w-56">
      <template #trigger>
        <UiChip data-tip="The team whose lead plans it" :disabled="!canSet" size="xs">
          Team
          <strong>{{ meta.task.team ? `#${meta.task.team}` : "none" }}</strong>
          <UiIcon v-if="canSet" :icon="ChevronDown" size="xs" />
        </UiChip>
      </template>
      <template #default="{ close }">
        <UiMenuItem
          v-for="one in teams"
          :key="one.slug"
          :aria-pressed="meta.task.team === one.slug"
          @click="set({ team: one.slug }, close)"
        >
          #{{ one.slug }}
        </UiMenuItem>
        <UiStateMessage v-if="!teams.length" align="center">This project has no team yet.</UiStateMessage>
      </template>
    </UiPopover>
    <span class="lead ink-text-caption" data-tip="The domain whose lead splits it, which follows the team"
      >Domain <strong>{{ domain ?? "none" }}</strong></span
    >
    <span v-if="lead" class="lead ink-text-caption"
      >Planned by <strong>{{ lead }}</strong></span
    >
    <UiChip
      v-if="parent"
      class="parent"
      data-tip="Open the ticket it is part of"
      size="xs"
      @click="nav.go({ kind: 'ticket', slug: meta.task.parent ?? '' })"
    >
      Part of <strong>{{ parent }}</strong>
    </UiChip>
  </div>
</template>

<style scoped>
.fields {
  @apply flex flex-none flex-wrap items-center gap-1 border-b border-b-line px-3 py-1.5;
}

.fields strong {
  @apply font-medium text-ink;
}

.lead {
  @apply pl-2 text-ink-secondary;
}

.parent {
  @apply ml-auto max-w-64 truncate;
}
</style>
