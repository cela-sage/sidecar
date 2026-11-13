<script lang="ts" setup>
import { GitBranch } from "@lucide/vue";

const { cwd } = defineProps<{ cwd: string }>();

const turn = $turn();

const repo = computed(() => cwd.split("/").findLast(Boolean));
const request = computed(() => turn.state.request);

const openRequest = (): void => {
  if (request.value) window.open(request.value.url, "_blank", "noopener");
};
</script>

<template>
  <button
    v-if="request"
    class="chip plain-button focusable"
    type="button"
    :data-tip="`The folder and the branch this conversation works in · opens ${request.label}`"
    @click="openRequest"
  >
    <UiIcon class="dim" :icon="GitBranch" size="xs" />
    <span class="repo">{{ repo }}</span>
    <span class="branch">{{ turn.state.branch }} · {{ request.label }}</span>
  </button>
  <span v-else-if="repo" class="chip" data-tip="The folder and the branch this conversation works in">
    <UiIcon class="dim" :icon="GitBranch" size="xs" />
    <span class="repo">{{ repo }}</span>
    <span v-if="turn.state.branch" class="branch">{{ turn.state.branch }}</span>
  </span>
</template>

<style scoped>
.chip {
  @apply inline-flex h-7 min-w-0 flex-none items-center gap-1.5 self-center rounded-lg border-0 bg-transparent px-2 text-fg transition-colors duration-(--duration-press) ease-out;
}

button.chip {
  @apply hover:bg-fg/5;
}

.repo {
  @apply typo-caption font-semibold;
}

.branch {
  @apply max-w-40 truncate typo-mono-micro text-muted;
}

.dim {
  @apply text-muted;
}
</style>
