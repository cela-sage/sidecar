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

const icons = $projectIcon();
const shown = computed(() => NameIcon.pick({ emoji, icon, name }));
</script>

<!-- It breathes while Chief of Staff draws it another, and the new one draws itself in. -->
<template>
  <Icon :class="{ breathe: icons.isDrawing(id) }" :draws="icons.isFresh(shown)" :name="shown" :size="size" />
</template>
