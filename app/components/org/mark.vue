<script lang="ts">
import { type Agent, StateMark } from "@cela/design";
import type { Mark } from "~/utils/org";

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
  <span v-else class="mark" role="img" :aria-label="label ?? MARK_LABEL[mark]" :data-mark="mark">
    <svg v-if="mark === 'queued'" class="hollow" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="2.75" />
    </svg>
    <svg v-else-if="mark === 'offline'" class="offline" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="3" />
    </svg>
    <svg v-else-if="mark === 'archived'" class="archive" viewBox="0 0 24 24" aria-hidden="true">
      <rect width="20" height="5" x="2" y="3" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </svg>
    <svg v-else class="check" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.4 6.3 4.9 8.7 9.6 3.6" />
    </svg>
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
  @apply stroke-ink-tertiary;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.check {
  @apply stroke-ink-tertiary;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
