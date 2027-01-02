<script lang="ts" setup>
import { FileIcon, Icon, MenuItem, MenuList } from "@cela/design";

const { place } = $code();
const isOpen = ref(false);
const others = computed(() => place.folders.filter((one) => one !== place.folder));

const pick = (folder: string, close: () => void): void => {
  close();
  place.pick(folder);
};
</script>

<template>
  <Popover v-model:open="isOpen" align="start" placement="bottom">
    <template #trigger>
      <button
        class="pick plain-button focusable"
        type="button"
        aria-haspopup="menu"
        :aria-expanded="isOpen"
        @keydown.down.prevent="isOpen = true"
      >
        <FileIcon folder />
        <span class="name">{{ basename(place.folder) }}</span>
        <Icon name="chevronDown" :size="14" />
      </button>
    </template>
    <template #default="{ close }">
      <MenuList label="Folder">
        <MenuItem v-for="one in others" :key="one" @click="pick(one, close)">
          <template #lead><FileIcon folder /></template>
          {{ basename(one) }}
        </MenuItem>
      </MenuList>
    </template>
  </Popover>
</template>

<style scoped>
.pick {
  @apply flex h-8 min-w-0 items-center gap-2 rounded-lg px-2 ink-text-body-strong text-ink;
}

.pick:is(:hover, [aria-expanded="true"]) {
  @apply bg-surface-raised;
}

.name {
  @apply min-w-0 truncate;
}
</style>
