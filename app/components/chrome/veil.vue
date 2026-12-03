<script lang="ts" setup>
const follow = $follow();
</script>

<template>
  <div class="veil" aria-hidden="true" data-region="follow-veil" :data-on="follow.isSwitching">
    <span class="wait" />
  </div>
</template>

<style scoped>
/* Hidden only once the fade-out ends, so lifting it is as smooth as covering. Under the toaster, so a notice still reads. */
.veil {
  @apply invisible fixed inset-0 z-45 grid place-items-center bg-canvas/72 opacity-0;
  transition:
    opacity var(--duration-base) var(--ease-out),
    visibility 0s linear var(--duration-base);
}

.veil[data-on="true"] {
  @apply visible opacity-100;
  transition:
    opacity var(--duration-quick) var(--ease-out),
    visibility 0s;
}

/* Only a slow page earns the breathing dot, so a quick switch never flashes it. */
.wait {
  @apply size-2 breathe rounded-full bg-ink opacity-0 transition-opacity duration-quick ease-out;
}

.veil[data-on="true"] .wait {
  @apply opacity-100 delay-(--duration-slow);
}
</style>
