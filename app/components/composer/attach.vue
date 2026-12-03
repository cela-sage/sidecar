<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const emit = defineEmits<{ files: [files: File[]] }>();

const picker = useTemplateRef<HTMLInputElement>("picker");

const onPicked = (): void => {
  emit("files", [...(picker.value?.files ?? [])]);
  if (picker.value) picker.value.value = "";
};
</script>

<template>
  <span class="attach">
    <Tooltip label="Attach a file">
      <IconButton icon="paperclip" size="sm" label="Attach a file" @click="picker?.click()" />
    </Tooltip>
    <input ref="picker" class="picker" multiple type="file" @change="onPicked" />
  </span>
</template>

<style scoped>
.attach {
  @apply inline-flex;
}

.picker {
  @apply hidden;
}
</style>
