<script lang="ts" setup>
import { useShortcuts } from "@cela/design";
import { Plus } from "@lucide/vue";
import { useIntervalFn } from "@vueuse/core";
import type { OrgConversation } from "~/utils/org";
import type { TaskMeta } from "~/utils/tasks";

const READ_MS = 5000;

const sc = useSidecar();
const task = $task();
const desk = $desk();
const nav = $nav();
const events = useEvents();
const conversationMenu = $conversationMenu();
const newProject = $newProject();
const flow = $projectFlow();
const menu = useTemplateRef<{ openFor: (event: MouseEvent, meta: TaskMeta) => void }>("menu");

const tree = useOrgTree();

const front = (row: OrgConversation): boolean => !task.slug && row.key === sc.sessionKey.value;

const openConversation = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });

const menuFor = (event: MouseEvent, row: OrgConversation): void =>
  conversationMenu.openFor(event, { key: row.key, title: row.title, open: () => openConversation(row) });

useShortcuts(
  {
    N: () => {
      desk.isNaming = true;
    },
    "Mod+Z": () => desk.undoLast(),
  },
  { when: () => !task.isEditing && !sc.failure.value },
);

const heard = ({ data }: { data: { slug: string } }): void => {
  void desk.load();
  void task.readTasks();
  if (data.slug === task.slug) void task.refresh();
};

void task.loadProjects();
void task.readTasks();
events.on("task.changed", heard);
events.on("task.escalated", heard);
events.on("task.decided", heard);

// A stamp changes with no event when Mode's own CLI writes it, so the tree reads the catalogue again.
useIntervalFn(() => void task.readTasks(), READ_MS);
// Routing a backlog task asks a model, so the desk is read when the backlog changes rather than on the poll.
watch(
  () => tree.value.inbox.map((one) => one.slug).join(" "),
  () => void desk.load(),
  { immediate: true },
);
</script>

<template>
  <nav class="tree" data-region="org-tree" role="tree" aria-label="Who is where">
    <OrgBacklog :inbox="tree.inbox" :projects="tree.projects" @menu="(event, meta) => menu?.openFor(event, meta)" />

    <OrgGroup
      v-for="group in tree.projects"
      :key="group.project.key"
      :group="group"
      @menu="(event, meta) => menu?.openFor(event, meta)"
    />

    <ProjectTreeDraft v-if="newProject.hasDraft" />
    <button
      v-else
      class="door plain-button focusable"
      type="button"
      data-tip="Folders in, an organisation out"
      @click="flow.openNew()"
    >
      <span class="door-gap" aria-hidden="true" />
      <UiIcon :icon="Plus" size="xs" />New project
    </button>

    <template v-if="tree.unplaced.length">
      <span class="section mono-meta" data-gap="true">No project</span>
      <OrgRow
        v-for="row in tree.unplaced"
        :key="row.key"
        class="carry"
        :agent="row.agent"
        :conversation="row.key"
        :data-ghost="desk.carrying === row.key"
        :doing="row.doing"
        draggable="true"
        :is-front="front(row)"
        :mark="row.mark"
        :name="row.name"
        :role="row.role"
        :tip="row.title"
        @contextmenu.prevent="menuFor($event, row)"
        @dragend="desk.letGo"
        @dragstart="desk.carry($event, row)"
        @open="openConversation(row)"
      />
    </template>
  </nav>
  <OrgTaskMenu ref="menu" />
</template>

<style scoped>
.tree {
  @apply flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-2 pt-1.5 pb-2;
}

.tree > * {
  @apply flex-none;
}

.door {
  @apply mt-1.5 flex h-7.5 items-center gap-1.5 rounded-lg border-0 bg-transparent pr-2 pl-1 text-left typo-body font-semibold text-muted hover:bg-sunken hover:text-fg;
}

.door-gap {
  @apply w-3.25 flex-none;
}

.section {
  @apply flex h-6 items-center px-1.5 text-subtle;
}

.section[data-gap="true"] {
  @apply mt-2;
}

.carry {
  @apply cursor-grab;
}

.carry[data-ghost="true"] {
  @apply border-dashed border-border-strong opacity-50;
}
</style>
