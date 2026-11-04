<script lang="ts" setup>
defineProps<{ chips: string[]; greeting: string }>();
defineEmits<{ fill: [chip: string] }>();
</script>

<template>
  <div class="greet">
    <span class="greeting">{{ greeting }}</span>
    <span class="about-it">
      It sees every project, routes tasks to their Domain Lead, drafts, and does anything on the board you could. An @
      points it at anyone in the tree.
    </span>
  </div>
  <div v-if="chips.length" class="chips" role="listbox" aria-label="Fill the prompt">
    <button
      v-for="chip in chips"
      :key="chip"
      class="chip plain-button focusable"
      data-tip="Fills the prompt · {tab}"
      role="option"
      type="button"
      @click="$emit('fill', chip)"
    >
      {{ chip }}
    </button>
  </div>
</template>

<style scoped>
.greet {
  @apply flex flex-col gap-1.5 pt-1;
}

.greeting {
  @apply typo-subheading leading-snug font-bold text-pretty;
}

.about-it {
  @apply typo-caption leading-normal text-pretty text-muted;
}

.chips {
  @apply -mx-2 flex flex-col gap-px;
}

.chip {
  @apply flex h-7.5 items-center rounded-lg border-0 bg-transparent px-2 text-left typo-body text-muted transition-colors duration-(--duration-fast) ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .chip:hover {
    @apply bg-sunken text-fg;
  }
}
</style>
