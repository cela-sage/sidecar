<script lang="ts" setup>
import { Chip, Icon, MenuItem, MenuList, Tooltip } from "@cela/design";

const {
  any = "",
  idle,
  name,
  options = [],
  width = "w-56",
} = defineProps<{
  /** What the choice that filters nothing says. */
  any?: string;
  /** What the chip says until something is picked. */
  idle?: string;
  name: string;
  options?: string[];
  width?: string;
}>();

const picked = defineModel<string>();

const emit = defineEmits<{ open: [] }>();

defineSlots<{ default?: (props: { close: () => void }) => unknown }>();

const choose = (one: string | undefined, close: () => void): void => {
  picked.value = one;
  close();
};
</script>

<template>
  <Popover placement="bottom" :width="width" @update:open="(open) => open && emit('open')">
    <template #trigger>
      <Tooltip :label="`Filter by ${name.toLowerCase()}`">
        <Chip :pressed="!!picked">
          {{ picked ? `${name}: ${picked}` : (idle ?? name) }}
          <Icon name="chevronDown" :size="12" />
        </Chip>
      </Tooltip>
    </template>
    <template #default="{ close }">
      <slot :close="close">
        <MenuList class="menu" :label="name">
          <MenuItem :checked="!picked" radio @click="choose(undefined, close)">{{ any }}</MenuItem>
          <MenuItem v-for="one in options" :key="one" :checked="picked === one" radio @click="choose(one, close)">
            {{ one }}
          </MenuItem>
        </MenuList>
      </slot>
    </template>
  </Popover>
</template>

<style scoped>
.menu {
  @apply max-h-60 overflow-auto;
}
</style>
