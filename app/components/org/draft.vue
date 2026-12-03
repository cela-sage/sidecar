<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
const {
  action = "Add",
  canBeEmpty = false,
  depth = 0,
  initial = "",
  label,
  max,
  placeholder,
  tip,
} = defineProps<{
  action?: string;
  canBeEmpty?: boolean;
  depth?: number;
  initial?: string;
  label: string;
  max?: number;
  placeholder: string;
  tip: string;
}>();
const emit = defineEmits<{ name: [title: string]; cancel: [] }>();

const field = useTemplateRef<HTMLInputElement>("field");
const title = ref(initial);

const submit = (): void => {
  const named = title.value.trim();
  if (named || canBeEmpty) emit("name", named);
};

const leave = (): void => {
  const named = title.value.trim();
  if (!named || named === initial) emit("cancel");
};

onMounted(() => {
  field.value?.focus();
  field.value?.select();
});
</script>

<template>
  <form class="draft" :aria-label="label" data-region="org-draft" :data-depth="depth" @submit.prevent="submit">
    <OrgMark mark="queued" />
    <input
      ref="field"
      v-model="title"
      class="field"
      type="text"
      :aria-label="label"
      :maxlength="max"
      :placeholder="placeholder"
      @blur="leave"
      @keydown.esc.stop.prevent="emit('cancel')"
    />
    <Tooltip :label="tip">
      <Button :disabled="!title.trim() && !canBeEmpty" size="sm" type="submit" variant="primary">{{ action }}</Button>
    </Tooltip>
  </form>
</template>

<style scoped>
.draft {
  @apply ring-outline-2 outline-outline-2 outline-focus-ring-soft box-border flex h-8 flex-none items-center gap-1.75 rounded-lg border border-line-strong bg-surface pr-0.75 pl-2.25 ring-3 outline-offset-2;
}

.draft[data-depth="1"] {
  @apply ml-4;
}

.draft[data-depth="2"] {
  @apply ml-8;
}

.draft[data-depth="3"] {
  @apply ml-12;
}

.field {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-caption font-sans font-medium text-ink outline-none placeholder:text-ink-tertiary;
}
</style>
