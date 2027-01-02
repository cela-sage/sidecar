<script lang="ts" setup>
import { Icon } from "@cela/design";

const { branches, picked } = $code();
const list = useTemplateRef<HTMLElement>("list");

watch(
  () => branches.picked?.name,
  () => void nextTick(() => list.value?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" })),
  { immediate: true },
);
</script>

<template>
  <nav ref="list" class="branches" aria-label="Branches">
    <button
      class="all plain-button focusable"
      type="button"
      :aria-current="branches.isAll"
      @click="picked.takeBranch(undefined)"
    >
      <span class="mark"><Icon name="gitBranch" /></span>
      All branches
    </button>
    <CodeWindowBranch v-for="one in branches.all" :key="one.name" :branch="one" @click="picked.takeBranch(one)" />
  </nav>
</template>

<style scoped>
.branches {
  @apply flex scrollbar-none flex-col gap-0.5 overflow-y-auto p-2;
}

.all {
  @apply flex h-9 flex-none items-center gap-2.5 rounded-lg px-2.5 text-left ink-text-body-strong text-ink;
}

.all:is(:hover, [aria-current="true"]) {
  @apply bg-surface-raised;
}

.mark {
  @apply grid w-6.5 flex-none place-items-center text-ink-secondary;
}
</style>
