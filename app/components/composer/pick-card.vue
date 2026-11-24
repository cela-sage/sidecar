<script lang="ts" setup>
import type { ElementPick } from "~~/shared/types/pick";

const { pick } = defineProps<{ pick: ElementPick }>();

const pairs = (record: Record<string, string>): string =>
  Object.entries(record)
    .map(([name, value]) => `${name} ${value}`)
    .join(" · ");

const rows = computed(() => [
  {
    name: "Element",
    value: `<${pick.tag}${pick.attributes.class ? ` class="${pick.attributes.class}"` : ""}>`,
    isMono: true,
  },
  { name: "Text", value: pick.text, isMono: false },
  { name: "Selector", value: pick.selector, isBoxed: true, isMono: true },
  { name: "Attributes", value: pairs(pick.attributes), isMono: true },
  { name: "Styles", value: pairs(pick.styles), isMono: true },
]);

const picture = computed(() => (pick.picture ? UploadedFiles.srcOf(pick.picture) : undefined));
</script>

<template>
  <UiSurface v-island-pop="'bottom left'" class="card" data-region="pick-card" pad="none" variant="raised">
    <p class="head">Goes with your message</p>
    <div class="picture">
      <img v-if="picture" alt="" :src="picture" />
    </div>
    <dl class="rows">
      <template v-for="row in rows" :key="row.name">
        <template v-if="row.value">
          <dt>{{ row.name }}</dt>
          <dd :data-boxed="!!row.isBoxed" :data-mono="row.isMono">{{ row.value }}</dd>
        </template>
      </template>
    </dl>
  </UiSurface>
</template>

<style scoped>
.card {
  @apply absolute bottom-full left-0 z-30 mb-2 flex w-90 max-w-[calc(100vw_-_32px)] flex-col gap-2.5 rounded-2xl p-3 shadow-lg;
}

.head {
  @apply m-0 typo-caption font-semibold text-muted;
}

.picture {
  @apply grid h-33 place-items-center overflow-hidden rounded-lg border border-border bg-canvas;
}

.picture img {
  @apply max-h-full max-w-full object-contain;
}

.rows {
  @apply m-0 grid grid-cols-[--spacing(18.5)_minmax(0,1fr)] gap-x-2.5 gap-y-2 typo-caption;
}

dt {
  @apply text-muted;
}

dd {
  @apply m-0 min-w-0 wrap-anywhere text-fg;
}

dd[data-mono="true"] {
  @apply font-mono;
}

dd[data-boxed="true"] {
  @apply justify-self-start rounded-md bg-sunken px-1.5 py-0.5;
}
</style>
