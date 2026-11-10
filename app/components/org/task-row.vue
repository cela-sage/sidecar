<script lang="ts" setup>
import type { SessionAgent } from "~~/shared/types/session";
import type { OrgConversation, OrgTask } from "~/utils/org";
import { tintOf as agentTint } from "~/utils/tint";

const SOFT_CAP = 3;
const PEEK_GAP = 8;

const {
  depth,
  isBare = false,
  isHot = false,
  isMovable = false,
  one,
} = defineProps<{ depth: number; isBare?: boolean; isHot?: boolean; isMovable?: boolean; one: OrgTask }>();
const emit = defineEmits<{
  open: [row: OrgConversation];
  over: [event: DragEvent];
  drop: [event: DragEvent];
  leave: [];
  menu: [event: MouseEvent];
  lift: [event: DragEvent];
  release: [];
}>();

const sc = useSidecar();
const task = $task();
const desk = $desk();
const folds = useOrgFolds();
const boards = $boards();
const conversationMenu = $conversationMenu();

const isArchived = computed(() => Workstreams.isArchived(one.status));
const front = (row: OrgConversation): boolean => !task.slug && row.key === sc.sessionKey.value;
const holdsInView = computed(() => one.meta.slug === task.slug || one.leads.some(front));
const isOpen = computed(() => isBare || folds.isOpen(`team:${one.meta.slug}`, Org.isForYou(one.mark) || holdsInView.value));
const rows = computed(() => (isArchived.value || !isOpen.value ? [] : one.leads));
const ics = computed(() => one.leads.filter((row) => row.role === "IC").length);
const tag = computed(() => (ics.value > SOFT_CAP ? `${ics.value}/${SOFT_CAP}` : undefined));
const rowDepth = computed(() => (isBare ? depth : depth + 1));

const board = computed(() => (isArchived.value ? undefined : boards.all[one.meta.slug]));
const hasBoard = computed(() => !!board.value?.tasks.length);
const { at, close, enter, hold, leave } = useHoverCard({
  place: (box) => ({ left: box.right + PEEK_GAP, top: box.top }),
});

const lift = (event: DragEvent): void => {
  close();
  emit("lift", event);
};

const hireTip = ({ name, description, state }: SessionAgent): string =>
  [name, description, state === "offline" ? "offline" : undefined].filter(Boolean).join(" · ");
</script>

<template>
  <OrgDraft
    v-if="desk.renaming === one.meta.slug"
    action="Rename"
    :depth="depth"
    :initial="one.meta.title || deslug(one.meta.slug)"
    label="Rename the workstream"
    placeholder="The workstream's new title"
    tip="Rename, keeping its slug · {enter}"
    @cancel="desk.renaming = undefined"
    @name="desk.renameTask(one.meta, $event)"
  />
  <OrgDescribe v-else-if="task.describing === one.meta.slug" :depth="depth" :meta="one.meta" />
  <OrgHead
    v-else-if="!isBare"
    class="landing"
    :data-hot="isHot"
    :data-movable="isMovable"
    :depth="depth"
    :draggable="isMovable"
    :faces="isArchived ? [] : one.leads"
    :has-chevron="!isArchived && !!one.leads.length"
    :is-front="one.meta.slug === task.slug"
    :is-open="isOpen"
    :mark="one.mark"
    :name="one.meta.title || deslug(one.meta.slug)"
    :tag="tag"
    :tag-tip="`${ics} Individual Contributors, the soft cap is ${SOFT_CAP}`"
    :tip="Tasks.tipOf(one.meta)"
    @contextmenu.prevent="emit('menu', $event)"
    @dragend="emit('release')"
    @dragleave="emit('leave')"
    @dragover="emit('over', $event)"
    @dragstart="lift"
    @drop="emit('drop', $event)"
    @fold="folds.toggle(`team:${one.meta.slug}`, isOpen)"
    @mouseenter="hasBoard && enter($event)"
    @mouseleave="hasBoard && leave()"
    @name="task.show({ slug: one.meta.slug })"
  >
    <span v-if="isHot" class="drop mono-meta">as its Individual Contributor</span>
    <UiButton
      v-if="isArchived"
      class="restore"
      data-tip="Brings it back with its channel. Its agents stay offline"
      size="xs"
      variant="outline"
      @click.stop="desk.restore(one.meta)"
      >Restore</UiButton
    >
  </OrgHead>
  <Teleport v-if="board && hasBoard" to="body">
    <Transition name="peek">
      <div
        v-if="at"
        class="peek"
        :style="{ left: `${at.left}px`, top: `${at.top}px` }"
        @mouseenter="hold"
        @mouseleave="leave"
      >
        <OrgPeek :board="board" :name="one.meta.title || deslug(one.meta.slug)" />
      </div>
    </Transition>
  </Teleport>
  <template v-for="row in rows" :key="row.key">
    <OrgRow
      :agent="row.agent"
      :conversation="row.key"
      :depth="rowDepth"
      :doing="row.doing"
      :is-front="front(row)"
      :mark="row.mark"
      :name="row.name"
      :role="row.role === 'AL' ? row.role : undefined"
      :tip="row.title"
      :work="row.work ?? row.name"
      @contextmenu.prevent="
        conversationMenu.openFor($event, {
          key: row.key,
          title: row.title,
          open: () => emit('open', row),
        })
      "
      @open="emit('open', row)"
    />
    <div
      v-if="row.agents?.length"
      class="hired"
      role="group"
      :aria-label="`Specialists ${row.name} hired`"
      :data-depth="rowDepth"
    >
      <OrgGuides :depth="rowDepth" />
      <span
        v-for="agent in row.agents"
        :key="agent.name"
        class="hire mono-meta"
        :data-state="agent.state"
        :data-tip="hireTip(agent)"
      >
        <OrgMark :mark="agent.state" />
        <span class="square" :data-tint="agentTint(agent.color, agent.name)" />{{ agent.name }}
      </span>
    </div>
  </template>
</template>

<style scoped>
.landing[data-movable="true"] {
  @apply cursor-grab;
}

.landing[data-hot="true"] {
  @apply bg-primary-soft outline-2 outline-offset-1 outline-primary outline-dashed;
}

.drop {
  @apply flex-none text-primary-deep normal-case;
}

.restore {
  @apply mr-0.5 flex-none;
}

.hired {
  @apply relative flex flex-none flex-wrap items-center gap-1 pt-0.5 pr-1 pb-1 pl-17;
}

.hired[data-depth="3"] {
  @apply pl-24;
}

.hired[data-depth="4"] {
  @apply pl-31;
}

.hire {
  @apply inline-flex items-center gap-1 rounded-full border border-border px-1.75 py-px text-muted normal-case;
}

.square {
  @apply size-1.75 flex-none rounded-xs bg-tint;
}

.peek {
  @apply fixed z-40;
}

.peek-enter-active,
.peek-leave-active {
  @apply transition-opacity duration-(--duration-fast) ease-out;
}

.peek-enter-from,
.peek-leave-to {
  @apply opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .peek-enter-active,
  .peek-leave-active {
    @apply transition-none;
  }
}
</style>
