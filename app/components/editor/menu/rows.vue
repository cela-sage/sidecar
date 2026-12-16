<script lang="ts" setup>
import { ICONS, MenuItem, MenuLabel, MenuList, type IconName } from "@cela/design";
import type { ComponentPublicInstance } from "vue";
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

const menu = useTemplateRef<ComponentPublicInstance>("menu");
const list = computed((): HTMLElement | undefined => menu.value?.$el);

const isIcon = (name: string): name is IconName => Object.hasOwn(ICONS, name);

const sections = computed(() => {
  if (title) return [{ heading: title, rows }];
  const grouped = new Map<string, EditorRow[]>();
  for (const row of rows) grouped.set(row.group, [...(grouped.get(row.group) ?? []), row]);
  return [...grouped].map(([heading, held]) => ({ heading, rows: held }));
});

const raiseAt = (at: number): void => {
  const row = sections.value.flatMap((section) => section.rows)[at];
  if (row && row.id !== raised) emit("raise", row);
};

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
  if (!box) return;
  const height = box.scrollHeight + box.offsetHeight - box.clientHeight;
  emit("place", { height, row: raised ? rowOf(raised) : undefined });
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
  <MenuList ref="menu" :autofocus="false" class="list scrollbar-none" :label="label" @point="raiseAt">
    <template v-for="section in sections" :key="section.heading">
      <MenuLabel class="heading">{{ section.heading }}</MenuLabel>
      <MenuItem
        v-for="row in section.rows"
        :key="row.id"
        :checked="current ? EditorMenu.isKind(row, current) : undefined"
        class="row"
        :current="row.id === raised"
        :data-row="row.id"
        :icon="isIcon(row.icon) ? row.icon : undefined"
        :kbd="hasKeys ? row.keys : undefined"
        :radio="!!current"
        @click="emit('pick', row)"
        @mousedown.prevent
      >
        {{ row.label }}
      </MenuItem>
    </template>
  </MenuList>
</template>

<style scoped>
.list {
  @apply relative top-auto max-h-(--menu-room) snap-y snap-mandatory scroll-pt-1 overflow-y-auto;
}

.heading,
.row {
  @apply flex-none snap-start;
}
</style>
