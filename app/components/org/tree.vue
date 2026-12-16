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
const newProject = $newProject();
const flow = $projectFlow();
const menu = useTemplateRef<{ openFor: (event: MouseEvent, meta: TaskMeta) => void }>("menu");

const tree = useOrgTree();
const isLoaded = useOrgTreeLoaded();
const bar = $frontProject();
const door = $door();
const stack = $noticeStack();

const scoped = computed(() => tree.value.projects.filter((one) => one.project.key === bar.project?.key));
const isScoped = computed(() => scoped.value.length > 0);
const shown = computed(() => (isScoped.value ? scoped.value : tree.value.projects));
const chiefs = computed(() => tree.value.assistants.filter((one) => one.project === bar.project?.key));
const room = computed(() => chiefs.value[0]);

const front = (row: OrgConversation): boolean => !task.slug && row.key === sc.sessionKey.value;

const openConversation = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });

const openRoom = (): void => {
  if (room.value) openConversation(room.value);
  else door.isOpen = true;
};

useShortcuts({ "Mod+Z": () => desk.undoLast() }, { when: () => !task.isEditing && !sc.failure.value });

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
</script>

<template>
  <nav class="tree" data-region="org-tree" role="tree" aria-label="Who is where" :aria-busy="!isLoaded">
    <template v-if="isLoaded">
      <OrgHead
        v-if="bar.project"
        :has-chevron="false"
        :is-front="!!room && front(room)"
        kind="domain"
        :mark="room && Org.isForYou(room.mark) ? room.mark : undefined"
        name="Your room"
        :tag="stack.here.needs ? String(stack.here.needs) : undefined"
        :tip="`You and ${door.chief}`"
        @name="openRoom"
      >
        <template #lead><Icon name="lock" :size="12" /></template>
      </OrgHead>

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
</style>
