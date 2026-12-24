<script lang="ts" setup>
import { MenuItem, Tooltip } from "@cela/design";

const { icon, image, name } = defineProps<{ name: string; icon?: string; image?: string }>();
const emit = defineEmits<{ face: [face: { icon?: string; image?: string }] }>();

const ask = $projectAsk();
const flow = $projectFlow();
const canPick = ShellPicks.canPick();
const isOver = ref(false);

const tip = computed(() =>
  canPick ? "Pick an icon, or drop an image here" : `Pick an icon. ${flow.staleTip("images")}`,
);

const chooseImage = async (close: () => void): Promise<void> => {
  close();
  const picked = await ShellPicks.image();
  if (picked) emit("face", { image: picked });
};

const pickIcon = (close: () => void, next: string): void => {
  close();
  emit("face", next ? { icon: next } : {});
};

const drawIcon = (close: () => void, told: string): void => {
  close();
  void ask.draw(ProjectDrafts.PROJECT, told);
};

const drop = (event: DragEvent): void => {
  isOver.value = false;
  const [file] = event.dataTransfer?.files ?? [];
  const dropped = file && ShellPicks.pathOf(file);
  if (dropped) emit("face", { image: dropped });
};
</script>

<template>
  <Popover align="start" width="w-60">
    <template #trigger>
      <Tooltip :label="tip">
        <button
          class="mark plain-button focusable"
          aria-label="The project's icon"
          :data-over="isOver"
          type="button"
          @dragleave="isOver = false"
          @dragover.prevent="isOver = true"
          @drop.prevent.stop="drop"
        >
          <ProjectFace :icon="icon" :image="image" :name="name" size="lg" />
        </button>
      </Tooltip>
    </template>
    <template #default="{ close }">
      <ProjectIconPick :icon="icon" @draw="drawIcon(close, $event)" @pick="pickIcon(close, $event)">
        <MenuItem :disabled="!canPick" icon="imagePlus" @click="chooseImage(close)">Use your own image</MenuItem>
      </ProjectIconPick>
    </template>
  </Popover>
</template>

<style scoped>
.mark {
  @apply grid size-24 place-items-center overflow-hidden rounded-bubble bg-surface-raised text-ink transition-[scale] duration-quick ease-out;
}

.mark[data-over="true"] {
  @apply scale-105;
}

.mark :deep([data-size="lg"]) {
  @apply text-ink;
}
</style>
