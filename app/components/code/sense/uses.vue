<script lang="ts" setup>
import { FileIcon, MenuItem, MenuList } from "@cela/design";
import type { CodeUse } from "~~/shared/types/code";

const { name, uses } = defineProps<{ name: string; uses: CodeUse[] }>();
const emit = defineEmits<{ go: [use: CodeUse] }>();

/** A file is named with its folder where two of them have the same name. */
const names = computed(() => {
  const paths = new Set(uses.map((one) => one.path));
  const twins = Map.groupBy(paths, basename);
  return new Map(
    [...paths].map((path) => {
      const isAlone = twins.get(basename(path))?.length === 1;
      return [path, isAlone ? basename(path) : path.split("/").slice(-2).join("/")];
    }),
  );
});
</script>

<template>
  <MenuList v-if="uses.length" :label="`Where ${name} is used`" :rows="9">
    <MenuItem v-for="use in uses" :key="`${use.path}:${use.line}`" @click="emit('go', use)">
      <template #lead><FileIcon :name="use.path" /></template>
      <span>
        {{ names.get(use.path) }}
        <span class="line">{{ use.line }}</span>
      </span>
      <template #end><CodeSenseLine :length="name.length" :use="use" /></template>
    </MenuItem>
  </MenuList>
  <p v-else class="state-list">{{ name }} isn't used anywhere</p>
</template>

<style scoped>
.line {
  @apply ml-1 ink-text-small text-ink-tertiary;
}
</style>
