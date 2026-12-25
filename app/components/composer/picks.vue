<script lang="ts" setup>
import { MenuItem, MenuLabel, MenuList } from "@cela/design";
import type { ComponentPublicInstance } from "vue";
import type { PromptPick } from "~/utils/mentions";

const { cursor, picks } = defineProps<{ cursor: number; picks: PromptPick[] }>();
const emit = defineEmits<{ pick: [row: PromptPick]; point: [at: number] }>();

const list = useTemplateRef<ComponentPublicInstance>("list");
const isGrouped = computed(() => !!picks[0]?.group);

// The caret stays in the prompt, so nothing else brings the row the arrows reached into view.
watch(
  () => cursor,
  () => list.value?.$el.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" }),
  { flush: "post" },
);
</script>

<template>
  <MenuList
    ref="list"
    :autofocus="false"
    data-region="composer-picks"
    label="Pick one"
    :rows="isGrouped ? 9 : 6"
    @point="emit('point', $event)"
  >
    <template v-for="(row, at) in picks" :key="row.id">
      <MenuLabel v-if="row.group && row.group !== picks[at - 1]?.group">{{ row.group }}</MenuLabel>
      <MenuItem :current="at === cursor" :icon="row.icon" @click="emit('pick', row)" @mousedown.prevent>
        <template v-if="row.agent" #lead>
          <OrgAgentIcon
            :face="row.agent"
            :name="row.agent.name"
            :presence="row.presence"
            :role="row.role"
            :size="20"
          />
        </template>
        <span class="name">{{ row.name }}</span>
        <template v-if="row.about" #end>
          <span class="about">{{ row.about }}</span>
        </template>
      </MenuItem>
    </template>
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
