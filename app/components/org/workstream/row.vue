<script lang="ts" setup>
import { Button, Icon, Tooltip } from "@cela/design";
import type { SessionAgent } from "~~/shared/types/conversation/status";
import type { OrgConversation, OrgTask } from "~/utils/org/seat";
import { tintOf as agentTint } from "~/utils/org/tint";

const SOFT_CAP = 3;
const PEEK_GAP = 8;
const SLEEPERS_SHOWN = 3;

const {
  depth,
  failure,
  isHot = false,
  isMovable = false,
  one,
} = defineProps<{ depth: number; failure?: string; isHot?: boolean; isMovable?: boolean; one: OrgTask }>();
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
const nav = $nav();
const desk = $desk();
const folds = useOrgFolds();
// A rename or a Restore pressed on this row fails under it, and a drop on it fails from the stream that took the drop.
const own = ref<string>();
const line = computed(() => own.value ?? failure);

const pressed = async (run: () => Promise<string | undefined>): Promise<void> => {
  own.value = undefined;
  own.value = await run();
};
const boards = $boards();
const conversationMenu = $conversationMenu();

const isArchived = computed(() => Workstreams.isArchived(one.status));
const front = (row: OrgConversation): boolean => !task.slug && row.key === sc.sessionKey.value;
const isAt = (row: OrgConversation): boolean => nav.isAt({ kind: "conversation", key: row.key });

// Unread news never keeps a sleeper out, since nearly every one goes offline on a last turn nobody opens.
const asleepKey = computed(() => `asleep:${one.meta.slug}`);
const isAsleepOpen = computed(() => folds.isOpen(asleepKey.value));
const isTucked = (row: OrgConversation): boolean =>
  row.role === "IC" && Org.presenceOf(row) === "offline" && !Org.isActNow(row.mark) && !front(row);
const sleepers = computed(() => (isArchived.value ? [] : one.leads.filter(isTucked)));
const rows = computed(() => (isArchived.value ? [] : one.leads.filter((row) => isAsleepOpen.value || !isTucked(row))));
const sleepTip = computed(() => {
  const names = sleepers.value.map((row) => row.agent?.name ?? row.name);
  const listed = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
  return isAsleepOpen.value ? `Hides ${names.length} offline` : `${listed}, offline. Shows them here`;
});
// The channel's own mark takes its writer's colour and name, as Ink draws Unread in the last writer's.
const writer = computed(() => (one.ownBy ? sc.sessions.value.find((session) => session.key === one.ownBy) : undefined));
const color = computed(() => {
  const agent = writer.value?.agent;
  return agent ? faceColorOf({ name: agent.name, role: writer.value?.seat?.role }) : undefined;
});
const markLabel = computed(() => {
  const name = writer.value?.agent?.name;
  return one.own === "unseen" ? `Unread posts${name ? `, ${name} wrote last` : ""}` : undefined;
});
const ics = computed(() => one.leads.filter((row) => row.role === "IC").length);
const tag = computed(() => (ics.value > SOFT_CAP ? `${ics.value}/${SOFT_CAP}` : undefined));
const rowDepth = computed(() => depth + 1);

const board = computed(() => (isArchived.value ? undefined : boards.all[one.meta.slug]));
const hasBoard = computed(() => !!board.value && (!!board.value.tasks.length || !board.value.lead));
const isPeek = ref(false);

const lift = (event: DragEvent): void => {
  isPeek.value = false;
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
    @name="pressed(() => desk.renameTask(one.meta, $event))"
  />
  <OrgDescribe v-else-if="task.describing === one.meta.slug" :depth="depth" :meta="one.meta" />
  <Popover
    v-else
    align="start"
    block
    hover
    :label="`${one.meta.title || deslug(one.meta.slug)}, who is on what`"
    :offset="PEEK_GAP"
    :open="isPeek"
    placement="right"
    width="w-85"
    @update:open="isPeek = $event && hasBoard"
  >
    <template #trigger>
      <OrgHead
        class="landing"
        :data-hot="isHot"
        :data-movable="isMovable"
        :depth="depth"
        :draggable="isMovable"
        :aim="{ slugs: [one.meta.slug], keys: one.leads.map((row) => row.key) }"
        :color="color"
        :has-chevron="false"
        :is-front="nav.isAt({ kind: 'channel', slug: one.meta.slug })"
        :mark="one.own"
        :mark-label="markLabel"
        :name="one.meta.title || deslug(one.meta.slug)"
        :tag="tag"
        :tag-tip="`${ics} Individual Contributors, the soft cap is ${SOFT_CAP}`"
        @contextmenu.prevent="emit('menu', $event)"
        @dragend="emit('release')"
        @dragleave="emit('leave')"
        @dragover="emit('over', $event)"
        @dragstart="lift"
        @drop="emit('drop', $event)"
        @name="nav.go({ kind: 'channel', slug: one.meta.slug })"
      >
        <template #lead><Icon name="hash" /></template>
        <span v-if="isHot" class="drop mono-meta">as its Individual Contributor</span>
        <Tooltip v-if="sleepers.length" :label="sleepTip">
          <button
            class="sleepers plain-button focusable"
            type="button"
            :aria-expanded="isAsleepOpen"
            :aria-label="sleepTip"
            :data-open="isAsleepOpen"
            @click.stop="folds.toggle(asleepKey, isAsleepOpen)"
          >
            <OrgAgentIcon
              v-for="row in sleepers.slice(0, SLEEPERS_SHOWN)"
              :key="row.key"
              :icon="row.agent?.icon ?? 0"
              :name="row.agent?.name ?? row.name"
              presence="offline"
              :role="row.role"
              :size="16"
            />
            <span v-if="sleepers.length > SLEEPERS_SHOWN" class="more mono-meta">
              +{{ sleepers.length - SLEEPERS_SHOWN }}
            </span>
          </button>
        </Tooltip>
        <Tooltip v-if="isArchived" label="Brings it back with its channel. Its agents stay offline">
          <Button class="restore" size="sm" @click.stop="pressed(() => desk.restore(one.meta))">Restore</Button>
        </Tooltip>
      </OrgHead>
    </template>
    <OrgPeek v-if="board" :board="board" :name="one.meta.title || deslug(one.meta.slug)" />
  </Popover>
  <OrgFailure v-if="line" :depth="depth" :text="line" />
  <template v-for="row in rows" :key="row.key">
    <OrgRow
      :agent="row.agent"
      :conversation="row.key"
      :depth="rowDepth"
      :is-front="isAt(row)"
      :latest="row.latest"
      :mark="row.mark"
      :name="row.name"
      :presence="row.presence"
      :role="row.role"
      :tip="row.title"
      @contextmenu.prevent="
        conversationMenu.openFor($event, {
          key: row.key,
          title: row.title,
          open: () => emit('open', row),
          isInTree: true,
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

/* Up to three sleeping faces in a pill on the channel row: a quiet step up from the row, a step more while open. */
.sleepers {
  @apply inline-flex h-6 flex-none items-center gap-0.5 rounded-full border-0 bg-surface-raised px-1.5 transition-colors duration-quick ease-out;
}

.sleepers[data-open="true"],
.landing:hover .sleepers {
  @apply bg-line;
}

.more {
  @apply pl-0.5 text-ink-tertiary;
}

.hired {
  @apply relative flex flex-none flex-wrap items-center gap-1 pt-0.5 pr-1 pb-1 pl-12.5;
}

.hired[data-depth="2"] {
  @apply pl-17.5;
}

.hired[data-depth="3"] {
  @apply pl-21.5;
}

.hire {
  @apply inline-flex items-center gap-1 rounded-full border border-line px-1.75 py-px text-ink-secondary normal-case;
}

.square {
  @apply size-1.75 flex-none rounded-xs bg-tint;
}
</style>
