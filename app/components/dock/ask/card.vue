<script lang="ts" setup>
import { Button } from "@cela/design";
import { useElementSize } from "@vueuse/core";
import type { DockAskPhase } from "~/composables/dock";
import type { Suggestion } from "~~/shared/types/suggestion";

const { phase } = defineProps<{ phase: DockAskPhase }>();
const emit = defineEmits<{ accept: []; change: []; retry: [] }>();

const held = useTemplateRef("held");
const { height } = useElementSize(held, undefined, { box: "border-box" });

const UNSAID: Record<Suggestion["rating"], string> = {
  caution: "Changes something",
  danger: "Can't be taken back",
  safe: "Changes nothing, as far as Claude can tell",
};

const failure = computed(() => (phase.kind === "writing" ? phase.failure : undefined));
const suggestion = computed(() => (phase.kind === "offered" ? phase.suggestion : undefined));
</script>

<template>
  <div class="card" :style="{ height: height ? `${height}px` : undefined }" @mousedown.prevent>
    <div ref="held" class="held" role="status">
      <template v-if="suggestion">
        <div class="said">
          <code class="written">{{ suggestion.command }}</code>
          <p class="effect" :data-rating="suggestion.rating">
            {{ capital(suggestion.effect) || UNSAID[suggestion.rating] }}
          </p>
        </div>
        <Button v-if="suggestion.rating === 'danger'" kbd="↵" size="sm" variant="primary" @click="emit('accept')">
          Put it on my line
        </Button>
        <div v-else class="choices">
          <Button kbd="⇥" size="sm" @click="emit('change')">Edit</Button>
          <Button kbd="↵" size="sm" variant="primary" @click="emit('accept')">Run</Button>
        </div>
      </template>
      <template v-else-if="failure">
        <p class="effect said" data-rating="danger">{{ failure }}</p>
        <Button kbd="↵" size="sm" @click="emit('retry')">Try again</Button>
      </template>
      <template v-else>
        <span class="dot" />
        <span class="effect said">Thinking</span>
        <kbd class="ink-kbd">esc</kbd>
      </template>
    </div>
  </div>
</template>

<style scoped>
.card {
  @apply box-content overflow-hidden rounded-xl bg-surface-raised font-sans transition-[height] duration-quick ease-out [--ink-fill:var(--surface)];
}

.held {
  @apply flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2 py-2 pr-3 pl-4;
}

.said {
  @apply min-w-0 flex-1;
}

.written {
  @apply block max-h-40 scrollbar-thin overflow-y-auto ink-text-code break-words whitespace-pre-wrap text-ink;
}

.effect {
  @apply m-0 ink-text-small text-pretty text-ink-secondary;
}

.effect[data-rating="danger"] {
  @apply text-danger;
}

.choices {
  @apply flex flex-none gap-1.5;
}

.dot {
  @apply size-1.5 flex-none ink-breathe rounded-full bg-agent-violet;
}
</style>
