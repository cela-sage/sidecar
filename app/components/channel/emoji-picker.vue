<script lang="ts" setup>
import { Icon, Tooltip, type IconName } from "@cela/design";
import type { Gemoji } from "gemoji";
import { EmojiGroups } from "~/utils/emoji-groups";

interface Section {
  id: string;
  label: string;
  emoji: Gemoji[];
}

const MARGIN = 8;

const ICONS: Record<string, IconName> = {
  frequent: "clock",
  people: "user",
  nature: "leaf",
  food: "coffee",
  travel: "plane",
  objects: "lightbulb",
  symbols: "heart",
  flags: "flag",
};

const { anchor } = defineProps<{ anchor: HTMLElement }>();
const emit = defineEmits<{ close: []; pick: [emoji: string] }>();

const channel = $channel();
const query = ref("");
const hovered = ref<Gemoji>();
const active = ref("frequent");
const body = useTemplateRef<HTMLElement>("body");
const input = useTemplateRef<HTMLInputElement>("input");

const tabs = EmojiGroups.tabs();
const sections = computed<Section[]>(() => {
  if (query.value.trim()) return [{ id: "results", label: "Search results", emoji: EmojiGroups.search(query.value) }];
  return [{ id: "frequent", label: "Frequently used", emoji: EmojiGroups.frequent(channel.used) }, ...tabs];
});
const strip = computed(() => [{ id: "frequent", label: "Frequently used" }, ...tabs]);

const jump = async (id: string): Promise<void> => {
  query.value = "";
  await nextTick();
  const section = body.value?.querySelector<HTMLElement>(`[data-section="${id}"]`);
  if (section) body.value?.scrollTo({ top: section.offsetTop });
  active.value = id;
};

const follow = (): void => {
  const top = body.value?.scrollTop ?? 0;
  const seen = [...(body.value?.querySelectorAll<HTMLElement>("[data-section]") ?? [])].filter(
    (one) => one.offsetTop <= top + MARGIN,
  );
  active.value = seen.at(-1)?.dataset.section ?? "frequent";
};

const choose = (emoji: string): void => emit("pick", emoji);

const first = (): void => {
  const hit = sections.value[0]?.emoji[0];
  if (query.value.trim() && hit) choose(hit.emoji);
};

// Ink places it beside its anchor and closes it on Escape or a press outside, so the picker only focuses its search.
onMounted(() => input.value?.focus());
</script>

<template>
  <Popover
    align="end"
    :anchor="anchor"
    label="Emoji picker"
    :offset="6"
    :open="true"
    placement="top"
    width="w-82"
    @update:open="(open) => !open && emit('close')"
  >
    <div class="picker">
      <div class="search">
        <label class="field">
          <Icon name="search" :size="14" />
          <input
            ref="input"
            v-model="query"
            aria-label="Search all emoji"
            autocomplete="off"
            placeholder="Search all emoji"
            spellcheck="false"
            type="text"
            @keydown.enter.prevent="first"
          />
        </label>
      </div>
      <div class="tabs" role="tablist" aria-label="Categories">
        <Tooltip v-for="one in strip" :key="one.id" :label="one.label">
          <button
            class="tab focusable"
            :aria-label="one.label"
            :aria-selected="!query.trim() && active === one.id"
            role="tab"
            type="button"
            @click="jump(one.id)"
          >
            <Icon :name="ICONS[one.id] ?? 'user'" :size="14" />
          </button>
        </Tooltip>
      </div>
      <div ref="body" class="body" @scroll.passive="follow">
        <section v-for="one in sections" :key="one.id" class="section" :data-section="one.id">
          <h3 class="title">{{ one.label }}</h3>
          <div v-if="one.emoji.length" class="grid">
            <button
              v-for="cell in one.emoji"
              :key="cell.emoji"
              class="cell focusable"
              :aria-label="`:${cell.names[0]}:`"
              type="button"
              @blur="hovered = undefined"
              @click="choose(cell.emoji)"
              @focus="hovered = cell"
              @mouseenter="hovered = cell"
            >
              {{ cell.emoji }}
            </button>
          </div>
          <p v-else class="none">No emoji matches {{ query.trim() }}</p>
        </section>
      </div>
      <div class="footer">
        <template v-if="hovered">
          <span class="big">{{ hovered.emoji }}</span>
          <span class="code">:{{ hovered.names[0] }}:</span>
        </template>
        <span v-else class="hint">Pick an emoji to react with</span>
      </div>
    </div>
  </Popover>
</template>

<style scoped>
.picker {
  @apply flex flex-col overflow-hidden;
}

.search {
  @apply px-2.5 pt-2.5 pb-2;
}

.field {
  @apply flex h-8 items-center gap-2 rounded-full border-0 bg-surface px-2.5 text-ink-secondary;
  box-shadow: 0 0 0 3px color-mix(in oklch, var(--invert) 16%, transparent);
}

.field input {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body text-ink outline-none placeholder:text-ink-tertiary;
}

.tabs {
  @apply flex justify-between border-b border-line px-2.5 pb-1.5 text-ink-secondary;
}

.tab {
  @apply flex h-7 w-7.5 items-center justify-center rounded-full border-0 bg-transparent p-0 text-inherit;
}

.tab[aria-selected="true"] {
  @apply bg-line text-ink;
}

@media (hover: hover) and (pointer: fine) {
  .tab:hover {
    @apply bg-line text-ink;
  }
}

.body {
  @apply relative h-47 overflow-y-auto overscroll-contain px-2 pt-0.5;
}

.title {
  @apply m-0 px-1 pt-1.75 pb-1 ink-text-caption font-medium text-ink-secondary;
}

.grid {
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 1fr));
  @apply gap-y-0.5;
}

.cell {
  @apply flex h-8 w-full items-center justify-center rounded-lg border-0 bg-transparent p-0 text-xl leading-none;
}

@media (hover: hover) and (pointer: fine) {
  .cell:hover {
    @apply bg-line;
  }
}

.cell:focus-visible {
  @apply bg-line;
}

.none {
  @apply m-0 px-1 py-4 ink-text-caption text-ink-secondary;
}

.footer {
  @apply flex h-12 items-center gap-2.5 border-t border-line bg-surface px-3;
}

.big {
  @apply text-3xl leading-none;
}

.code {
  @apply min-w-0 flex-1 truncate ink-text-body font-medium text-ink;
}

.hint {
  @apply ink-text-caption text-ink-secondary;
}
</style>
