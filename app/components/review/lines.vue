<script lang="ts" setup>
import { Tooltip } from "@cela/design";

const review = $review();
const isOpen = defineModel<boolean>("open", { default: false });

const label = computed(() => `${plural(review.files.length, "file")} to review`);
const isAny = computed(() => !!review.files.length || !!review.undone.length);

watch(isAny, (any) => {
  if (!any) isOpen.value = false;
});
</script>

<template>
  <Tooltip v-if="isAny" :label="label" :open="isOpen || !review.files.length ? false : undefined">
    <button
      :aria-expanded="isOpen"
      :aria-label="label"
      class="lines prompt-pick plain-button focusable"
      data-region="review-lines"
      type="button"
      @click="isOpen = !isOpen"
    >
      <ReviewChurn v-if="review.files.length" v-bind="review.lines" />
      <span v-else>{{ review.undone.length }} undone</span>
    </button>
  </Tooltip>
</template>

<style scoped>
.lines {
  @apply flex-none;
}
</style>
