<script lang="ts" setup>
import { Badge, MenuItem, MenuList } from "@cela/design";
import type { SessionCommand } from "~~/shared/types/command";

const { cursor, rows } = defineProps<{ cursor: number; rows: SessionCommand[] }>();
const emit = defineEmits<{ pick: [row: SessionCommand]; point: [at: number] }>();
</script>

<template>
  <MenuList
    class="commands"
    :autofocus="false"
    data-region="composer-commands"
    label="Commands and skills"
    @point="emit('point', $event)"
  >
    <MenuItem
      v-for="(row, at) in rows"
      :key="row.name"
      :current="at === cursor"
      @click="emit('pick', row)"
      @mousedown.prevent
    >
      <span class="line">
        <span class="name">/{{ row.name }}</span>
        <span class="about">{{ row.description }}</span>
      </span>
      <template #end>
        <Badge v-if="SlashCommand.tagOf(row)">{{ SlashCommand.tagOf(row) }}</Badge>
        <Badge v-if="row.screen === 'always'">terminal</Badge>
      </template>
    </MenuItem>
  </MenuList>
</template>

<style scoped>
.commands {
  @apply max-h-60 overflow-y-auto;
}

.line {
  @apply flex min-w-0 items-center gap-2.5;
}

.name {
  @apply flex-none ink-text-meta font-mono font-medium text-ink;
}

.about {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}
</style>
