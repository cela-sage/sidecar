<script lang="ts" setup>
import { Button, Icon, MenuItem, MenuList } from "@cela/design";

const { label, options, picked } = defineProps<{ label: string; options: string[]; picked?: string }>();
const emit = defineEmits<{ pick: [option: string] }>();

const isOpen = ref(false);
const choice = ref<string>();

const chosen = computed(() => picked ?? options.find((option) => option === choice.value) ?? options[0] ?? "");
const others = computed(() => options.filter((option) => option !== chosen.value));

const choose = (option: string): void => {
  choice.value = option;
  isOpen.value = false;
};
</script>

<template>
  <div class="choice">
    <Popover v-model:open="isOpen" align="start" placement="bottom" width="w-full">
      <template #trigger>
        <button
          :aria-expanded="isOpen"
          aria-haspopup="menu"
          :aria-label="`${label} ${chosen}`"
          class="ink-input ink-input--select field"
          :disabled="!!picked"
          type="button"
        >
          <span class="ink-input__el words">{{ chosen }}</span>
          <Icon name="chevronDown" />
        </button>
      </template>
      <MenuList :label="label">
        <MenuItem v-for="option in others" :key="option" @click="choose(option)">{{ option }}</MenuItem>
      </MenuList>
    </Popover>
    <Button :aria-busy="!!picked" variant="primary" @click="emit('pick', chosen)">Confirm</Button>
  </div>
</template>

<style scoped>
.choice {
  @apply flex flex-wrap items-center gap-2;
}

/* It keeps one width whatever is picked, so Confirm stays where the pointer left it. */
.field {
  @apply h-auto min-h-8 w-80 py-1.5;
}

.words {
  @apply h-auto whitespace-normal;
}
</style>
