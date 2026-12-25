<script lang="ts" setup>
import { Icon } from "@cela/design";

const { emoji, icon, id, name, size } = defineProps<{
  /** What it stands for: a project or domain that is being set up by its id, and a domain by its channel. */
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

<!-- It breathes while Chief of Staff thinks of another, whose lines then come one by one. -->
<template>
  <Icon :class="{ 'ink-breathe': icons.isDrawing(id) && !sketch }" :draws="!!sketch" :name="shown" :size="size" />
</template>
