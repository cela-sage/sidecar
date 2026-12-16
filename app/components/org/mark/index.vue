<script lang="ts">
import { type Agent, Icon, StateMark } from "@cela/design";
import type { Mark } from "~/utils/org/seat";

export const MARK_LABEL: Record<Mark, string> = {
  raised: "Raised to you",
  working: "Working",
  thinking: "Thinking",
  needs: "Needs you",
  waits: "Waits on your input",
  failed: "Lost its connection",
  third: "Waits on someone else",
  queued: "Not started",
  unseen: "Finished, not opened yet",
  idle: "Idle",
  offline: "Offline",
  archived: "Archived",
};

// An agent's state draws Ink's own mark. Not started, offline, archived and a finished receipt are not states.
const STATE: Partial<Record<Mark, Agent.Mark>> = {
  raised: "needs",
  needs: "needs",
  waits: "needs",
  failed: "error",
  working: "working",
  thinking: "thinking",
  unseen: "unread",
  third: "blocked",
};
</script>

<script lang="ts" setup>
const { color, label, mark } = defineProps<{ color?: Agent.Color; label?: string; mark: Mark }>();
</script>

<template>
  <StateMark
    v-if="STATE[mark]"
    :color="color"
    :data-mark="mark"
    :label="label ?? MARK_LABEL[mark]"
    :state="STATE[mark]"
  />
  <StateMark v-else-if="mark === 'idle'" :data-mark="mark" :label="label ?? MARK_LABEL[mark]" seen state="done" />
  <span v-else class="mark" role="img" :aria-label="label ?? MARK_LABEL[mark]" :data-mark="mark">
    <svg v-if="mark === 'queued'" class="hollow" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="2.75" />
    </svg>
    <svg v-else-if="mark === 'offline'" class="offline" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="3" />
    </svg>
    <Icon v-else-if="mark === 'archived'" class="archive" name="archive" :size="12" />
  </span>
</template>

<style scoped>
.mark {
  @apply inline-flex size-3 flex-none items-center justify-center;
}

svg {
  @apply size-3 fill-none;
}

.hollow {
  @apply stroke-ink-secondary;
  stroke-width: 1.5;
}

.offline {
  @apply stroke-ink-tertiary;
  stroke-width: 2;
}

.archive {
  @apply text-ink-tertiary;
}
</style>
