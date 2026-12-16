<script lang="ts" setup>
import { MenuBack, MenuField, MenuItem, MenuLabel, MenuList, MenuSeparator } from "@cela/design";
import { Priority } from "~~/shared/types/workstream/state";
import type { TicketSet } from "~/stores/ticket";
import type { TaskMeta } from "~/utils/workstream/look";

const { meta } = defineProps<{ meta: TaskMeta }>();
const emit = defineEmits<{ close: [] }>();

const sc = useSidecar();
const ticket = $ticket();
const chrome = useChrome();
const nav = $nav();

const picking = ref<"priority" | "team">();
const query = ref("");
const teamList = useTemplateRef<{ $el: HTMLElement }>("teamList");

const domain = computed(() => Tasks.domainOf(sc.catalogue.value, meta)?.title);
const parent = computed(() => {
  const slug = meta.task.parent;
  return slug ? (sc.catalogue.value.find((one) => one.slug === slug)?.title ?? slug) : undefined;
});
const teamGroups = computed(() =>
  Tasks.teamGroupsOf(sc.catalogue.value, { project: meta.task.project, query: query.value }),
);
const hasTeams = computed(() => !!Tasks.teamGroupsOf(sc.catalogue.value, { project: meta.task.project }).length);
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

// The settings have closed by the time a change fails, so its toast says where to set it again.
const set = async (fields: TicketSet): Promise<void> => {
  picking.value = undefined;
  emit("close");
  const failure = await ticket.set(meta.slug, fields);
  if (failure) chrome.toast(withNextStep(failure, "Set it again from the ticket's settings."), "destructive");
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
  <MenuList v-else-if="picking === 'team'" ref="teamList" label="Team" :rows="9">
    <MenuBack @back="picking = undefined">
      <MenuField
        v-model="query"
        label="Filter teams"
        placeholder="Filter teams"
        @enter="firstTeam && set({ team: firstTeam.slug })"
      />
    </MenuBack>
    <template v-for="group in teamGroups" :key="group.domain">
      <MenuLabel>{{ group.domain }}</MenuLabel>
      <MenuItem
        v-for="one in group.teams"
        :key="one.slug"
        :checked="meta.task.team === one.slug"
        radio
        @click="set({ team: one.slug })"
      >
        {{ Tasks.nameOf(sc.catalogue.value, one.slug).name }}
      </MenuItem>
    </template>
    <p v-if="!teamGroups.length" class="state-list">
      {{ hasTeams ? `No team matches ${query.trim()}` : "This project has no team yet" }}
    </p>
  </MenuList>
  <MenuList v-else label="Ticket settings">
    <MenuItem :checked="!!meta.task.bug" @click="set({ bug: !meta.task.bug })">Bug</MenuItem>
    <MenuSeparator />
    <MenuItem opens @click="pick('priority')">
      Priority
      <template #end>
        <span class="value level">
          <TicketPriority v-if="meta.task.priority" :level="meta.task.priority" />{{ meta.task.priority ?? "none" }}
        </span>
      </template>
    </MenuItem>
    <MenuItem :detail="teamDetail" opens @click="pick('team')">
      Team
      <template #end>
        <span class="value">{{ meta.task.team ? Tasks.nameOf(sc.catalogue.value, meta.task.team).name : "none" }}</span>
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
</style>
