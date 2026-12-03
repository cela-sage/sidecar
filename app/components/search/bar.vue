<script lang="ts" setup>
import { Search } from "@lucide/vue";

const search = $search();
const layout = $layout();

const size = computed(() => {
  if (layout.width >= 1280) return "wide";
  return layout.width >= 1000 ? "narrow" : "icon";
});
</script>

<template>
  <button
    v-if="size !== 'icon'"
    aria-label="Search agents, channels and threads"
    class="field"
    :data-size="size"
    data-region="search-bar"
    data-tip="Search everything · {cmd shift f}"
    type="button"
    @click="search.open()"
  >
    <UiIcon class="glass" :icon="Search" size="sm" />
    <span class="placeholder">Search agents, channels and threads</span>
  </button>
  <UiIconButton
    v-else
    aria-label="Search"
    data-region="search-bar"
    data-tip="Search everything · {cmd shift f}"
    :icon="Search"
    size="sm"
    @click="search.open()"
  />
</template>

<style scoped>
.field {
  @apply flex h-7.5 items-center gap-2 overflow-hidden rounded-full border border-line bg-surface-raised pr-3 pl-2.5 ink-text-caption whitespace-nowrap text-ink-secondary;
  cursor: text;
}

.field[data-size="wide"] {
  @apply w-105;
}

.field[data-size="narrow"] {
  @apply w-70;
}

.field:hover {
  @apply border-line-strong;
}

.glass {
  @apply flex-none text-ink-tertiary;
}

.placeholder {
  @apply min-w-0 flex-1 truncate text-left;
}
</style>
