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

const place = (): void => {
  const row = raised ? rowOf(raised) : undefined;
  const room = list.value?.clientHeight ?? 0;
  emit("place", { room, top: row && list.value ? Math.max(0, row.offsetTop - list.value.scrollTop - 10) : 0 });
};

watch(
  () => raised,
  async (id) => {
    await nextTick();
    if (id) rowOf(id)?.scrollIntoView({ block: "nearest" });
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
  @apply relative max-h-[min(22.5rem,var(--menu-room,22.5rem))] overflow-y-auto;
}

.heading {
  @apply px-2 pt-2 pb-1 ink-text-caption text-ink-tertiary;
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
