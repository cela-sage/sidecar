<script lang="ts" setup>
import { IconButton, MenuItem, MenuList, Tooltip } from "@cela/design";

const { label = "Attach a file" } = defineProps<{ label?: string }>();

const emit = defineEmits<{ files: [files: File[]] }>();

const isOpen = defineModel<boolean>("open", { default: false });

const picker = useTemplateRef<HTMLInputElement>("picker");

const close = (): void => {
  isOpen.value = false;
};

const attach = (): void => {
  close();
  picker.value?.click();
};

const onPicked = (): void => {
  emit("files", [...(picker.value?.files ?? [])]);
  if (picker.value) picker.value.value = "";
};

defineExpose({ close, open: (): void => void (isOpen.value = true) });
</script>

<template>
  <span class="plus">
    <input ref="picker" class="picker" multiple type="file" @change="onPicked" />
    <Popover v-model:open="isOpen" align="start" placement="top" width="w-74">
      <template #trigger>
        <Tooltip :label="label">
          <IconButton icon="plus" :label="label" />
        </Tooltip>
      </template>
      <slot :attach="attach" :close="close">
        <MenuList :label="label">
          <MenuItem @click="attach">Attach a file</MenuItem>
        </MenuList>
      </slot>
    </Popover>
  </span>
</template>

<style scoped>
.plus {
  @apply -ml-2 flex flex-none items-center;
}

.picker {
  @apply hidden;
}
</style>
