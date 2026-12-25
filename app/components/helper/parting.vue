<script lang="ts" setup>
import { Film } from "@cela/design";
import { parting, type PartingKind } from "~/utils/helper/parting";

/** Where both faces are now, since the chat can move under a film that plays. */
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

const from = chief;
const sheet = new DOMRect(
  Math.min(chief.left, little.left) - AROUND,
  Math.min(chief.top, little.top) - AROUND,
  Math.max(chief.right, little.right) - Math.min(chief.left, little.left) + 2 * AROUND,
  Math.max(chief.bottom, little.bottom) - Math.min(chief.top, little.top) + 2 * AROUND,
);

// The film is drawn around Chief of Staff, so its sheet goes where that face goes and only the other place moves on it.
const shift = computed(() => ({ x: chief.x - from.x, y: chief.y - from.y }));
const place = computed(
  () => new DOMRect(little.x - shift.value.x, little.y - shift.value.y, little.width, little.height),
);

const styleOf = (
  { height, width, x, y }: DOMRect,
  { x: left, y: top }: { x: number; y: number },
): Record<string, string> => ({
  height: `${height}px`,
  left: `${x - left}px`,
  top: `${y - top}px`,
  width: `${width}px`,
});

const make = (root: HTMLElement): ReturnType<ReturnType<typeof parting>> => {
  const { x, y } = place.value;
  const film = parting({ driftOf: () => [place.value.x - x, place.value.y - y], kind })(root);
  helpers.isParting = true;
  emit("start");
  return film;
};

onBeforeUnmount(() => (helpers.isParting = false));
</script>

<template>
  <Teleport to="body">
    <Film
      class="sheet"
      aria-hidden="true"
      :make="make"
      :style="styleOf(sheet, { x: -shift.x, y: -shift.y })"
      @end="emit('end')"
    >
      <span class="spot" data-film="chief" :style="styleOf(from, sheet)" />
      <span class="spot" data-film="little" :style="styleOf(place, sheet)" />
      <span v-if="kind === 'return'" class="spot" data-film="husk" :style="styleOf(place, sheet)">
        <HelperFace is-asleep :size="little.width" />
      </span>
    </Film>
  </Teleport>
</template>

<style scoped>
.sheet {
  @apply pointer-events-none fixed z-30;
}

/* The chat can carry the card past the sheet it began on. */
.sheet :deep(.ink-film) {
  @apply overflow-visible;
}

.spot {
  @apply absolute;
}
</style>
