<script lang="ts" setup>
import { Hash } from "@lucide/vue";
import type { SessionAgent } from "~~/shared/types/session";
import type { OrgConversation, OrgTask } from "~/utils/org";
import { tintOf as agentTint } from "~/utils/tint";

const SOFT_CAP = 3;
const PEEK_GAP = 8;

const {
  depth,
  isHot = false,
  isMovable = false,
  one,
} = defineProps<{ depth: number; isHot?: boolean; isMovable?: boolean; one: OrgTask }>();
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
const isOpen = computed(() => folds.isOpen(`team:${one.meta.slug}`, Org.isForYou(one.mark) || holdsInView.value));
const rows = computed(() => (isArchived.value || !isOpen.value ? [] : one.leads));
const seats = computed(() => (isArchived.value ? [] : one.leads.filter((row) => row.role === "AL")));
const ics = computed(() => one.leads.filter((row) => row.role === "IC").length);
const tag = computed(() => (ics.value > SOFT_CAP ? `${ics.value}/${SOFT_CAP}` : undefined));
const rowDepth = computed(() => depth + 1);

const board = computed(() => (isArchived.value ? undefined : boards.all[one.meta.slug]));
const hasBoard = computed(() => !!board.value && (!!board.value.tasks.length || !board.value.lead));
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
    v-else
    class="landing"
    :data-hot="isHot"
    :data-movable="isMovable"
    :depth="depth"
    :draggable="isMovable"
    :faces="seats"
    :aim="{ slugs: [one.meta.slug], keys: one.leads.map((row) => row.key) }"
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
    <template #lead><UiIcon :icon="Hash" size="xs" /></template>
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
  <OrgFloat v-if="board && hasBoard" :at="at" @hold="hold" @leave="leave">
    <OrgPeek :board="board" :name="one.meta.title || deslug(one.meta.slug)" />
  </OrgFloat>
  <template v-for="row in rows" :key="row.key">
    <OrgRow
      :agent="row.agent"
      :conversation="row.key"
      :depth="rowDepth"
      :is-front="front(row)"
      :mark="row.mark"
      :name="row.name"
      :role="row.role"
      :sub="row.work"
      :tip="row.title"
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
  @apply bg-surface-raised outline-2 outline-offset-1 outline-focus-ring outline-dashed;
}

.drop {
  @apply flex-none text-ink normal-case;
}

.restore {
  @apply mr-0.5 flex-none;
}

.hired {
  @apply relative flex flex-none flex-wrap items-center gap-1 pt-0.5 pr-1 pb-1 pl-12;
}

.hired[data-depth="2"] {
  @apply pl-16;
}

.hired[data-depth="3"] {
  @apply pl-20;
}

.hired[data-depth="4"] {
  @apply pl-24;
}

.hire {
  @apply inline-flex items-center gap-1 rounded-full border border-line px-1.75 py-px text-ink-secondary normal-case;
}

.square {
  @apply size-1.75 flex-none rounded-xs bg-tint;
}
</style>
