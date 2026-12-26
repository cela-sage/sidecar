<script lang="ts" setup>
import { Film } from "@cela/design";
import { parting, type PartingKind } from "~/utils/helper/parting";

/** Where both faces are now, since the chat can move under a film that plays. */
export interface HelperPartingFilm {
  kind: PartingKind;
  lead: DOMRect;
  little: DOMRect;
}

const { isOfChief = false, kind, lead, little } = defineProps<HelperPartingFilm & { isOfChief?: boolean }>();
const emit = defineEmits<{ end: []; start: [] }>();

// Room for the leap that goes over both faces.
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

// The film is drawn around the lead, so its sheet goes where that face goes and only the other place moves on it.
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

/* The chat can carry the card past the sheet it began on. */
.sheet :deep(.ink-film) {
  @apply overflow-visible;
}

.spot {
  @apply absolute;
}
</style>
