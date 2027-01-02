<script lang="ts" setup>
import { Badge } from "@cela/design";
import type { CodeBranch } from "~~/shared/types/code";

const { branch } = defineProps<{ branch: CodeBranch }>();

const { branches } = $code();
const { busy } = $conversation();

const isWorking = computed(() => !!branch.agent && !!busy.keys[branch.agent.key]?.doing);
const pull = computed(() => branches.pullOf(branch));
const words = computed(() => {
  if (isWorking.value) return `${branch.agent?.face.name} is working`;
  if (branch.isConflicted) return "Conflicts with main";
  if (!pull.value) return branch.state;
  return pull.value.isDraft ? `PR ${pull.value.number}, a draft` : `PR ${pull.value.number}`;
});
</script>

<template>
  <button
    class="branch plain-button focusable"
    type="button"
    :aria-current="!branches.isAll && branches.picked?.name === branch.name"
  >
    <span class="mark">
      <CodeFace v-if="branch.agent" :agent="branch.agent" :size="26" :state="isWorking ? 'working' : 'idle'" />
      <span v-else class="dot" :data-main="!!branch.isMain" />
    </span>
    <span class="words">
      <span class="line">
        <span class="name">{{ branch.name }}</span>
        <Badge v-if="branches.isMine(branch)">You</Badge>
      </span>
      <span v-if="words" class="state">{{ words }}</span>
    </span>
  </button>
</template>

<style scoped>
.branch {
  @apply flex h-12.5 flex-none items-center gap-2.5 rounded-lg px-2.5 text-left;
}

.branch:is(:hover, [aria-current="true"]) {
  @apply bg-surface-raised [--ink-fill:var(--surface)];
}

.mark {
  @apply grid w-6.5 flex-none place-items-center;
}

.dot {
  @apply size-3 rounded-full bg-ink-disabled;
}

.dot[data-main="true"] {
  @apply bg-ink-tertiary;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.line {
  @apply flex min-w-0 items-center gap-2;
}

.name {
  @apply min-w-0 truncate ink-text-body-strong text-ink;
}

.state {
  @apply truncate ink-text-small text-ink-tertiary;
}
</style>
