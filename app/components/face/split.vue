<script lang="ts" setup>
import { Grow, IconButton, type IconName } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import { onClickOutside } from "@vueuse/core";

type Place = "docked" | "folded" | "full" | "open";

interface Seat {
  /** How far the open list reaches from the split's corner. */
  right: number;
  top: number;
  /** Where its button stands in the list's own corner. */
  x: number;
  y: number;
  /** What the first line of the list leaves free for that button. */
  room: number;
}

const { count, icon, label, picked, region } = defineProps<{
  count?: number;
  icon: IconName;
  label: string;
  /** Something of the list is open in the content, so a folded list waits behind its button in the content's head. */
  picked: boolean;
  region: string;
}>();

const stage = $face();
const saved = $saved();
const isOpen = ref(false);
const tool = useTemplateRef<HTMLElement>("tool");
const section = useTemplateRef<HTMLElement>("section");
const held = useTemplateRef<HTMLElement>("held");
const corner = useTemplateRef<HTMLElement>("corner");
const button = shallowRef<HTMLElement>();
const seat = ref<Seat>();
const isFolding = ref(false);

const REACH = 6;
const EDGE = 4;
const GAP = 4;

const isFolded = computed(() => !stage.isDocked);

const place = computed<Place>(() => {
  if (!isFolded.value) return "docked";
  if (!picked) return "full";
  return isOpen.value ? "open" : "folded";
});

// The list keeps the look of an open one until it is back in its button.
const look = computed<Place>(() => (isFolding.value ? "open" : place.value));

watch(isFolded, () => (isOpen.value = false));

const faceRoot = useFaceRoot();
const focusFace = (): void => faceRoot()?.focus({ preventScroll: true });

// A pick folds the list or swaps the face's view, and the control that held the focus goes with it, so the face takes the focus and its keys keep working.
watch(
  place,
  (next, was) => {
    isFolding.value = was === "open" && next === "folded";
    if (next === "folded" && tool.value?.contains(document.activeElement)) void nextTick(focusFace);
  },
  { flush: "pre" },
);
onMounted(() => {
  if (document.activeElement === document.body) focusFace();
});

// The open list grows out of its button in the face's head and keeps it in the corner, so a second press folds it back.
watch(
  isOpen,
  (open) => {
    const from = button.value && Grow.homeOf(button.value);
    const box = section.value?.getBoundingClientRect();
    if (!open || !from || !box) return;
    const end = box.right - from.left - from.width;
    const start = from.top - box.top;
    const right = Math.max(EDGE, end - REACH);
    const top = Math.max(EDGE, start - REACH);
    seat.value = { right, room: end - right + from.width + GAP, top, x: end - right, y: start - top };
  },
  { flush: "pre" },
);

const { foldUp, unfold } = useGrowth((panel) => {
  if (!button.value || look.value !== "open") return undefined;
  return {
    body: held.value ?? undefined,
    corner: { x: "end", y: "start" },
    home: Grow.homeOf(button.value),
    panel,
    trigger: button.value,
    twin: corner.value ?? undefined,
  };
});

const settle = async (panel: Element, done: () => void): Promise<void> => {
  await foldUp(panel, done);
  if (panel instanceof HTMLElement && place.value === "folded") Grow.rest(panel);
  isFolding.value = false;
};

// A menu or popover opened from the open list sits in the body, so a press in it keeps the list open.
onClickOutside(tool, () => (isOpen.value = false), {
  ignore: [`[data-fold="${region}"]`, '[role="menu"]', ".ink-popover"],
});
useShortcuts({ Escape: () => (isOpen.value = false) }, { when: () => isOpen.value });

const fold = (): void => {
  isOpen.value = false;
};

const showList = (): void => {
  if (place.value === "folded") isOpen.value = true;
};

defineExpose({ showList });

provide(
  FACE_LIST,
  reactive({
    count: toRef(() => count),
    hold: (one?: HTMLElement) => (button.value = one),
    icon: toRef(() => icon),
    isFolded,
    isOpen,
    label: toRef(() => label),
    region,
    toggle: () => (isOpen.value = !isOpen.value),
  }),
);
</script>

<template>
  <section ref="section" class="split" :style="{ '--tool-w': `${saved.face.listWidth}px` }">
    <div v-show="place !== 'full'" class="content">
      <slot />
    </div>

    <PaneResizer
      v-if="place === 'docked'"
      v-model="saved.face.listWidth"
      edge="end"
      :initial="Pane.list.initial"
      :label="`Resize the ${label.toLowerCase()} list`"
    />

    <Transition :css="false" @enter="unfold" @leave="settle">
      <aside
        v-show="place !== 'folded'"
        ref="tool"
        class="tool"
        :aria-label="label"
        :data-place="look"
        :data-region="region"
        :style="
          look === 'open' && seat
            ? {
                '--corner-x': `${seat.x}px`,
                '--corner-y': `${seat.y}px`,
                '--list-room': `${seat.room}px`,
                right: `${seat.right}px`,
                top: `${seat.top}px`,
              }
            : undefined
        "
      >
        <div ref="held" class="held">
          <slot name="list" />
        </div>
        <span v-if="look === 'open'" ref="corner" class="corner">
          <IconButton :icon="icon" :label="`Hide the ${label.toLowerCase()} list`" pressed size="sm" @click="fold" />
        </span>
      </aside>
    </Transition>
  </section>
</template>

<style scoped>
.split {
  @apply relative flex h-full min-h-0;
}

.content {
  @apply grid min-w-0 flex-1 grid-cols-1 grid-rows-1;
}

.tool {
  @apply flex min-h-0 flex-col overflow-hidden;
}

.tool[data-place="full"] {
  @apply min-w-0 flex-1;
}

.tool[data-place="docked"] {
  @apply w-(--tool-w) max-w-1/2 flex-none border-l border-l-line;
}

.tool[data-place="open"] {
  @apply absolute bottom-2 z-28 w-80 rounded-xl bg-surface shadow-float;
}

/* It hangs from the corner its button keeps, so it stands still while the box around it grows. */
.held {
  @apply flex min-h-0 w-full flex-1 flex-col self-end;
}

.corner {
  @apply absolute top-(--corner-y) right-(--corner-x) z-1 inline-flex rounded-full bg-surface;
}
</style>
