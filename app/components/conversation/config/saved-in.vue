<script lang="ts" setup>
import { Chip, MenuItem, MenuLabel, MenuList, Tooltip } from "@cela/design";
import type { SavePlace } from "~~/shared/types/permission";

const { folder } = defineProps<{ folder?: string }>();
const place = defineModel<SavePlace>({ required: true });

const isOpen = ref(false);

const pick = (one: SavePlace): void => {
  place.value = one;
  isOpen.value = false;
};
</script>

<template>
  <Popover v-model:open="isOpen" align="end" placement="top" width="w-74">
    <template #trigger>
      <Tooltip label="Where it is saved">
        <Chip :aria-expanded="isOpen" aria-haspopup="menu" caret :value="SessionRules.places[place].name" />
      </Tooltip>
    </template>
    <MenuList label="Where it is saved">
      <Tooltip v-if="folder" label="The session's current folder, which /cd moves">
        <MenuLabel class="folder">In {{ folder }}</MenuLabel>
      </Tooltip>
      <MenuItem
        v-for="one in SessionRules.savePlaces"
        :key="one"
        :checked="one === place"
        :detail="SessionRules.places[one].path"
        radio
        @click="pick(one)"
      >
        {{ SessionRules.places[one].name }}
      </MenuItem>
    </MenuList>
  </Popover>
</template>

<style scoped>
.folder {
  @apply truncate normal-case;
}
</style>
