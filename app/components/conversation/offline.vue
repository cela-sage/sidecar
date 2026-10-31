<script lang="ts" setup>
const { reason } = defineProps<{ reason: string }>();

const sc = useSidecar();
const presence = $presence();
</script>

<template>
  <div class="offline" role="status">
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

.reason {
  @apply min-w-0 typo-caption text-muted;
}
</style>
