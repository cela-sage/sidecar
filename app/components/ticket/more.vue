<script lang="ts" setup>
import { MenuBack, MenuField, MenuItem, MenuLabel, MenuList, MenuSeparator } from "@cela/design";
import type { TicketSet } from "~~/shared/api/ticket";
import type { TaskMeta } from "~/utils/workstream/look";
import { Priority, Tester } from "~~/shared/types/workstream/state";

export type TicketPick = "priority" | "team" | "reviewers";

const { meta } = defineProps<{ meta: TaskMeta }>();
const emit = defineEmits<{ close: [] }>();
const picking = defineModel<TicketPick | undefined>("picking");

const TESTER_NAME: Record<Tester, string> = { pr: "Whoever approves the PR", you: "You" };

const sidecar = $sidecar();
const ticket = $ticket();
const saved = $saved();
const toasts = $toasts();
const nav = $nav();
const query = ref("");

const isNext = computed(() => meta.task.state === "backlog");
const team = computed(() =>
  meta.task.team ? `# ${Tasks.nameOf(sidecar.catalogue, meta.task.team).name}` : "none yet",
);
const groups = computed(() =>
  Tasks.teamGroupsOf(sidecar.catalogue, { project: meta.task.project, query: query.value }),
);
const reviewers = computed(() => ticket.reviewersOf(meta.task));
const reviewed = computed(
  () => andList(reviewers.value.map((one) => (one === "pr" ? "the PR" : TESTER_NAME[one]))) || "no one",
);

const pick = (to?: TicketPick): void => {
  query.value = "";
  picking.value = to;
};

const set = async (fields: TicketSet): Promise<void> => {
  emit("close");
  const failure = await ticket.set(meta.slug, fields);
  if (failure) toasts.show(withNextStep(failure, "Set it again from the ticket's menu."), "destructive");
};

const start = async (): Promise<void> => {
  emit("close");
  const failure = await ticket.start(meta);
  if (failure) toasts.show(failure, "destructive");
};

const setFirst = (): void => {
  const first = groups.value[0]?.teams[0];
  if (first) void set({ team: first.slug });
};

const turn = (one: Tester): void => {
  saved.ticket.testers = Tester.filter((other) => saved.ticket.testers.includes(other) !== (other === one));
};

const act = (run: () => void): void => {
  emit("close");
  run();
};
</script>

<template>
  <MenuList v-if="picking === 'priority'" label="Priority">
    <MenuBack @back="pick()" />
    <MenuItem
      v-for="one in Priority"
      :key="one"
      :checked="meta.task.priority === one"
      radio
      @click="set({ priority: one })"
    >
      {{ capital(one) }}
    </MenuItem>
  </MenuList>
  <MenuList v-else-if="picking === 'team'" label="Team" :rows="9">
    <MenuBack @back="pick()">
      <MenuField v-model="query" label="Find a team" placeholder="Find a team" @enter="setFirst" />
    </MenuBack>
    <template v-for="group in groups" :key="group.domain">
      <MenuLabel>{{ group.domain }}</MenuLabel>
      <MenuItem
        v-for="one in group.teams"
        :key="one.slug"
        :checked="meta.task.team === one.slug"
        radio
        @click="set({ team: one.slug })"
      >
        # {{ Tasks.nameOf(sidecar.catalogue, one.slug).name }}
      </MenuItem>
    </template>
    <p v-if="!groups.length" class="state-list">{{ query.trim() ? "No team by that name" : "No team yet" }}</p>
  </MenuList>
  <MenuList v-else-if="picking === 'reviewers'" label="Reviewed by">
    <MenuBack @back="pick()" />
    <MenuItem v-for="one in Tester" :key="one" :checked="reviewers.includes(one)" @click="turn(one)">
      {{ TESTER_NAME[one] }}
    </MenuItem>
  </MenuList>
  <MenuList v-else label="Ticket">
    <MenuItem v-if="meta.task.parent" @click="act(() => nav.go({ kind: 'ticket', slug: meta.task.parent ?? '' }))">
      Open the ticket it is part of
    </MenuItem>
    <MenuItem v-if="isNext && meta.task.team" @click="start">Start</MenuItem>
    <MenuItem opens @click="pick('team')">
      Team
      <template #end>
        <span class="value">{{ team }}</span>
      </template>
    </MenuItem>
    <MenuItem opens @click="pick('priority')">
      Priority
      <template #end>
        <span class="value">{{ meta.task.priority ?? "none" }}</span>
      </template>
    </MenuItem>
    <MenuItem v-if="isNext && ticket.needsPr(meta.task)" opens @click="pick('reviewers')">
      Reviewed by
      <template #end>
        <span class="value">{{ reviewed }}</span>
      </template>
    </MenuItem>
    <MenuItem :checked="!!meta.task.bug" @click="set({ bug: !meta.task.bug })">Bug</MenuItem>
    <MenuSeparator />
    <MenuItem danger @click="act(() => ticket.remove(meta.slug))">Delete</MenuItem>
  </MenuList>
</template>

<style scoped>
.value {
  @apply min-w-0 truncate text-ink-secondary;
}
</style>
