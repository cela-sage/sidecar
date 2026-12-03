<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { AgentFace } from "~~/shared/types/session";
import type { Role } from "~~/shared/types/task";
import type { Mark } from "~/utils/org";

const {
  agent,
  conversation,
  depth = 0,
  id,
  isFront = false,
  isSelected = false,
  isTask = false,
  mark,
  name,
  role,
  sub,
  tip,
} = defineProps<{
  agent?: AgentFace;
  conversation?: string;
  depth?: number;
  id?: string;
  isFront?: boolean;
  isSelected?: boolean;
  isTask?: boolean;
  mark: Mark;
  name: string;
  role?: Role;
  sub?: string;
  tip?: string;
}>();
const emit = defineEmits<{ open: [] }>();

const conversationMenu = $conversationMenu();
const tree = useOrgTree();
const isLit = computed(() => !!conversation && conversationMenu.lit === conversation);
const card = computed(() => (conversation && agent ? Org.cardOf(tree.value, conversation) : undefined));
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
    :data-lit="isLit"
    :data-selected="isSelected"
    :data-task="isTask"
  >
    <span v-if="isFront" class="bar" aria-hidden="true" />
    <Tooltip
      class="fill"
      :label="(card ? undefined : (tip ?? name)) ?? ''"
      :open="(card ? undefined : (tip ?? name)) ? undefined : false"
    >
      <button class="open plain-button focusable" type="button" @click="emit('open')">
        <OrgCardPeek class="who" :card="card" :icon="agent?.icon" is-home side="right" @open="emit('open')">
          <span class="lead" aria-hidden="true">
            <OrgAgentIcon
              v-if="agent"
              :icon="agent.icon"
              :name="agent.name"
              :presence="Org.presenceOf(mark)"
              :size="16"
            />
            <Icon v-else name="message" :size="12" />
          </span>
          <span class="name">{{ agent?.name ?? name }}</span>
          <OrgRoleTag :role="role" />
          <span v-if="sub" class="sub">{{ sub }}</span>
        </OrgCardPeek>
        <slot />
        <span v-if="id" class="id">{{ id }}</span>
      </button>
    </Tooltip>
    <slot name="after" />
    <span class="end">
      <OrgMarkPress :aim="conversation ? { keys: [conversation] } : {}" :mark="mark" />
    </span>
  </div>
</template>

<style scoped>
.fill {
  @apply flex h-full min-w-0 flex-1;
}

.row {
  @apply relative box-border flex h-7 flex-none items-center gap-2 rounded-md border border-transparent px-2 transition-colors duration-instant ease-out;
}

.row[data-depth="1"] {
  @apply pl-6;
}

.row[data-depth="2"] {
  @apply pl-10;
}

.row[data-depth="3"] {
  @apply pl-14;
}

.row[data-depth="4"] {
  @apply pl-18;
}

.row[data-front="true"] {
  @apply bg-surface-raised;
}

.row[data-selected="true"] {
  @apply border-line-strong bg-surface-raised;
}

.row[data-lit="true"] {
  @apply border-line-strong bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .row:not([data-selected="true"], [data-front="true"], [data-lit="true"]):hover {
    @apply bg-surface-raised;
  }
}

.bar {
  @apply absolute top-2 bottom-2 left-0 w-0.5 rounded-xs bg-invert;
}

.open {
  @apply flex h-full min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-0 text-left text-ink;
}

.who {
  @apply min-w-0 flex-1 gap-2;
}

.lead {
  @apply grid size-4 flex-none place-items-center text-ink-secondary;
}

.name {
  @apply max-w-full flex-none truncate ink-text-body;
}

.sub {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.row[data-task="true"] .name {
  @apply font-medium;
}

.row[data-front="true"] .name {
  @apply font-medium;
}

.row[data-mark="archived"] .name {
  @apply text-ink-secondary;
}

.row[data-mark="raised"] .name {
  @apply text-danger;
}

.end {
  @apply inline-flex size-3 flex-none items-center justify-center;
}

.row[data-mark="idle"] .end,
.row[data-icon="true"][data-mark="offline"] .end {
  @apply invisible;
}

.id {
  @apply flex-none ink-text-meta text-ink-tertiary;
}
</style>
