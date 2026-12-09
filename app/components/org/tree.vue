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
const folds = useOrgFolds();
const room = computed(() => tree.value.assistants[0]);
const online = computed(() => Org.onlineOf([...tree.value.assistants, ...tree.value.homeless]).length);
const roomMark = computed(() =>
  [...tree.value.assistants, ...tree.value.homeless].map((one) => one.mark).find(Org.isForYou),
);
const roomOpens = computed(() => tree.value.homeless.some((row) => Org.isActNow(row.mark) || front(row)));
const isRoomOpen = computed(() => folds.isOpen("room", roomOpens.value));

const front = (row: OrgConversation): boolean => !task.slug && row.key === sc.sessionKey.value;

const openConversation = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });

const menuFor = (event: MouseEvent, row: OrgConversation): void =>
  conversationMenu.openFor(event, { key: row.key, title: row.title, open: () => openConversation(row) });

const roomName = (): void => {
  if (room.value) openConversation(room.value);
  else folds.toggle("room", isRoomOpen.value);
};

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
      v-if="room || tree.homeless.length"
      :has-chevron="tree.homeless.length > 0"
      :is-front="!!room && front(room)"
      :is-open="isRoomOpen"
      kind="domain"
      :mark="roomMark"
      name="Your room"
      :tag="online ? String(online) : undefined"
      :tip="room ? 'You, your assistants and your own conversations' : 'Your own conversations'"
      @fold="folds.toggle('room', isRoomOpen)"
      @name="roomName"
    >
      <template #lead><Icon name="lock" :size="12" /></template>
    </OrgHead>
    <template v-if="isRoomOpen">
      <OrgRow
        v-for="row in tree.homeless"
        :key="row.key"
        class="carry"
        :agent="row.agent"
        :conversation="row.key"
        :data-ghost="desk.carrying === row.key"
        :depth="1"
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

.carry {
  @apply cursor-grab;
}

.carry[data-ghost="true"] {
  @apply border-dashed border-line-strong opacity-50;
}
</style>
