<script lang="ts" setup>
import type { HoverCardAt } from "~/composables/useHoverCard";

defineProps<{ at?: HoverCardAt }>();
defineEmits<{ hold: []; leave: [] }>();
</script>

<template>
  <Teleport to="body">
    <Transition name="peek">
      <div
        v-if="at"
        class="float"
        :style="{ left: `${at.left}px`, top: `${at.top}px` }"
        @mouseenter="$emit('hold')"
        @mouseleave="$emit('leave')"
      >
        <slot />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.float {
  @apply fixed z-40;
}

.peek-enter-active,
.peek-leave-active {
  @apply transition-opacity duration-(--duration-fast) ease-out;
}

.peek-enter-from,
.peek-leave-to {
  @apply opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .peek-enter-active,
  .peek-leave-active {
    @apply transition-none;
  }
}
</style>
