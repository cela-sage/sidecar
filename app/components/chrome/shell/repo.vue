<script lang="ts" setup>
import { GitBranch } from "@lucide/vue";

const sc = useSidecar();
const task = $task();
const ticket = $ticket();
const turn = $turn();

const session = computed(() => sc.sessions.value.find((one) => one.key === sc.sessionKey.value));
const repo = computed(() => session.value?.cwd.split("/").findLast(Boolean));
const isShown = computed(() => !ticket.project && !task.slug && !!repo.value);
const request = computed(() => turn.state.request);

const openRequest = (): void => {
  if (request.value) window.open(request.value.url, "_blank", "noopener");
};
</script>

<template>
  <template v-if="isShown">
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
    <span v-else class="chip" data-tip="The folder and the branch this conversation works in">
      <UiIcon class="dim" :icon="GitBranch" size="xs" />
      <span class="repo">{{ repo }}</span>
      <span v-if="turn.state.branch" class="branch">{{ turn.state.branch }}</span>
    </span>
  </template>
</template>

<style scoped>
.chip {
  @apply inline-flex h-7 min-w-0 flex-none items-center gap-1.5 rounded-lg border-0 bg-transparent px-2 text-fg transition-colors duration-(--duration-press) ease-out;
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
