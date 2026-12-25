<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";

const { isStacked = false, reason } = defineProps<{ isStacked?: boolean; reason: string }>();

const sidecar = $sidecar();
const { presence } = $conversation();
</script>

<template>
  <div class="offline" :data-stacked="isStacked" role="status">
    <ErrorLine v-if="presence.resumeFailure" class="reason" :text="presence.resumeFailure" />
    <span v-else class="reason">{{ reason }}</span>
    <Button
      :disabled="presence.isResuming"
      size="sm"
      variant="primary"
      @click="sidecar.sessionKey && presence.resume(sidecar.sessionKey)"
    >
      {{ presence.isResuming ? "Waking up" : "Wake up" }}
    </Button>
  </div>
</template>

<style scoped>
.offline {
  @apply flex items-center justify-between gap-3 p-3.5;
}

.offline[data-stacked="true"] {
  @apply flex-col justify-center;
}

.reason {
  @apply min-w-0 ink-text-caption text-ink-secondary;
}
</style>
