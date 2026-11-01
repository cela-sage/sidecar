<script lang="ts" setup>
import { ChevronDown, ChevronRight } from "@lucide/vue";
import type { OrgMoving } from "~/stores/org-order";
import type { Mark, OrgConversation, OrgProject, OrgTask } from "~/utils/org";
import type { TaskMeta } from "~/utils/tasks";

const { group } = defineProps<{ group: OrgProject }>();
const emit = defineEmits<{ menu: [event: MouseEvent, meta: TaskMeta] }>();

const FOR_YOU: Mark[] = ["raised", "needs", "waits"];

const sc = useSidecar();
const task = $task();
const desk = $desk();
const nav = $nav();
const conversationMenu = $conversationMenu();
const folds = useOrgFolds();
const tree = useOrgTree();
const order = $orgOrder();
const hot = ref(false);
const hotTask = ref<string>();

const projects = computed(() => tree.value.projects.map((one) => one.project.key));
const streams = computed(() => group.tasks.map((one) => one.meta.slug));
const asProject = computed((): OrgMoving => ({ kind: "project", key: group.project.key }));
const asStream = (one: OrgTask): OrgMoving => ({ kind: "stream", key: one.meta.slug, project: group.project.key });
const isMoving = (key: string): boolean => order.moving?.key === key;

const front = (row: OrgConversation): boolean => !task.slug && row.key === sc.sessionKey.value;

const holdsInView = computed(
  () =>
    group.leads.some(front) ||
    group.conversations.some(front) ||
    [...group.tasks, ...group.archived].some((one) => one.meta.slug === task.slug || one.leads.some(front)),
);

const isOpen = computed(() =>
  folds.isOpen(group.project.key, (!!group.mark && FOR_YOU.includes(group.mark)) || holdsInView.value),
);

const openConversation = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });

const menuFor = (event: MouseEvent, row: OrgConversation): void =>
  conversationMenu.openFor(event, { key: row.key, title: row.title, open: () => openConversation(row) });

const dragged = computed(() => tree.value.inbox.find((one) => one.slug === desk.dragging));

const carried = computed(() =>
  [...tree.value.unplaced, ...tree.value.projects.flatMap((one) => one.conversations)].find(
    (one) => one.key === desk.carrying,
  ),
);

const isHome = (row: OrgConversation): boolean => group.conversations.some((one) => one.key === row.key);

const over = (event: DragEvent): void => {
  if (order.moving) return order.aimAt(event, { target: asProject.value, shown: projects.value });
  const row = carried.value;
  if (row && !isOpen.value) folds.toggle(group.project.key, false);
  if (row ? isHome(row) : !dragged.value || !group.project.folder) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  hot.value = true;
};

const leave = (event: DragEvent): void => {
  hot.value = false;
  order.leave(event);
};

const drop = (event: DragEvent): void => {
  hot.value = false;
  if (order.moving) return order.land(event);
  const row = carried.value;
  if (row) {
    desk.letGo();
    if (isHome(row)) return;
    event.preventDefault();
    return void desk.bring(row, group.project);
  }
  const meta = dragged.value;
  if (!meta) return;
  event.preventDefault();
  desk.dragging = undefined;
  void desk.place(meta, group.project);
};

const overTask = (event: DragEvent, one: OrgTask): void => {
  if (!carried.value || Workstreams.isArchived(one.meta.task.state)) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  hot.value = false;
  hotTask.value = one.meta.slug;
};

const dropOnTask = (event: DragEvent, one: OrgTask): void => {
  const row = carried.value;
  hotTask.value = undefined;
  if (!row || Workstreams.isArchived(one.meta.task.state)) return;
  event.preventDefault();
  event.stopPropagation();
  desk.letGo();
  void desk.lead(row, one.meta);
};
</script>

<template>
  <div
    class="group"
    :data-drop="order.sideOf(group.project.key)"
    :data-ghost="isMoving(group.project.key)"
    :data-hot="hot"
    @dragleave="leave"
    @dragover="over"
    @drop="drop"
  >
    <button
      class="project plain-button focusable"
      draggable="true"
      type="button"
      :aria-expanded="isOpen"
      @click="folds.toggle(group.project.key, isOpen)"
      @dragend="order.letGo"
      @dragstart="order.lift($event, asProject)"
    >
      <UiIcon class="chevron" :icon="isOpen ? ChevronDown : ChevronRight" size="xs" />
      <OrgAvatar :project="group.project" :tint="group.tint" />
      <span class="project-name">{{ group.project.name }}</span>
      <span v-if="hot" class="drop mono-meta">{{
        carried ? `as [${group.project.token}]` : "to its Domain Lead"
      }}</span>
      <OrgMark v-if="group.mark" :mark="group.mark" />
    </button>

    <template v-if="isOpen">
      <OrgRow
        v-for="row in group.leads"
        :key="row.key"
        :agent="row.agent"
        :conversation="row.key"
        :depth="1"
        :doing="row.doing"
        :is-front="front(row)"
        :mark="row.mark"
        :name="row.name"
        :role="row.role"
        :tip="row.title"
        @contextmenu.prevent="menuFor($event, row)"
        @open="openConversation(row)"
      />

      <div
        v-for="one in group.tasks"
        :key="one.meta.slug"
        class="stream"
        role="none"
        :data-drop="order.sideOf(one.meta.slug)"
        :data-ghost="isMoving(one.meta.slug)"
        @dragleave="order.leave"
        @dragover="order.aimAt($event, { target: asStream(one), shown: streams })"
        @drop="order.land"
      >
        <OrgTaskRow
          :depth="1"
          :is-hot="!!carried && hotTask === one.meta.slug"
          is-movable
          :one="one"
          @drop="dropOnTask($event, one)"
          @leave="hotTask = undefined"
          @lift="order.lift($event, asStream(one))"
          @menu="(event) => emit('menu', event, one.meta)"
          @open="openConversation"
          @over="overTask($event, one)"
          @release="order.letGo"
        />
      </div>

      <OrgRow
        v-for="row in group.conversations"
        :key="row.key"
        class="carry"
        :agent="row.agent"
        :conversation="row.key"
        :data-ghost="desk.carrying === row.key"
        :depth="1"
        :doing="row.doing"
        draggable="true"
        :is-front="front(row)"
        :mark="row.mark"
        :name="row.name"
        :tip="row.title"
        @contextmenu.prevent="menuFor($event, row)"
        @dragend="desk.letGo"
        @dragstart="desk.carry($event, row)"
        @open="openConversation(row)"
      />

      <template v-if="group.archived.length">
        <OrgFold :depth="1" :fold="`archived:${group.project.key}`" :label="`${group.archived.length} archived`" />
        <template v-if="folds.isOpen(`archived:${group.project.key}`)">
          <OrgTaskRow
            v-for="one in group.archived"
            :key="one.meta.slug"
            :depth="2"
            :one="one"
            @menu="(event) => emit('menu', event, one.meta)"
            @open="openConversation"
          />
        </template>
      </template>
    </template>
  </div>
</template>

<style scoped>
.group {
  @apply relative mt-1.5 flex flex-col gap-px rounded-lg outline-2 outline-offset-1 outline-transparent transition-colors duration-(--duration-fast) ease-out;
}

.group[data-hot="true"] {
  @apply bg-primary-soft outline-primary outline-dashed;
}

.group[data-ghost="true"],
.stream[data-ghost="true"] {
  @apply opacity-50;
}

.stream {
  @apply relative flex flex-col gap-px;
}

.group[data-drop="before"]::before,
.group[data-drop="after"]::after,
.stream[data-drop="before"]::before,
.stream[data-drop="after"]::after {
  content: "";
  @apply pointer-events-none absolute right-1 left-1 h-0.5 rounded-full bg-primary;
}

.group[data-drop="before"]::before {
  @apply -top-1;
}

.group[data-drop="after"]::after {
  @apply -bottom-1;
}

.stream[data-drop="before"]::before,
.stream[data-drop="after"]::after {
  @apply left-5;
}

.stream[data-drop="before"]::before {
  @apply -top-px;
}

.stream[data-drop="after"]::after {
  @apply -bottom-px;
}

.project {
  @apply flex h-7.5 w-full cursor-grab items-center gap-2 rounded-lg border-0 bg-transparent pr-2 pl-1 text-left text-fg;
}

@media (hover: hover) and (pointer: fine) {
  .project:hover {
    @apply bg-sunken;
  }
}

.chevron {
  @apply flex-none text-muted;
}

.project-name {
  @apply min-w-0 flex-1 typo-body font-bold;
}

.drop {
  @apply flex-none text-primary-deep normal-case;
}

.carry {
  @apply cursor-grab;
}

.carry[data-ghost="true"] {
  @apply border-dashed border-border-strong opacity-50;
}
</style>
