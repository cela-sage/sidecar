<script lang="ts" setup>
import { Agent } from "@cela/design";
import type { ProjectLead } from "~~/shared/types/workstream/state";

const {
  icon,
  image,
  lead,
  name,
  project,
  size = "sm",
} = defineProps<{
  icon?: string;
  image?: string;
  lead?: ProjectLead;
  name: string;
  project?: string;
  size?: "sm" | "lg";
}>();

const { icons } = $project();
const id = computed(() => project ?? ProjectDrafts.PROJECT);
const color = computed(() => lead && Agent.hue(projectColorOf(lead)));
const isBroken = ref(false);
const source = computed(() => {
  if (!image || icons.sketchOf(id.value)) return undefined;
  if (project) return `/api/projects/${encodeURIComponent(project)}/image`;
  return `/api/projects/face?path=${encodeURIComponent(image)}`;
});

watch(source, () => (isBroken.value = false));
</script>

<template>
  <span class="face" aria-hidden="true" :data-size="size" :style="{ color }">
    <img
      v-if="source && !isBroken"
      alt=""
      class="image"
      :class="{ 'ink-breathe': icons.isDrawing(id) }"
      :src="source"
      @error="isBroken = true"
    />
    <ProjectFaceIcon v-else :id="id" class="icon" :icon="icon" :name="name" :size="size === 'lg' ? 40 : 14" />
  </span>
</template>

<style scoped>
.face {
  @apply inline-flex size-4 flex-none items-center justify-center overflow-hidden rounded-sm text-ink-secondary;
}

.face[data-size="lg"] {
  @apply size-16;
}

.face .icon {
  @apply text-current;
}

.image {
  @apply size-full object-contain;
}
</style>
