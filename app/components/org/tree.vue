<script lang="ts" setup>
import { Button, Icon, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { TaskMeta } from "~/utils/workstream/look";

const sidecar = $sidecar();
const task = $task();
const desk = $desk();
const nav = $nav();
const events = useEvents();
const { creation, editor, flow, lead: projectLead } = $project();
const list = useTemplateRef<HTMLElement>("list");
const { phase, press } = useOrgCarry(() => list.value ?? undefined);
const menu = useTemplateRef<{ openFor: (event: MouseEvent, meta: TaskMeta) => void }>("menu");

const tree = useOrgTree();
const isLoaded = useOrgTreeLoaded();
const bar = $frontProject();
const { waiting } = $notice();
const chief = $chief();
const cover = $cover();
const ticket = $ticket();
const dock = $dock();
const routine = $routine();

const scoped = computed(() => tree.value.projects.filter((one) => one.project.key === bar.project?.key));
const isScoped = computed(() => scoped.value.length > 0);
const shown = computed(() => (isScoped.value ? scoped.value : tree.value.projects));
const { latest, mark, room } = useProjectRoom({
  project: () => bar.project?.key,
  waits: () => ({ count: waiting.left, newest: waiting.newest }),
});

const isAtRoom = computed(
  () => !nav.here || (!!projectLead.key && nav.isAt({ kind: "conversation", key: projectLead.key })),
);
const isAtBoard = computed(() => !cover.isOpen && (nav.here?.kind === "board" || nav.here?.kind === "ticket"));

// A row the tree has scrolled away would fly in over the search field, since its picture is not cut by the tree.
const spaceOf = (project: string): string | undefined =>
  chief.crossing && !list.value?.scrollTop ? `project:${project}` : undefined;

const isAtComing = computed(() => !cover.isOpen && nav.here?.kind === "coming");

const isAtCode = computed(() => !cover.isOpen && nav.here?.kind === "code");

const openBoard = (): void => {
  if (ticket.slug) return ticket.toBoard();
  if (bar.project) nav.go({ kind: "board", project: bar.project.key });
};

const openCode = (project: string): void => {
  nav.go({ kind: "code", project });
  if (!dock.isOpen || dock.tool !== "git") dock.press("git");
};

useShortcuts({ "Mod+Z": () => desk.undoLast() }, { when: () => !task.isEditing && !sidecar.failure });

const heard = ({ data }: { data: { slug: string } }): void => {
  void desk.load();
  void task.readTasks();
  if (data.slug === task.slug) void task.refresh();
};

void task.loadProjects();
events.on("task.changed", heard);
events.on("task.escalated", heard);
events.on("task.decided", heard);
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
          :agent="projectLead.look"
          :conversation="room?.key"
          :count="waiting.left"
          :is-front="isAtRoom"
          :latest="latest"
          :mark="mark"
          :name="projectLead.look.name"
          data-region="lead-place"
          :data-space="spaceOf(bar.project.key)"
          data-space-move="carry"
          role="PL"
          @open="projectLead.open"
        />
        <HelperRow :project="bar.project.key" />
        <OrgRow data-region="board-place" :is-front="isAtBoard" mark="idle" name="Board" @open="openBoard">
          <template #lead><Icon name="board" /></template>
        </OrgRow>
        <OrgRow data-region="code-place" :is-front="isAtCode" mark="idle" name="Code" @open="openCode(bar.project.key)">
          <template #lead><Icon name="gitBranch" /></template>
        </OrgRow>
        <OrgRow
          v-if="isAtComing || routine.hasAny(bar.project.key)"
          data-region="coming-place"
          :is-front="isAtComing"
          mark="idle"
          name="Coming up"
          @open="nav.go({ kind: 'coming', project: bar.project.key })"
        >
          <template #lead><Icon name="clock" /></template>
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
      <Tooltip v-else-if="!tree.projects.length" label="Folders in, a team of AI agents out">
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

/* The veil over the project is no part of the row's own picture, which would light up as it leaves. */
.shell[data-crossing="in"] .tree > [data-space] {
  @apply opacity-50;
}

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

@keyframes tree-top {
  to {
    --tree-top: --spacing(10);
  }
}
</style>
