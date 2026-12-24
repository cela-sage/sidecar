<script lang="ts" setup>
import { MenuItem, MenuList } from "@cela/design";
import type { PromptPick } from "~/utils/mentions";

const { cursor, picks } = defineProps<{ cursor: number; picks: PromptPick[] }>();
const emit = defineEmits<{ pick: [row: PromptPick]; point: [at: number] }>();
</script>

<template>
  <MenuList :autofocus="false" data-region="composer-picks" label="Pick one" :rows="6" @point="emit('point', $event)">
    <MenuItem
      v-for="(row, at) in picks"
      :key="row.id"
      :current="at === cursor"
      :icon="row.icon"
      @click="emit('pick', row)"
      @mousedown.prevent
    >
      <template v-if="row.agent" #lead>
        <OrgAgentIcon
          :born="row.agent.born"
          :icon="row.agent.icon"
          :name="row.agent.name"
          :role="row.role"
          :size="20"
        />
      </template>
      <span class="name">{{ row.name }}</span>
      <template v-if="row.about" #end>
        <span class="about">{{ row.about }}</span>
      </template>
    </MenuItem>
  </MenuList>
</template>

<style scoped>
.name {
  @apply truncate;
}

.about {
  @apply max-w-3/5 truncate ink-text-caption text-ink-tertiary;
}
</style>
