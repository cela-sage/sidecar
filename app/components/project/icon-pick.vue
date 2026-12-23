<script lang="ts" setup>
import { MenuBack, MenuField, MenuHead, MenuItem, MenuList } from "@cela/design";

const { hasBack = false, icon } = defineProps<{ hasBack?: boolean; icon?: string }>();
const emit = defineEmits<{ back: []; pick: [icon: string] }>();

const query = ref("");

const icons = computed(() => {
  const words = query.value.trim().toLowerCase();
  return NameIcon.names()
    .map((name) => {
      const spaced = name.replace(/([A-Z0-9])/g, " $1").toLowerCase();
      return { name, spaced, label: spaced.charAt(0).toUpperCase() + spaced.slice(1) };
    })
    .filter((one) => !words || one.spaced.includes(words));
});
</script>

<template>
  <MenuList label="Icon" :rows="9">
    <component :is="hasBack ? MenuBack : MenuHead" @back="emit('back')">
      <MenuField
        v-model="query"
        label="Filter icons"
        placeholder="Filter icons"
        @enter="icons[0] && emit('pick', icons[0].name)"
      />
    </component>
    <slot v-if="!query.trim()" />
    <MenuItem v-if="!query.trim()" :checked="!icon" radio @click="emit('pick', '')">From its name</MenuItem>
    <MenuItem
      v-for="one in icons"
      :key="one.name"
      :checked="icon === one.name"
      :icon="one.name"
      radio
      @click="emit('pick', one.name)"
    >
      {{ one.label }}
    </MenuItem>
    <p v-if="!icons.length" class="state-list">No icon matches {{ query.trim() }}</p>
  </MenuList>
</template>
