<script lang="ts" setup>
import { ICONS, Icon, type IconName } from "@cela/design";
import { EditorMenu, type EditorKind, type EditorRow, type EditorRowSpot } from "~/utils/editor";

const {
  current,
  hasKeys = false,
  label,
  raised,
  rows,
  title,
} = defineProps<{
  current?: EditorKind;
  hasKeys?: boolean;
  label: string;
  raised?: string;
  rows: EditorRow[];
  title?: string;
}>();

const emit = defineEmits<{ pick: [row: EditorRow]; place: [spot: EditorRowSpot]; raise: [row: EditorRow] }>();

const list = useTemplateRef<HTMLElement>("list");

const isIcon = (name: string): name is IconName => Object.hasOwn(ICONS, name);

const sections = computed(() => {
  if (title) return [{ heading: title, rows }];
  const grouped = new Map<string, EditorRow[]>();
  for (const row of rows) grouped.set(row.group, [...(grouped.get(row.group) ?? []), row]);
  return [...grouped].map(([heading, held]) => ({ heading, rows: held }));
});

const rowOf = (id: string): HTMLElement | undefined =>
  list.value?.querySelector<HTMLElement>(`[data-row="${id}"]`) ?? undefined;

const startsOf = (box: HTMLElement): number[] =>
  [...box.querySelectorAll<HTMLElement>(":scope > *")].map((one) => one.offsetTop);

const topOf = (row: HTMLElement): number => {
  const above = row.previousElementSibling;
  return above instanceof HTMLElement && above.role === "presentation" ? above.offsetTop : row.offsetTop;
};

// The list only ever stops where a row or a heading starts, so the row at its top is always whole.
const reveal = (row: HTMLElement, box: HTMLElement): void => {
  const pad = Number.parseFloat(getComputedStyle(box).paddingTop) || 0;
  const need = row.offsetTop + row.offsetHeight + pad - box.clientHeight;
  if (topOf(row) - pad < box.scrollTop) box.scrollTop = topOf(row) - pad;
  else if (need > box.scrollTop)
    box.scrollTop = (startsOf(box).find((start) => start - pad >= need) ?? row.offsetTop) - pad;
};

const place = (): void => {
  const box = list.value;
  const row = raised ? rowOf(raised) : undefined;
  if (!box) return;
  const height = box.scrollHeight + box.offsetHeight - box.clientHeight;
  emit("place", { height, top: row ? row.offsetTop - box.scrollTop - 10 : 0 });
};

watch(
  [() => raised, () => rows.length],
  async ([id]) => {
    await nextTick();
    const row = id ? rowOf(id) : undefined;
    if (row && list.value) reveal(row, list.value);
    place();
  },
  { immediate: true },
);
</script>

<template>
  <div ref="list" :aria-label="label" class="ink-menu__list list scrollbar-none" role="listbox" @scroll="place">
    <template v-for="section in sections" :key="section.heading">
      <div class="heading" role="presentation">{{ section.heading }}</div>
      <button
        v-for="row in section.rows"
        :key="row.id"
        :aria-selected="row.id === raised"
        class="ink-menu__item row"
        :data-row="row.id"
        role="option"
        type="button"
        @click="emit('pick', row)"
        @mousedown.prevent
        @mouseenter="emit('raise', row)"
      >
        <span v-if="row.glyph" class="glyph">{{ row.glyph }}</span>
        <Icon v-else-if="isIcon(row.icon)" :name="row.icon" />
        <span v-else class="glyph" />
        <span class="ink-menu__label">{{ row.label }}</span>
        <Icon v-if="EditorMenu.isKind(row, current)" class="check" name="check" />
        <span v-else-if="hasKeys && row.keys" class="keys">{{ row.keys }}</span>
      </button>
    </template>
  </div>
</template>

<style scoped>
.list {
  @apply relative max-h-(--menu-room) snap-y snap-mandatory scroll-pt-1 overflow-y-auto;
}

.heading {
  @apply snap-start px-2 pt-2 pb-1 ink-text-caption text-ink-tertiary;
}

.row {
  @apply snap-start;
}

.row[aria-selected="true"] {
  @apply bg-line;
}

.glyph {
  @apply w-4 flex-none text-center ink-text-meta text-ink-tertiary;
}

.keys {
  @apply ml-auto ink-text-meta text-ink-tertiary;
}

.check {
  @apply ml-auto text-ink;
}
</style>
