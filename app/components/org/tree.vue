<script lang="ts" setup>
import { Button, Icon, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import { useIntervalFn } from "@vueuse/core";
import type { LatestMessage } from "~~/shared/types/conversation/status";
import type { Mark } from "~/utils/org";
import type { TaskMeta } from "~/utils/workstream/look";

const READ_MS = 5000;

const sidecar = $sidecar();
const task = $task();
const desk = $desk();
const nav = $nav();
const events = useEvents();
const { creation, editor, flow } = $project();
const list = useTemplateRef<HTMLElement>("list");
const { phase, press } = useOrgCarry(() => list.value ?? undefined);
const menu = useTemplateRef<{ openFor: (event: MouseEvent, meta: TaskMeta) => void }>("menu");

const tree = useOrgTree();
const isLoaded = useOrgTreeLoaded();
const bar = $frontProject();
const chief = $chief();
const { waiting } = $notice();
const cover = $cover();
const ticket = $ticket();

const scoped = computed(() => tree.value.projects.filter((one) => one.project.key === bar.project?.key));
const isScoped = computed(() => scoped.value.length > 0);
const shown = computed(() => (isScoped.value ? scoped.value : tree.value.projects));
const chiefs = computed(() => tree.value.assistants.filter((one) => one.project === bar.project?.key));
const room = computed(() => chiefs.value[0]);

// The count beside it says what waits on you, so in words it only stands in for a first message.
const latest = computed((): LatestMessage | undefined => {
  if (room.value?.latest || !waiting.left) return room.value?.latest;
  const text = waiting.left === 1 ? "One thing needs you" : `${waiting.left} things need you`;
  return { at: waiting.newest, by: "agent", text };
});

// What waits on you is the count's to say, so the dot is only for what it finished since you looked.
const mark = computed((): Mark => (room.value?.mark === "unseen" ? "unseen" : "idle"));

const isAtRoom = computed(() => !nav.here || (!!chief.key && nav.isAt({ kind: "conversation", key: chief.key })));
const isAtBoard = computed(() => !cover.isOpen && (nav.here?.kind === "board" || nav.here?.kind === "ticket"));

const openBoard = (): void => {
  if (ticket.project) return ticket.toBoard();
  if (bar.project) nav.go({ kind: "board", project: bar.project.key });
};

useShortcuts({ "Mod+Z": () => desk.undoLast() }, { when: () => !task.isEditing && !sidecar.failure });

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
  <nav
    ref="list"
    class="tree"
    :data-carry="phase"
    data-region="org-tree"
    role="tree"
    aria-label="Who is where"
    :aria-busy="!isLoaded"
    @click="cover.close()"
    @pointerdown="press"
  >
    <template v-if="isLoaded">
      <template v-if="bar.project">
        <OrgRow
          :agent="{ name: ROLE_NAME.EA }"
          :conversation="room?.key"
          :count="waiting.left"
          :is-front="isAtRoom"
          :latest="latest"
          :mark="mark"
          :name="ROLE_NAME.EA"
          data-region="chief-place"
          role="EA"
          @open="chief.open"
        />
        <HelperRow :project="bar.project.key" />
        <OrgRow data-region="board-place" :is-front="isAtBoard" mark="idle" name="Board" @open="openBoard">
          <template #lead><Icon name="board" /></template>
        </OrgRow>
      </template>

      <OrgGroup
        v-for="group in shown"
        :key="group.project.key"
        :group="group"
        :is-bare="isScoped"
        @menu="(event, meta) => menu?.openFor(event, meta)"
      />

      <ProjectTreeDraft v-if="editor.hasDraft && !creation.made" />
      <Tooltip v-else-if="!tree.projects.length" label="Folders in, an organization out">
        <Button class="new" size="sm" variant="ghost" @click="flow.openNew()">
          <Icon name="plus" :size="14" />
          New project
        </Button>
      </Tooltip>
    </template>
  </nav>
  <OrgWorkstreamMenu ref="menu" />
</template>

<style scoped>
/* The list runs to the window's edge and fades there, so no row is cut through, and its last one stops clear of the fade. */
.tree {
  @apply flex min-h-0 flex-1 scroll-pb-10 scrollbar-thin flex-col overflow-y-auto px-2 pb-10 select-none;
  scrollbar-color: transparent transparent;
  mask-image: linear-gradient(
    to bottom,
    transparent,
    black var(--tree-top),
    black calc(100% - --spacing(10)),
    transparent
  );
  animation: tree-top linear both;
  animation-timeline: scroll(self);
  animation-range: 0 --spacing(10);
}

.tree:hover {
  scrollbar-color: var(--line) transparent;
}

.tree > * {
  @apply flex-none;
}

/* While something is carried every row leaves the pointer alone, and only what it can change places with stays bright. */
.tree[data-carry] {
  @apply cursor-grabbing;
}

.tree[data-carry] > :deep(*) {
  @apply pointer-events-none;
}

.tree[data-carry] :deep(:is([data-moves="true"], [role="treeitem"])) {
  transition-property: transform, opacity, background-color;
  @apply duration-base ease-out;
}

.tree[data-carry] :deep([data-moves="true"]) {
  transform: translateY(var(--carry-y));
}

.tree[data-carry="held"] :deep([role="treeitem"]:not([data-beside="true"], [data-beside="true"] *)) {
  @apply opacity-35;
}

.tree[data-carry] :deep([data-held="true"]) {
  @apply z-10;
  translate: 0 var(--carry-by);
}

.tree[data-carry="landing"] :deep([data-held="true"]) {
  transition-property: transform, translate, background-color;
}

.tree[data-carry] :deep([data-held="true"])::before {
  content: "";
  top: var(--carry-top);
  height: var(--carry-h);
  @apply absolute inset-x-0 -z-1 rounded-lg bg-surface-raised shadow-float transition-[height,opacity] duration-base ease-out;
}

.tree[data-carry="landing"] :deep([data-held="true"])::before {
  @apply opacity-0;
}

.tree[data-carry] :deep([data-beside="true"] [role="alert"]) {
  @apply opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .tree[data-carry] :deep(*),
  .tree[data-carry] :deep([data-held="true"])::before {
    @apply transition-none;
  }
}

.new {
  @apply mt-1 self-start;
}

@property --tree-top {
  inherits: false;
  initial-value: 0px;
  syntax: "<length>";
}

/* Only a scrolled list fades under the search, since at rest its first row is whole. */
@keyframes tree-top {
  to {
    --tree-top: --spacing(10);
  }
}
</style>
