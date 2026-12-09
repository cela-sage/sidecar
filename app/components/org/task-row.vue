<script lang="ts" setup>
import { Button, Icon, Tooltip } from "@cela/design";
import type { SessionAgent } from "~~/shared/types/session";
import type { Mark, OrgConversation, OrgTask } from "~/utils/org";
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
const boards = $boards();
const conversationMenu = $conversationMenu();

const ASKS: Partial<Record<Mark, string>> = {
  raised: "is waiting on you",
  needs: "is waiting on you",
  waits: "is waiting on you",
  failed: "lost its connection",
};

const isArchived = computed(() => Workstreams.isArchived(one.status));
const front = (row: OrgConversation): boolean => !task.slug && row.key === sc.sessionKey.value;

const isIn = computed(() => one.meta.slug === task.slug || one.leads.some(front));
const rows = computed(() => (isArchived.value || !isIn.value ? [] : one.leads));
const asks = computed(() => (isArchived.value || isIn.value ? [] : one.leads.filter((row) => Org.isActNow(row.mark))));
const faces = computed(() => (isIn.value ? [] : one.leads.filter((row) => row.role === "AL")));

// The channel's mark is its worst row's, so it takes that agent's colour, as Ink draws Unread in the last writer's.
const color = computed(() => {
  const row = one.leads.find((lead) => lead.mark === one.mark && lead.agent);
  return row?.agent ? faceColorOf({ name: row.agent.name, role: row.role }) : undefined;
});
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

const nameOf = (row: OrgConversation): string => row.agent?.name ?? row.name;

const menuFor = (event: MouseEvent, row: OrgConversation): void =>
  conversationMenu.openFor(event, { key: row.key, title: row.title, open: () => emit("open", row) });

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
    :aim="{ slugs: [one.meta.slug], keys: one.leads.map((row) => row.key) }"
    :color="color"
    :faces="faces"
    :has-chevron="false"
    :is-front="one.meta.slug === task.slug"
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
    @mouseenter="hasBoard && enter($event)"
    @mouseleave="hasBoard && leave()"
    @name="task.show({ slug: one.meta.slug })"
  >
    <template #lead><Icon name="hash" :size="12" /></template>
    <span v-if="isHot" class="drop mono-meta">as its Individual Contributor</span>
    <Tooltip v-if="isArchived" label="Brings it back with its channel. Its agents stay offline">
      <Button class="restore" size="sm" @click.stop="desk.restore(one.meta)">Restore</Button>
    </Tooltip>
  </OrgHead>
  <OrgFloat v-if="board && hasBoard" :at="at" @hold="hold" @leave="leave">
    <OrgPeek :board="board" :name="one.meta.title || deslug(one.meta.slug)" />
  </OrgFloat>
  <button
    v-for="row in asks"
    :key="row.key"
    class="ask plain-button focusable"
    type="button"
    :data-depth="rowDepth"
    @click="emit('open', row)"
    @contextmenu.prevent="menuFor($event, row)"
  >
    <span class="ask-line">{{ nameOf(row) }} {{ ASKS[row.mark] }}</span>
    <Icon name="chevronRight" :size="12" />
  </button>
  <template v-for="row in rows" :key="row.key">
    <OrgRow
      :agent="row.agent"
      :conversation="row.key"
      :depth="rowDepth"
      :is-front="front(row)"
      :mark="row.mark"
      :name="row.name"
      :presence="row.presence"
      :role="row.role"
      :tip="row.title"
      @contextmenu.prevent="menuFor($event, row)"
      @open="emit('open', row)"
    />
    <div
      v-if="row.agents?.length"
      class="hired"
      role="group"
      :aria-label="`Specialists ${row.name} hired`"
      :data-depth="rowDepth"
    >
      <Tooltip v-for="agent in row.agents" :key="agent.name" :label="hireTip(agent)">
        <span class="hire mono-meta" :data-state="agent.state">
          <OrgMark :mark="agent.state" />
          <span class="square" :data-tint="agentTint(agent.color, agent.name)" />{{ agent.name }}
        </span>
      </Tooltip>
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

.ask {
  @apply box-border flex h-7.5 flex-none items-center gap-2 rounded-md border-0 bg-transparent px-2 pl-6 text-left ink-text-small text-ink transition-colors duration-quick ease-out;
}

.ask[data-depth="2"] {
  @apply pl-10;
}

.ask[data-depth="3"] {
  @apply pl-14;
}

.ask[data-depth="4"] {
  @apply pl-18;
}

@media (hover: hover) and (pointer: fine) {
  .ask:hover {
    @apply bg-surface-raised;
  }
}

.ask-line {
  @apply min-w-0 flex-1 truncate;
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
