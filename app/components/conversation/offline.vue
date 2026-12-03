<script lang="ts" setup>
const { isStacked = false, reason } = defineProps<{ isStacked?: boolean; reason: string }>();

const sc = useSidecar();
const presence = $presence();
</script>

<template>
  <div class="offline" :data-stacked="isStacked" role="status">
    <span class="reason">{{ reason }}</span>
    <UiButton
      :disabled="presence.isResuming"
      size="xs"
      variant="primary"
      @click="sc.sessionKey.value && presence.resume(sc.sessionKey.value)"
    >
      {{ presence.isResuming ? "Resuming" : "Resume" }}
    </UiButton>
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
