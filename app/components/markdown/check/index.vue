<script lang="ts" setup>
import { Checkbox } from "@cela/design";

const { checked = false, type } = defineProps<{ checked?: boolean; disabled?: boolean; type?: string }>();
</script>

<template>
  <Checkbox v-if="type === 'checkbox'" :checked="checked" :label="checked ? 'Done' : 'Not done'" tabindex="-1" />
  <input v-else :type="type" />
</template>
