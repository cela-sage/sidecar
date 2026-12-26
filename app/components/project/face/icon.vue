<script lang="ts" setup>
import { Icon } from "@cela/design";

const { emoji, icon, id, name, size } = defineProps<{
  id: string;
  name: string;
  size: number;
  emoji?: string;
  icon?: string;
}>();

const { icons } = $project();
const sketch = computed(() => icons.sketchOf(id));
const shown = computed(() => NameIcon.pick({ emoji, icon: sketch.value ?? icon, name }));
</script>

<template>
  <Icon :class="{ 'ink-breathe': icons.isDrawing(id) && !sketch }" :draws="!!sketch" :name="shown" :size="size" />
</template>
