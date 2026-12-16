<script lang="ts" setup>
import { MenuBack, MenuField, MenuItem, MenuLabel, MenuList, MenuSeparator } from "@cela/design";
import { Priority } from "~~/shared/types/task";
import { Workstreams } from "~~/shared/utils/workstream";
import type { TicketSet } from "~/stores/ticket";
import type { TaskMeta } from "~/utils/tasks";

const { meta } = defineProps<{ meta: TaskMeta }>();
const emit = defineEmits<{ close: [] }>();

interface TeamGroup {
  domain: string;
  teams: TaskMeta[];
}

const sc = useSidecar();
const ticket = $ticket();
const nav = $nav();

const picking = ref<"priority" | "team">();
const query = ref("");
const teamList = useTemplateRef<{ $el: HTMLElement }>("teamList");

const canSet = computed(() => meta.task.state === "backlog");
const domain = computed(() => Tasks.domainOf(sc.catalogue.value, meta)?.title);
const parent = computed(() => {
  const slug = meta.task.parent;
  return slug ? (sc.catalogue.value.find((one) => one.slug === slug)?.title ?? slug) : undefined;
});
const teamGroups = computed((): TeamGroup[] => {
  const words = query.value.trim().toLowerCase();
  const groups = new Map<string, TaskMeta[]>();
  for (const one of Tasks.withDomains(sc.catalogue.value)) {
    if (!Workstreams.isTeam(one.task) || one.task.project !== meta.task.project) continue;
    if (words && !one.slug.includes(words)) continue;
    const name = Tasks.domainOf(sc.catalogue.value, one)?.title ?? "No domain";
    groups.set(name, [...(groups.get(name) ?? []), one]);
  }
  return [...groups]
    .map(([name, teams]) => ({ domain: name, teams: teams.toSorted((a, b) => a.slug.localeCompare(b.slug)) }))
    .toSorted((a, b) => a.domain.localeCompare(b.domain));
});
const hasTeams = computed(() =>
  Tasks.withDomains(sc.catalogue.value).some(
    (one) => Workstreams.isTeam(one.task) && one.task.project === meta.task.project,
  ),
);
const firstTeam = computed(() => teamGroups.value[0]?.teams[0]);
const lead = computed(() => {
  const { team } = meta.task;
  if (!team) return undefined;
  const seat = Tasks.railOf(sc.sessions.value, team).find((one) => one.seat?.role === "AL");
  return seat ? (seat.agent?.name ?? nameOf(seat)) : undefined;
});
const teamDetail = computed(
  () => [domain.value, lead.value && `planned by ${lead.value}`].filter(Boolean).join(", ") || undefined,
);

const pick = async (to: "priority" | "team"): Promise<void> => {
  query.value = "";
  picking.value = to;
  if (to !== "team") return;
  await nextTick();
  teamList.value?.$el.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: "nearest" });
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
    <MenuBack @back="picking = undefined" />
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
  <MenuList v-else-if="picking === 'team'" ref="teamList" class="teams" label="Team">
    <MenuBack @back="picking = undefined" />
    <MenuField
      v-model="query"
      label="Filter teams"
      placeholder="Filter teams"
      @enter="firstTeam && set({ team: firstTeam.slug })"
    />
    <template v-for="group in teamGroups" :key="group.domain">
      <MenuLabel>{{ group.domain }}</MenuLabel>
      <MenuItem
        v-for="one in group.teams"
        :key="one.slug"
        :checked="meta.task.team === one.slug"
        radio
        @click="set({ team: one.slug })"
      >
        # {{ one.slug }}
      </MenuItem>
    </template>
    <p v-if="!teamGroups.length" class="state">{{ hasTeams ? "No team matches" : "This project has no team yet" }}</p>
  </MenuList>
  <MenuList v-else label="Ticket settings">
    <MenuItem :checked="!!meta.task.bug" :disabled="!canSet" @click="set({ bug: !meta.task.bug })">Bug</MenuItem>
    <MenuSeparator />
    <MenuItem :disabled="!canSet" opens @click="pick('priority')">
      Priority
      <template #end>
        <span class="value level">
          <TicketPriority v-if="meta.task.priority" :level="meta.task.priority" />{{ meta.task.priority ?? "none" }}
        </span>
      </template>
    </MenuItem>
    <MenuItem :detail="teamDetail" :disabled="!canSet" opens @click="pick('team')">
      Team
      <template #end>
        <span class="value">{{ meta.task.team ? `# ${meta.task.team}` : "none" }}</span>
      </template>
    </MenuItem>
    <MenuItem v-if="parent" @click="openParent">
      Part of
      <template #end>
        <span class="value">{{ cutAtWord(parent, 28) }}</span>
      </template>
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

.teams {
  @apply max-h-96 overflow-auto;
}

.state {
  @apply state-line text-center;
}
</style>
