<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import type { WorkedTurn } from "~~/shared/types/conversation/turn/state";

const {
  conversation,
  isCounting = false,
  results,
  said = "",
  work = [],
  worked,
} = defineProps<{
  conversation: string;
  isCounting?: boolean;
  results: Map<string, ConversationTurn>;
  said?: string;
  work?: ConversationTurn[];
  worked?: WorkedTurn;
}>();

const isOpen = defineModel<boolean>("open", { default: false });

const line = computed(() => TurnFigures.workedFor({ isCounting, results, work, worked }));
const cost = computed(() => (worked ? TurnFigures.workedWhole(worked) : ""));
</script>

<template>
  <div class="worked" data-region="turn-worked">
    <Tooltip :label="cost" :open="cost ? undefined : false">
      <button
        class="line plain-button focusable"
        :aria-expanded="work.length ? isOpen : undefined"
        :disabled="!work.length"
        type="button"
        @click="isOpen = !isOpen"
      >
        <span class="time">{{ line }}</span>
        <span v-if="said" class="said">{{ said }}</span>
        <Icon v-if="work.length" class="chevron" name="chevronDown" :size="14" />
      </button>
    </Tooltip>
    <Transition name="ink-fold">
      <div v-if="isOpen && work.length" class="ink-fold opened">
        <div class="ink-fold__body">
          <ConversationBlockWork
            class="work"
            :conversation="conversation"
            :is-live="false"
            :results="results"
            :turns="work"
          />
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.worked {
  @apply -mt-1.5 flex w-full min-w-0 flex-col items-start;
}

.opened {
  @apply w-full max-w-170;
}

.line {
  @apply box-border flex h-7 max-w-full items-center gap-1.5 rounded-full border-0 bg-transparent px-4 ink-text-small text-ink-tertiary tabular-nums transition-colors duration-quick ease-out;
}

.time {
  @apply flex-none;
}

.said {
  @apply max-w-110 min-w-0 truncate before:mr-1.5 before:content-["·"];
}

.line:enabled:hover {
  @apply bg-surface-raised text-ink-secondary;
}

.chevron {
  @apply flex-none transition-transform duration-slow ease-out;
}

.line[aria-expanded="true"] .chevron {
  @apply rotate-180;
}

.work {
  @apply mt-1.5 box-border w-fit max-w-full rounded-xl bg-surface-raised px-4 py-3 [--ink-fill:var(--surface)];
}
</style>
