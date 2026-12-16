<script lang="ts" setup>
import { MenuField, MenuItem, MenuLabel, MenuList, MenuSeparator } from "@cela/design";
import { Priority } from "~~/shared/types/task";
import { Workstreams } from "~~/shared/utils/workstream";
import type { TicketSet } from "~/stores/ticket";
import type { TaskMeta } from "~/utils/tasks";

const { meta } = defineProps<{ meta: TaskMeta }>();
const emit = defineEmits<{ close: [] }>();

const sc = useSidecar();
const ticket = $ticket();
const nav = $nav();

const picking = ref<"priority" | "team">();
const query = ref("");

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
const shownTeams = computed(() => {
  const words = query.value.trim().toLowerCase();
  return words ? teams.value.filter((one) => one.slug.includes(words)) : teams.value;
});
const lead = computed(() => {
  const { team } = meta.task;
  if (!team) return undefined;
  const seat = Tasks.railOf(sc.sessions.value, team).find((one) => one.seat?.role === "AL");
  return seat ? (seat.agent?.name ?? nameOf(seat)) : undefined;
});
const teamDetail = computed(
  () => [domain.value, lead.value && `planned by ${lead.value}`].filter(Boolean).join(", ") || undefined,
);

const pick = (to: "priority" | "team"): void => {
  query.value = "";
  picking.value = to;
};

const set = (fields: TicketSet): void => {
  picking.value = undefined;
  emit("close");
  void ticket.set(meta.slug, fields);
};

const openParent = (): void => {
  emit("close");
  nav.go({ kind: "ticket", slug: meta.task.parent ?? "" });
};
</script>

<template>
  <MenuList v-if="picking === 'priority'" label="Priority">
    <MenuLabel>Priority</MenuLabel>
    <MenuItem
      v-for="one in Priority"
      :key="one"
      :checked="meta.task.priority === one"
      radio
      @click="set({ priority: one })"
    >
      <span class="level"><TicketPriority :level="one" />{{ one }}</span>
    </MenuItem>
  </MenuList>
  <MenuList v-else-if="picking === 'team'" label="Team">
    <MenuField
      v-model="query"
      label="Filter teams"
      placeholder="Filter teams"
      @enter="shownTeams[0] && set({ team: shownTeams[0].slug })"
    />
    <MenuItem
      v-for="one in shownTeams"
      :key="one.slug"
      :checked="meta.task.team === one.slug"
      radio
      @click="set({ team: one.slug })"
    >
      # {{ one.slug }}
    </MenuItem>
    <p v-if="!shownTeams.length" class="state">
      {{ teams.length ? "No team matches" : "This project has no team yet" }}
    </p>
  </MenuList>
  <MenuList v-else label="Ticket settings">
    <MenuItem :checked="!!meta.task.bug" :disabled="!canSet" @click="set({ bug: !meta.task.bug })">Bug</MenuItem>
    <MenuSeparator />
    <MenuItem :disabled="!canSet" @click="pick('priority')">
      Priority
      <template #end>
        <span class="value level"
          ><TicketPriority v-if="meta.task.priority" :level="meta.task.priority" />{{
            meta.task.priority ?? "none"
          }}</span
        >
      </template>
    </MenuItem>
    <MenuItem :detail="teamDetail" :disabled="!canSet" @click="pick('team')">
      Team
      <template #end>
        <span class="value">{{ meta.task.team ? `# ${meta.task.team}` : "none" }}</span>
      </template>
    </MenuItem>
    <MenuItem v-if="parent" @click="openParent">
      Part of
      <template #end
        ><span class="value parent">{{ parent }}</span></template
      >
    </MenuItem>
  </MenuList>
</template>

<style scoped>
.value {
  @apply min-w-0 truncate text-ink-secondary;
}

.level {
  @apply flex items-center gap-1.5;
}

.parent {
  @apply max-w-40;
}

.state {
  @apply state-line text-center;
}
</style>
