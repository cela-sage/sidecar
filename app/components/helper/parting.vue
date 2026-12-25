<script lang="ts" setup>
import { Film } from "@cela/design";
import { parting, type PartingKind } from "~/utils/helper/parting";

export interface HelperPartingFilm {
  chief: DOMRect;
  kind: PartingKind;
  little: DOMRect;
}

const { chief, kind, little } = defineProps<HelperPartingFilm>();
const emit = defineEmits<{ end: []; start: [] }>();

// Room for the leap that goes over both faces.
const AROUND = 44;

const helpers = $helper();

const sheet = computed(() => {
  const left = Math.min(chief.left, little.left) - AROUND;
  const top = Math.min(chief.top, little.top) - AROUND;
  const right = Math.max(chief.right, little.right) + AROUND;
  const bottom = Math.max(chief.bottom, little.bottom) + AROUND;
  return new DOMRect(left, top, right - left, bottom - top);
});
const styleOf = ({ height, width, x, y }: DOMRect, from = new DOMRect()): Record<string, string> => ({
  height: `${height}px`,
  left: `${x - from.x}px`,
  top: `${y - from.y}px`,
  width: `${width}px`,
});

const make = (root: HTMLElement): ReturnType<ReturnType<typeof parting>> => {
  const film = parting(kind)(root);
  helpers.isParting = true;
  emit("start");
  return film;
};

onBeforeUnmount(() => (helpers.isParting = false));
</script>

<template>
  <Teleport to="body">
    <Film class="sheet" aria-hidden="true" :make="make" :style="styleOf(sheet)" @end="emit('end')">
      <span class="spot" data-film="chief" :style="styleOf(chief, sheet)" />
      <span class="spot" data-film="little" :style="styleOf(little, sheet)" />
      <span v-if="kind === 'return'" class="spot" data-film="husk" :style="styleOf(little, sheet)">
        <HelperFace is-asleep :size="little.width" />
      </span>
    </Film>
  </Teleport>
</template>

<style scoped>
.sheet {
  @apply pointer-events-none fixed z-30;
}

.spot {
  @apply absolute;
}
</style>
