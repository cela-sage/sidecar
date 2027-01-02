<script lang="ts" setup>
import { FileIcon, MenuField, MenuHead, MenuItem, MenuList } from "@cela/design";

const {
  hasFolders = false,
  label,
  near = [],
} = defineProps<{
  label: string;
  hasFolders?: boolean;
  near?: string[];
}>();

const emit = defineEmits<{ pick: [path: string] }>();
defineSlots<{ first?: () => unknown }>();

const { branches, place } = $code();
const text = ref("");
const words = computed(() => text.value.trim());

const { data: found, isPending } = useApi(
  () =>
    place.at && words.value
      ? api.code.find(place.at, { hasFolders, text: words.value, tree: branches.opened.path })
      : undefined,
  { debounce: Motion.duration("instant"), watch: words },
);

const paths = computed(() =>
  (words.value ? (found.value ?? []) : near).map((path) => {
    const bare = path.replace(/\/$/, "");
    const name = basename(bare);
    return { isFolder: bare !== path, name, path, where: bare.slice(0, -name.length - 1) };
  }),
);

const pickFirst = (): void => {
  const [first] = paths.value;
  if (first && words.value) emit("pick", first.path);
};
</script>

<template>
  <MenuList :label="label" :rows="10">
    <MenuHead>
      <MenuField v-model="text" :label="label" :placeholder="label" @enter="pickFirst" />
    </MenuHead>
    <slot v-if="!words" name="first" />
    <MenuItem v-for="{ isFolder, name, path, where } in paths" :key="path" @click="emit('pick', path)">
      <template #lead><FileIcon :folder="isFolder" :name="name" /></template>
      {{ name }}
      <template #end>
        <span class="where">{{ where }}</span>
      </template>
    </MenuItem>
    <p v-if="words && found && !found.length && !isPending" class="state-list">Nothing matches {{ words }}</p>
  </MenuList>
</template>

<style scoped>
.where {
  @apply max-w-44 truncate ink-text-small text-ink-tertiary;
}
</style>
