<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const review = $review();
const { go } = useFacePlaces();

const place = computed(() => review.snapshot?.place);
const tip = computed(() => {
  const { branch, isWorktree, name = "" } = place.value ?? {};
  if (!isWorktree) return branch ? "Open Git" : `Open Git, no branch at ${name}`;
  return branch && branch !== name ? `Worktree on ${branch}` : "Worktree";
});
</script>

<template>
  <Tooltip v-if="place" :label="tip">
    <button
      class="place prompt-pick plain-button focusable"
      data-region="review-place"
      :data-worktree="place.isWorktree"
      type="button"
      @click="go('git')"
    >
      <Icon class="mark" :name="place.isWorktree ? 'folderTree' : 'gitBranch'" :size="14" />
      <span class="name">{{ place.name }}</span>
    </button>
  </Tooltip>
</template>

<style scoped>
.place {
  @apply shrink;
}

.mark {
  @apply flex-none text-ink-tertiary;
}

.name {
  @apply min-w-0 truncate;
}
</style>
