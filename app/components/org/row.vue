<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { AgentFace, LatestMessage, Presence } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { Mark } from "~/utils/org/seat";

const {
  agent,
  conversation,
  depth = 0,
  id,
  isFront = false,
  isSelected = false,
  isTask = false,
  latest,
  mark,
  name,
  presence,
  role,
  tip,
} = defineProps<{
  agent?: AgentFace;
  conversation?: string;
  depth?: number;
  id?: string;
  isFront?: boolean;
  isSelected?: boolean;
  isTask?: boolean;
  latest?: LatestMessage;
  mark: Mark;
  name: string;
  presence?: Presence;
  role?: Role;
  tip?: string;
}>();
const emit = defineEmits<{ open: [] }>();

const conversationMenu = $conversationMenu();
const tree = useOrgTree();
const isLit = computed(() => !!conversation && conversationMenu.lit === conversation);
const card = computed(() => (conversation && agent ? Org.cardOf(tree.value, conversation) : undefined));
const away = computed(() => Org.presenceOf({ mark, presence }));
// A live mark takes the colour of the face beside it.
const color = computed(() => (agent ? faceColorOf({ name: agent.name, role }) : undefined));
const settings = $settings();
const said = computed(() => (settings.hasLatest ? latest : undefined));
const at = computed(() => {
  if (!said.value) return "";
  return When.isToday(said.value.at) ? When.clock(said.value.at) : When.day(said.value.at);
});
</script>

<template>
  <div
    class="row"
    role="treeitem"
    :aria-selected="isSelected"
    :data-conversation="conversation"
    :data-depth="depth"
    :data-front="isFront"
    :data-icon="!!agent"
    :data-mark="mark"
    :data-role="role"
    :data-act-now="Org.isActNow(mark)"
    :data-presence="away"
    :data-lit="isLit"
    :data-said="!!said"
    :data-selected="isSelected"
    :data-task="isTask"
  >
    <Tooltip
      class="fill"
      :label="(card ? undefined : (tip ?? name)) ?? ''"
      :open="(card ? undefined : (tip ?? name)) ? undefined : false"
    >
      <button class="open plain-button focusable" type="button" @click="emit('open')">
        <OrgPeekCard :card="card" :icon="agent?.icon" is-home is-row side="right" @open="emit('open')">
          <span class="who">
            <span class="lead" aria-hidden="true">
              <OrgAgentIcon
                v-if="agent"
                :icon="agent.icon"
                :name="agent.name"
                :presence="away"
                :role="role"
                :state="Org.faceStateOf(mark)"
                :size="28"
              />
              <Icon v-else name="message" />
            </span>
            <span class="words">
              <span class="line">
                <OrgAgentRoleTag v-if="agent && role !== 'EA'" class="tag" :role="role" />
                <span class="name">{{ role === "EA" ? ROLE_NAME.EA : (agent?.name ?? name) }}</span>
                <time v-if="said" class="at">{{ at }}</time>
              </span>
              <span v-if="said" class="latest">{{ said.by === "you" ? `You: ${said.text}` : said.text }}</span>
            </span>
          </span>
        </OrgPeekCard>
        <slot />
        <span v-if="id" class="id">{{ id }}</span>
      </button>
    </Tooltip>
    <slot name="after" />
    <span class="end">
      <OrgMarkPress :aim="conversation ? { keys: [conversation] } : {}" :color="color" :mark="mark" />
    </span>
  </div>
</template>

<style scoped>
.fill {
  @apply flex h-full min-w-0 flex-1;
}

.row {
  @apply relative box-border flex min-h-9 flex-none items-center gap-2.5 rounded-md px-2 text-ink transition-colors duration-quick ease-out;
}

.row[data-said="true"] {
  @apply min-h-13.5;
}

.row[data-role="EA"] {
  @apply min-h-11;
}

.row[data-role="EA"][data-said="true"] {
  @apply min-h-13.5;
}

.row[data-depth="1"] {
  @apply pl-3;
}

.row[data-depth="2"] {
  @apply pl-8;
}

.row[data-depth="3"] {
  @apply pl-12;
}

.row[data-front="true"] {
  @apply bg-surface-raised text-ink;
}

.row[data-selected="true"],
.row[data-lit="true"] {
  @apply bg-surface-raised text-ink;
}

@media (hover: hover) and (pointer: fine) {
  .row:not([data-selected="true"], [data-front="true"], [data-lit="true"]):hover {
    @apply bg-surface-raised text-ink;
  }
}

.open {
  @apply flex h-full min-w-0 flex-1 items-center gap-2.5 border-0 bg-transparent p-0 text-left text-inherit;
}

.who {
  @apply flex min-w-0 flex-1 items-center gap-2.5;
}

.lead {
  @apply grid size-7 flex-none place-items-center text-ink-tertiary;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.line {
  @apply flex min-w-0 items-baseline gap-1.5;
}

.tag {
  @apply flex-none;
}

.name {
  @apply min-w-0 flex-1 truncate ink-text-body;
}

.at {
  @apply flex-none ink-text-small text-ink-tertiary tabular-nums;
}

.latest {
  @apply truncate ink-text-small text-ink-tertiary;
}

.row[data-role="EA"] .name {
  @apply ink-text-body-strong;
}

.row[data-task="true"] .name {
  @apply font-medium;
}

.row[data-mark="archived"] .name {
  @apply text-ink-secondary;
}

.row[data-act-now="true"] .name,
.row[data-mark="unseen"] .name {
  @apply font-medium text-ink;
}

.row[data-icon="true"][data-presence="offline"]:not([data-act-now="true"], [data-mark="unseen"]) .name {
  @apply text-ink-tertiary;
}

.end {
  @apply inline-flex size-3 flex-none items-center justify-center;
}

.end:empty,
.row[data-mark="idle"] .end,
.row[data-icon="true"][data-mark="offline"] .end {
  @apply hidden;
}

.id {
  @apply flex-none ink-text-meta text-ink-tertiary;
}

@container side (max-width: 9rem) {
  .row[data-depth] {
    @apply pl-4;
  }

  .words {
    @apply opacity-0;
  }

  .end {
    @apply absolute top-1.5 right-2;
  }
}
</style>
