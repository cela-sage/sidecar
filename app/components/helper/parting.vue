<script lang="ts" setup>
import { Film } from "@cela/design";
import { parting, type PartingKind } from "~/utils/helper/parting";

export interface HelperPartingFilm {
  kind: PartingKind;
  lead: DOMRect;
  little: DOMRect;
}

const { isOfChief = false, kind, lead, little } = defineProps<HelperPartingFilm & { isOfChief?: boolean }>();
const emit = defineEmits<{ end: []; start: [] }>();

const AROUND = 44;

const helpers = $helper();
const { face } = isOfChief ? $chief() : $project().lead;

const from = lead;
const sheet = new DOMRect(
  Math.min(lead.left, little.left) - AROUND,
  Math.min(lead.top, little.top) - AROUND,
  Math.max(lead.right, little.right) - Math.min(lead.left, little.left) + 2 * AROUND,
  Math.max(lead.bottom, little.bottom) - Math.min(lead.top, little.top) + 2 * AROUND,
);

const shift = computed(() => ({ x: lead.x - from.x, y: lead.y - from.y }));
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
  const film = parting({ driftOf: () => [place.value.x - x, place.value.y - y], kind, lead: face })(root);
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
      <span class="spot" data-film="lead" :style="styleOf(from, sheet)" />
      <span class="spot" data-film="little" :style="styleOf(place, sheet)" />
      <span v-if="kind === 'return'" class="spot" data-film="husk" :style="styleOf(place, sheet)">
        <HelperFace is-asleep :is-of-chief="isOfChief" :size="little.width" />
      </span>
    </Film>
  </Teleport>
</template>

<style scoped>
.sheet {
  @apply pointer-events-none fixed z-30;
}

.sheet :deep(.ink-film) {
  @apply overflow-visible;
}

.spot {
  @apply absolute;
}
</style>
