<script lang="ts" setup>
import { Checkbox, Tooltip } from "@cela/design";
import type { GitBox } from "~~/shared/types/git/change";

const { state, tip } = defineProps<{ state: GitBox; tip: string }>();

defineEmits<{ toggle: [] }>();
</script>

<template>
  <Tooltip :label="tip">
    <Checkbox
      :checked="state === 'on'"
      :label="tip"
      :mixed="state === 'mix'"
      @click.stop="$emit('toggle')"
      @dblclick.stop
    />
  </Tooltip>
</template>
