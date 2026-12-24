<script lang="ts" setup>
import { AgentAvatar, Badge, Button, Icon, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import { useIntervalFn } from "@vueuse/core";
import type { TaskMeta } from "~/utils/workstream/look";

const READ_MS = 5000;

const sc = useSidecar();
const task = $task();
const desk = $desk();
const nav = $nav();
const events = useEvents();
const newProject = $newProject();
const creation = $projectCreation();
const flow = $projectFlow();
const menu = useTemplateRef<{ openFor: (event: MouseEvent, meta: TaskMeta) => void }>("menu");

const tree = useOrgTree();
const isLoaded = useOrgTreeLoaded();
const bar = $frontProject();
const chief = $chief();
const needs = $needs();
const cover = $cover();
const ticket = $ticket();

const scoped = computed(() => tree.value.projects.filter((one) => one.project.key === bar.project?.key));
const isScoped = computed(() => scoped.value.length > 0);
const shown = computed(() => (isScoped.value ? scoped.value : tree.value.projects));
const chiefs = computed(() => tree.value.assistants.filter((one) => one.project === bar.project?.key));
const room = computed(() => chiefs.value[0]);

const isAtRoom = computed(() => (room.value ? nav.isAt({ kind: "conversation", key: room.value.key }) : !nav.here));
const isAtBoard = computed(() => !cover.isOpen && (nav.here?.kind === "board" || nav.here?.kind === "ticket"));

const openBoard = (): void => {
  if (ticket.project) return ticket.toBoard();
  if (bar.project) nav.go({ kind: "board", project: bar.project.key });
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
  <nav
    class="tree"
    data-region="org-tree"
    role="tree"
    aria-label="Who is where"
    :aria-busy="!isLoaded"
    @click="cover.close()"
  >
    <template v-if="isLoaded">
      <template v-if="bar.project">
        <OrgRow
          v-if="room"
          :agent="room.agent ?? { icon: 0, name: ROLE_NAME.EA }"
          :conversation="room.key"
          :is-front="isAtRoom"
          :latest="room.latest"
          :mark="needs.here.count ? 'idle' : room.mark"
          :name="ROLE_NAME.EA"
          :presence="room.presence"
          data-region="chief-place"
          role="EA"
          @open="chief.open"
        >
          <template v-if="needs.here.count" #after>
            <Badge class="count">{{ needs.here.count }}</Badge>
          </template>
        </OrgRow>
        <OrgPlace v-else data-region="chief-place" :is-front="isAtRoom" :name="ROLE_NAME.EA" @open="chief.open">
          <template #lead>
            <AgentAvatar :animated="false" :size="28" v-bind="faceOf({ name: ROLE_NAME.EA, role: 'EA' })" />
          </template>
          <Badge v-if="needs.here.count" class="count">{{ needs.here.count }}</Badge>
        </OrgPlace>
        <OrgPlace data-region="board-place" :is-front="isAtBoard" name="Board" @open="openBoard">
          <template #lead><Icon name="board" /></template>
        </OrgPlace>
      </template>

      <OrgGroup
        v-for="group in shown"
        :key="group.project.key"
        :group="group"
        :is-bare="isScoped"
        @menu="(event, meta) => menu?.openFor(event, meta)"
      />

      <ProjectTreeDraft v-if="newProject.hasDraft && !creation.made" />
      <Tooltip v-else-if="!tree.projects.length" label="Folders in, an organization out">
        <Button class="new" size="sm" variant="ghost" @click="flow.openNew()">
          <Icon name="plus" :size="14" />New project
        </Button>
      </Tooltip>
    </template>
  </nav>
  <OrgWorkstreamMenu ref="menu" />
</template>

<style scoped>
.tree {
  @apply flex min-h-0 flex-1 scrollbar-thin flex-col overflow-y-auto px-2 pb-2;
  scrollbar-color: transparent transparent;
}

.tree:hover {
  scrollbar-color: var(--line) transparent;
}

.tree > * {
  @apply flex-none;
}

.new {
  @apply mt-1 self-start;
}

/* The narrow sidebar keeps only faces, so the count sits on the corner of Chief of Staff's. */
@container side (max-width: 9rem) {
  .count {
    @apply pointer-events-none absolute top-0.5 right-1 bg-ink text-surface;
  }
}
</style>
