<script lang="ts" setup>
const { current, running } = defineProps<{ current?: string; running?: string }>();

defineEmits<{ pick: [level: string] }>();
</script>

<template>
  <div class="head">
    <span class="title">Effort</span>
    <span v-if="!SessionModels.takesEffort(current)" class="mono-meta">not on this model</span>
  </div>
  <div class="levels" role="radiogroup" aria-label="Effort">
    <button
      v-for="one in SessionModels.efforts"
      :key="one.id"
      class="level plain-button focusable"
      :aria-checked="one.id === running"
      :aria-disabled="SessionModels.lacks(one.id, current)"
      :data-tip="SessionModels.tipOf(one, current)"
      role="radio"
      type="button"
      @click="$emit('pick', one.id)"
    >
      {{ one.short }}
    </button>
  </div>
</template>

<style scoped>
.head {
  @apply flex items-center gap-2 px-2 pt-1 pb-0.5;
}

.title {
  @apply typo-caption font-bold;
}

.levels {
  @apply mx-1 mt-0.5 mb-1.5 grid grid-cols-5 gap-0.5 rounded-lg bg-sunken p-0.5;
}

.level {
  @apply h-6.5 min-w-0 rounded-md border-0 bg-transparent typo-caption font-semibold text-muted transition-colors duration-(--duration-fast) ease-out;
}

.level:hover {
  @apply text-fg;
}

.level[aria-checked="true"] {
  @apply bg-raised text-fg shadow-sm;
}

.level[aria-disabled="true"] {
  @apply text-muted opacity-45;
}
</style>
