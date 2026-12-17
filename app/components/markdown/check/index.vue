<script lang="ts" setup>
import { Checkbox } from "@cela/design";

// Written prose shows whether a task is done, and the box is ticked in the editor, so here it only reads.
const { checked = false, type } = defineProps<{ checked?: boolean; disabled?: boolean; type?: string }>();
</script>

<template>
  <Checkbox v-if="type === 'checkbox'" :checked="checked" :label="checked ? 'Done' : 'Not done'" tabindex="-1" />
  <input v-else :type="type" />
</template>
