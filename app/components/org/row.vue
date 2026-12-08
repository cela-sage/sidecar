<script lang="ts" setup>
import { Agent, Icon, Tooltip } from "@cela/design";
import type { AgentFace, Presence } from "~~/shared/types/session";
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
const color = computed(() => (agent ? Agent.colorOf(faceOf({ name: agent.name, role })) : undefined));
// The face acts out what the mark says only where it needs you or failed; anything else stays a calm face.
const state = computed((): Agent.State => {
  if (Org.isForYou(mark)) return "needs";
  return mark === "failed" ? "error" : "idle";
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
    :data-act-now="Org.isActNow(mark)"
    :data-presence="away"
    :data-lit="isLit"
    :data-selected="isSelected"
    :data-task="isTask"
  >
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
              :presence="away"
              :role="role"
              :state="state"
              :size="16"
            />
            <Icon v-else name="message" :size="12" />
          </span>
          <span v-if="agent" class="tag"><OrgRoleTag :role="role" /></span>
          <span class="name">{{ agent?.name ?? name }}</span>
        </OrgCardPeek>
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
  @apply relative box-border flex h-7.5 flex-none items-center gap-2 rounded-md px-2 text-ink-secondary transition-colors duration-quick ease-out;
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
  @apply flex h-full min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-0 text-left text-inherit;
}

.who {
  @apply min-w-0 flex-1 gap-2;
}

.lead {
  @apply grid size-4.5 flex-none place-items-center text-ink-tertiary;
}

/* The tag sits in a fixed column before the name, so rank reads from the indent and every name starts in line. */
.tag {
  @apply flex w-6 flex-none;
}

.name {
  @apply max-w-full flex-none truncate ink-text-small;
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

/* Act now raises the row and its name: what needs you, and an agent that lost its connection. */
.row[data-act-now="true"] {
  @apply bg-surface-raised text-ink;
}

.row[data-act-now="true"] .name,
.row[data-mark="unseen"] .name {
  @apply font-medium text-ink;
}

.row[data-mark="working"] .name,
.row[data-mark="thinking"] .name {
  @apply text-ink;
}

.row[data-icon="true"][data-presence="offline"]:not([data-act-now="true"], [data-mark="unseen"]) .name {
  @apply text-ink-tertiary;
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
