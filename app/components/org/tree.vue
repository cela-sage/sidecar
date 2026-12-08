<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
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
const bar = $frontProject();

const scoped = computed(() => tree.value.projects.filter((one) => one.project.key === bar.project?.key));
const isScoped = computed(() => scoped.value.length > 0);
const shown = computed(() => (isScoped.value ? scoped.value : tree.value.projects));
const room = computed(() => tree.value.assistants[0]);
const online = computed(() => Org.onlineOf(tree.value.assistants).length);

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
    <OrgHead
      v-if="room"
      :has-chevron="false"
      :is-front="front(room)"
      kind="domain"
      :mark="Org.isForYou(room.mark) ? room.mark : undefined"
      name="Your room"
      :tag="online ? String(online) : undefined"
      tip="You and your assistants"
      @name="openConversation(room)"
    >
      <template #lead><Icon name="lock" :size="12" /></template>
    </OrgHead>

    <OrgBacklog :inbox="tree.inbox" :projects="tree.projects" @menu="(event, meta) => menu?.openFor(event, meta)" />

    <OrgGroup
      v-for="group in shown"
      :key="group.project.key"
      :group="group"
      :is-bare="isScoped"
      @menu="(event, meta) => menu?.openFor(event, meta)"
    />

    <ProjectTreeDraft v-if="newProject.hasDraft" />
    <Tooltip v-else-if="!tree.projects.length" label="Folders in, an organisation out">
      <button class="door plain-button focusable" type="button" @click="flow.openNew()">
        <span class="door-lead" aria-hidden="true"><Icon name="plus" :size="12" /></span>New project
      </button>
    </Tooltip>

    <template v-if="tree.unplaced.length">
      <span class="section mono-meta" data-gap="true">No project</span>
      <OrgRow
        v-for="row in tree.unplaced"
        :key="row.key"
        class="carry"
        :agent="row.agent"
        :conversation="row.key"
        :data-ghost="desk.carrying === row.key"
        draggable="true"
        :is-front="front(row)"
        :mark="row.mark"
        :presence="row.presence"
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
  @apply flex min-h-0 flex-1 flex-col overflow-y-auto p-2;
}

.tree > * {
  @apply flex-none;
}

.door {
  @apply mt-1 flex h-7 items-center gap-2 rounded-md border-0 bg-transparent px-2 text-left ink-text-body text-ink-secondary transition-colors duration-instant ease-out hover:bg-surface-raised hover:text-ink;
}

.door-lead {
  @apply grid size-4 flex-none place-items-center;
}

.section {
  @apply flex h-6 items-center px-1.5 text-ink-tertiary;
}

.section[data-gap="true"] {
  @apply mt-2;
}

.carry {
  @apply cursor-grab;
}

.carry[data-ghost="true"] {
  @apply border-dashed border-line-strong opacity-50;
}
</style>
