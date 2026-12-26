<script lang="ts" setup>
import type { LeadColor, LookColor } from "~~/shared/types/look";

defineProps<{ chosen?: LeadColor }>();
const emit = defineEmits<{ pick: [color: LookColor]; point: [color?: LookColor] }>();
</script>

<template>
  <div class="swatches" @pointerleave="emit('point')">
    <button
      v-for="color in Palette.COLORS"
      :key="color"
      class="swatch plain-button focusable"
      role="radio"
      type="button"
      :aria-checked="color === chosen"
      :aria-label="capital(color)"
      :style="{ '--color': `var(--agent-${color})` }"
      @blur="emit('point')"
      @click="emit('pick', color)"
      @focus="emit('point', color)"
      @pointerenter="emit('point', color)"
    />
  </div>
</template>

<style scoped>
.swatches {
  @apply -mx-1 flex justify-between;
}

.swatch {
  @apply grid size-7.5 place-items-center rounded-full border-0 bg-transparent p-0 ring-ink ring-inset aria-checked:ring-2;
}

.swatch::before {
  content: "";
  @apply size-5.5 rounded-full bg-(--color) transition-transform duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .swatch:hover::before {
    @apply scale-110;
  }
}
</style>
