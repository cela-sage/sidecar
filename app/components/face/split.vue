<script lang="ts" setup>
import type { IconName } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import { onClickOutside } from "@vueuse/core";

type Place = "docked" | "folded" | "full" | "listed" | "open";

const {
  count,
  icon,
  label,
  listed = false,
  picked,
  region,
} = defineProps<{
  count?: number;
  icon: IconName;
  label: string;
  /** Floating over a grown sheet, so another entry opens without leaving fullscreen. */
  listed?: boolean;
  /** Something of the list is open in the content, so a folded list waits behind its button in the content's head. */
  picked: boolean;
  region: string;
}>();

const stage = $face();
const { initial, width } = usePaneWidth();
const isOpen = ref(false);
const tool = useTemplateRef<HTMLElement>("tool");
const section = useTemplateRef<HTMLElement>("section");
const button = shallowRef<HTMLElement>();
const openTop = ref(8);

const isFolded = computed(() => stage.width < Pane.sidebar.dock);

const place = computed<Place>(() => {
  if (listed) return "listed";
  if (!isFolded.value) return "docked";
  if (!picked) return "full";
  return isOpen.value ? "open" : "folded";
});

watch(isFolded, () => (isOpen.value = false));

const faceRoot = useFaceRoot();
const focusFace = (): void => faceRoot()?.focus({ preventScroll: true });

// A pick folds the list or swaps the face's view, and the control that held the focus goes with it, so the face takes the focus and its keys keep working.
watch(
  place,
  (next) => {
    if (next === "folded" && tool.value?.contains(document.activeElement)) void nextTick(focusFace);
  },
  { flush: "pre" },
);
onMounted(() => {
  if (document.activeElement === document.body) focusFace();
});

// The open list drops from under its button in the face's head, so it never covers the button that closes it.
watch(isOpen, (open) => {
  const from = button.value?.getBoundingClientRect();
  const box = section.value?.getBoundingClientRect();
  if (open && from && box) openTop.value = Math.round(from.bottom - box.top) + 6;
});

// A menu or popover opened from the open list sits in the body, so a press in it keeps the list open.
onClickOutside(tool, () => (isOpen.value = false), {
  ignore: [`[data-fold="${region}"]`, '[role="menu"]', ".ink-popover"],
});
useShortcuts({ Escape: () => (isOpen.value = false) }, { when: () => isOpen.value });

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
  <section ref="section" class="split" :style="{ '--tool-w': `${width}px`, '--open-top': `${openTop}px` }">
    <div v-show="place !== 'full'" class="content">
      <slot />
    </div>

    <PaneResizer
      v-if="place === 'docked'"
      v-model="width"
      edge="end"
      :initial="initial"
      :label="`Resize the ${label.toLowerCase()} list`"
    />

    <aside
      v-show="place !== 'folded'"
      ref="tool"
      class="tool"
      :aria-label="label"
      :data-place="place"
      :data-region="region"
    >
      <slot name="list" />
    </aside>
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

.tool[data-place="open"],
.tool[data-place="listed"] {
  @apply z-28 w-80 rounded-lg border border-line bg-surface shadow-float;
}

.tool[data-place="open"] {
  @apply absolute top-(--open-top) right-2 bottom-2;
}

.tool[data-place="listed"] {
  @apply fixed top-14 right-2 bottom-2;
}
</style>
