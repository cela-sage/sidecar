<script lang="ts" setup>
import { Icon, MenuBack, MenuField, MenuHead, MenuItem, MenuList, Tooltip } from "@cela/design";
import { FaceIcon, PROJECT_ICONS } from "~~/shared/utils/project";

const { hasBack = false, icon } = defineProps<{ hasBack?: boolean; icon?: string }>();
const emit = defineEmits<{ back: []; draw: [told: string]; pick: [icon: string] }>();

const COLUMNS = 6;
const MOVES: Record<string, number> = { ArrowDown: COLUMNS, ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS };

const query = ref("");
const grid = useTemplateRef<HTMLElement>("grid");

const spacedOf = (name: string): string => name.replace(/([A-Z0-9])/g, " $1").toLowerCase();
// The ones that only work a control, such as an arrow, are found by their name and never offered.
const words = computed(() => query.value.trim());
const icons = computed(() => {
  const asked = words.value.toLowerCase();
  const names = asked ? NameIcon.names().filter((name) => spacedOf(name).includes(asked)) : PROJECT_ICONS;
  const own = icon && !asked && FaceIcon.isDrawn(icon) ? [{ label: "Drawn for it", name: icon }] : [];
  return [...own, ...names.map((name) => ({ label: capital(spacedOf(name)), name }))];
});

const enter = (): void => {
  const [first] = icons.value;
  if (first) emit("pick", first.name);
  else if (words.value) emit("draw", words.value);
};

// The menu steps through its rows, so the arrows move by a row or a column only while they stay in the grid.
const step = (event: KeyboardEvent): void => {
  const tiles = [...(grid.value?.querySelectorAll<HTMLElement>("button") ?? [])];
  const by = MOVES[event.key];
  const next = by && tiles[tiles.findIndex((one) => one === event.target) + by];
  if (!next) return;
  event.preventDefault();
  event.stopPropagation();
  next.focus();
};
</script>

<template>
  <MenuList label="Icon" :rows="9">
    <component :is="hasBack ? MenuBack : MenuHead" @back="emit('back')">
      <MenuField
        v-model="query"
        label="Find an icon, or say what to draw"
        placeholder="Find or draw an icon"
        @enter="enter"
      />
    </component>
    <slot v-if="!words" />
    <MenuItem v-if="!words" :checked="!icon" radio @click="emit('pick', '')">From its name</MenuItem>
    <div v-if="icons.length" ref="grid" class="grid" role="group" aria-label="Icons" @keydown="step">
      <Tooltip v-for="one in icons" :key="one.name" :label="one.label">
        <button
          class="ink-menu__item tile"
          :aria-checked="icon === one.name"
          :aria-label="one.label"
          role="menuitemradio"
          tabindex="-1"
          type="button"
          @click="emit('pick', one.name)"
        >
          <Icon :name="one.name" :size="20" />
        </button>
      </Tooltip>
    </div>
    <MenuItem v-if="words" @click="emit('draw', words)">Draw “{{ words }}”</MenuItem>
  </MenuList>
</template>

<style scoped>
.grid {
  @apply grid grid-cols-6 gap-0.5 pt-1;
}

.tile {
  @apply aspect-square justify-center p-0;
}

.tile[aria-checked="true"] {
  @apply bg-line;
}

.tile :deep(svg) {
  @apply text-ink-secondary;
}

.tile[aria-checked="true"] :deep(svg) {
  @apply text-ink;
}
</style>
