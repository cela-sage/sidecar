<script lang="ts" setup>
const {
  icon,
  image,
  name,
  project,
  size = "sm",
  tint,
} = defineProps<{
  /** The stored pick, an Ink icon by its name or one drawn for it; an older emoji draws the name's default, as a domain's does. */
  icon?: string;
  /** The picture's path, which the server serves by the project's key, or by the path while the project is a draft. */
  image?: string;
  name: string;
  project?: string;
  size?: "sm" | "lg";
  tint?: string;
}>();

const { icons } = $project();
const id = computed(() => project ?? ProjectDrafts.PROJECT);
const isBroken = ref(false);
const source = computed(() => {
  if (!image || icons.sketchOf(id.value)) return undefined;
  if (project) return `/api/projects/${encodeURIComponent(project)}/image`;
  return `/api/projects/face?path=${encodeURIComponent(image)}`;
});

watch(source, () => (isBroken.value = false));
</script>

<!-- A project is drawn one way everywhere: the user's own picture, else an Ink icon. -->
<template>
  <span class="face" aria-hidden="true" :data-size="size" :data-tint="tint">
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

.face[data-tint] {
  @apply text-tint;
}

/* A menu greys the icons in its rows, and the face keeps its own colour there. */
.face .icon {
  @apply text-current;
}

.image {
  @apply size-full object-contain;
}
</style>
