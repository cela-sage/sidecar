<script lang="ts" setup>
import { ErrorLine, IconButton, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { CanvasArtboard, CanvasNote } from "~~/shared/types/canvas";

interface BoardGrab {
  event: PointerEvent;
  file: string;
  frame: CanvasArtboard;
}

interface NoteGrab {
  event: PointerEvent;
  id: string;
  note: CanvasNote;
}

const { slug } = defineProps<{ slug: string }>();

const NOTE = { h: 160, w: 240 };

const surface = useTemplateRef<HTMLElement>("surface");
const { editions, failure, index, save } = useCanvas(() => slug);
const { center, fitTo, isInView, isSized, onWheel, place, world, zoomAt } = useCanvasCamera(surface);
const active = ref<string>();
const editing = ref<string>();
const isFitted = ref(false);

const boards = computed(() => {
  const held = index.value;
  if (!held) return [];
  return [...new Set([...held.order, ...Object.keys(held.boards)])].flatMap((file) => {
    const frame = held.boards[file];
    return frame ? [{ file, frame }] : [];
  });
});

const notes = computed(() => Object.entries(index.value?.notes ?? {}).map(([id, note]) => ({ id, note })));
const isEmpty = computed(() => !!index.value && !boards.value.length && !notes.value.length);

const fit = (): void => {
  fitTo([
    ...boards.value.map(({ frame }) => frame),
    ...notes.value.map(({ note }) => ({ h: NOTE.h, w: note.w ?? NOTE.w, x: note.x, y: note.y })),
  ]);
};

watch(
  [index, isSized],
  ([held, sized]) => {
    if (isFitted.value || !held || !sized) return;
    isFitted.value = true;
    fit();
  },
  { immediate: true },
);

watch(
  () => slug,
  () => {
    isFitted.value = false;
    active.value = undefined;
    editing.value = undefined;
  },
);

const placeOf = (frame: CanvasArtboard): CanvasArtboard => ({ h: frame.h, w: frame.w, x: frame.x, y: frame.y });

const onPan = (event: PointerEvent): void => {
  active.value = undefined;
  const start = place.value;
  CanvasDrag.track({ event, move: (dx, dy) => (place.value = { ...start, x: start.x + dx, y: start.y + dy }) });
};

const onGrab = ({ event, file, frame }: BoardGrab): void => {
  const start = placeOf(frame);
  const { zoom } = place.value;
  CanvasDrag.track({
    end: () => {
      if (frame.x !== start.x || frame.y !== start.y) void save({ boards: { [file]: placeOf(frame) } });
    },
    event,
    move: (dx, dy) => {
      frame.x = Math.round(start.x + dx / zoom);
      frame.y = Math.round(start.y + dy / zoom);
    },
  });
};

const onResize = ({ event, file, frame }: BoardGrab): void => {
  const start = placeOf(frame);
  const { zoom } = place.value;
  CanvasDrag.track({
    end: () => {
      if (frame.w !== start.w || frame.h !== start.h) void save({ boards: { [file]: placeOf(frame) } });
    },
    event,
    move: (dx, dy) => {
      frame.w = Math.max(40, Math.round(start.w + dx / zoom));
      frame.h = Math.max(40, Math.round(start.h + dy / zoom));
    },
  });
};

const onNoteGrab = ({ event, id, note }: NoteGrab): void => {
  const start = { x: note.x, y: note.y };
  const { zoom } = place.value;
  CanvasDrag.track({
    end: () => {
      if (note.x !== start.x || note.y !== start.y) void save({ notes: { [id]: note } });
    },
    event,
    move: (dx, dy) => {
      note.x = Math.round(start.x + dx / zoom);
      note.y = Math.round(start.y + dy / zoom);
    },
  });
};

const writeNote = ({ id, note, text }: { id: string; note: CanvasNote; text: string }): void => {
  if (editing.value === id) editing.value = undefined;
  if (!text.trim()) return void save({ drop: [id] });
  if (text !== note.text) void save({ notes: { [id]: { ...note, text } } });
};

const addNote = (): void => {
  if (!index.value) return;
  const id = crypto.randomUUID().slice(0, 8);
  const { x, y } = center.value;
  index.value.notes[id] = { text: "", w: NOTE.w, x: Math.round(x - NOTE.w / 2), y: Math.round(y - NOTE.h / 2) };
  editing.value = id;
};

useShortcuts(
  {
    Escape: () => {
      active.value = undefined;
      editing.value = undefined;
    },
  },
  { target: surface, when: () => !!active.value || !!editing.value },
);
</script>

<template>
  <div ref="surface" class="surface" data-region="artifact-page" tabindex="-1" @wheel.prevent="onWheel">
    <div class="ground" @pointerdown="onPan" />
    <div class="world" :style="world">
      <CanvasArtboard
        v-for="{ file, frame } in boards"
        :key="file"
        :edition="editions[file]"
        :file="file"
        :frame="frame"
        :is-active="active === file"
        :is-shown="isInView(frame)"
        :slug="slug"
        :zoom="place.zoom"
        @activate="active = file"
        @focus="fitTo([frame])"
        @grab="onGrab({ event: $event, file, frame })"
        @resize="onResize({ event: $event, file, frame })"
      />
      <CanvasNote
        v-for="{ id, note } in notes"
        :key="id"
        :is-editing="editing === id"
        :note="note"
        @drop="save({ drop: [id] })"
        @edit="editing = id"
        @grab="onNoteGrab({ event: $event, id, note })"
        @write="writeNote({ id, note, text: $event })"
      />
    </div>

    <p v-if="isEmpty" class="empty">This canvas has no boards yet.</p>
    <p v-else-if="!index && !failure" class="empty">Reading the canvas…</p>

    <div class="tools">
      <Tooltip label="Zoom out">
        <IconButton icon="minus" label="Zoom out" size="sm" @click="zoomAt({ factor: 0.8 })" />
      </Tooltip>
      <span class="zoom">{{ Math.round(place.zoom * 100) }}%</span>
      <Tooltip label="Zoom in">
        <IconButton icon="plus" label="Zoom in" size="sm" @click="zoomAt({ factor: 1.25 })" />
      </Tooltip>
      <Tooltip label="Fit to screen">
        <IconButton icon="maximize" label="Fit to screen" size="sm" @click="fit" />
      </Tooltip>
      <Tooltip label="Add a note">
        <IconButton icon="messagePlus" label="Add a note" size="sm" @click="addNote" />
      </Tooltip>
    </div>

    <ErrorLine v-if="failure" class="failure" :text="failure" />
  </div>
</template>

<style scoped>
.surface {
  @apply relative size-full min-h-0 flex-1 overflow-hidden bg-canvas outline-none;
}

.ground {
  @apply absolute inset-0 cursor-default;
}

.world {
  @apply absolute top-0 left-0 origin-top-left;
}

.empty {
  @apply pointer-events-none absolute inset-x-0 top-1/2 state-line text-center;
}

.tools {
  @apply absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-surface-raised p-1 shadow-float [--ink-fill:var(--surface)];
}

.zoom {
  @apply min-w-11 text-center ink-text-caption text-ink-secondary tabular-nums;
}

.failure {
  @apply absolute top-4 left-1/2 -translate-x-1/2 rounded-md bg-surface-raised px-2.5 py-1.5 shadow-float;
}
</style>
