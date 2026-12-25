<script lang="ts" setup>
import { Button, Fold, IconButton, Tooltip } from "@cela/design";
import type { ContextPartKind } from "~~/shared/types/usage";
import { useContextFill } from "~/composables/conversation/context";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { conversation, isBusy, name } = defineProps<{ conversation: string; isBusy: boolean; name: string }>();
const emit = defineEmits<{ close: [] }>();

const usage = $usage();
const presence = $presence();
const fill = useContextFill();
const field = useTemplateRef<HTMLTextAreaElement>("field");
const focus = ref("");
const isReport = ref(false);
const isCompact = ref(false);
const pointed = ref<ContextPartKind>();

const breakdown = computed(() => usage.front?.breakdown);
const shareOf = (tokens: number): string => `${Math.min((tokens / (fill.value?.window ?? 1)) * 100, 100)}%`;
const parts = computed(() =>
  (breakdown.value?.parts ?? []).map((part) => ({ ...part, ...ContextLook.of(part), width: shareOf(part.tokens) })),
);
const compacts = computed(() => {
  const { line, window = 0 } = fill.value ?? {};
  const own = breakdown.value?.autoCompactPercent;
  if (line) return { at: line.tokens, says: `Sidecar compacts it when a turn ends past ${Usage.kilo(line.tokens)}` };
  return own ? { at: (own / 100) * window, says: `Compacts by itself at ${own}%` } : undefined;
});
const note = computed(() => {
  if (usage.isCompacting) return "Summarizing the conversation";
  if (isBusy) return `${name} is working, so compact once they stop`;
  return compacts.value?.says ?? "";
});

const waiting = computed(() => {
  if (presence.isOffline) return `Wake ${name} up to see what fills it`;
  return fill.value ? "Reading what fills it" : `Shows once ${name} answers`;
});

const close = (): void => emit("close");

const openCompact = async (): Promise<void> => {
  isCompact.value = !isCompact.value;
  await nextTick();
  if (isCompact.value) field.value?.focus();
};

const compact = (): void => {
  if (!isBusy) void usage.compact(conversation, focus.value);
};

onMounted(() => usage.read(conversation));
onBeforeUnmount(() => usage.release(conversation));
useShortcuts({}, { dismiss: close, layer: Layer.Surface });

watch(
  () => usage.isCompacting,
  (now) => {
    if (now) return;
    isCompact.value = false;
    focus.value = "";
  },
);
</script>

<template>
  <section aria-label="Context usage" class="card" data-region="context-usage">
    <header class="head">
      <span class="title">Context usage</span>
      <button
        v-if="parts.length"
        :aria-expanded="isReport"
        class="act plain-button focusable"
        type="button"
        @click="isReport = !isReport"
      >
        {{ isReport ? "Hide report" : "View report" }}
      </button>
      <button
        v-if="!presence.isOffline"
        :aria-expanded="isCompact"
        class="act plain-button focusable"
        type="button"
        @click="openCompact"
      >
        {{ isCompact ? "Cancel" : "Compact" }}
      </button>
      <Tooltip class="shut" kbd="esc" label="Close">
        <IconButton icon="minus" label="Close" size="sm" @click="close" />
      </Tooltip>
    </header>
    <Fold :open="isCompact">
      <div class="compact">
        <textarea
          ref="field"
          v-model="focus"
          aria-label="What the summary should keep"
          class="field"
          :disabled="usage.isCompacting"
          placeholder="What the summary should keep"
          rows="1"
        />
        <div class="foot">
          <span class="note">{{ note }}</span>
          <Button :disabled="isBusy || usage.isCompacting" size="sm" variant="primary" @click="compact">Compact</Button>
        </div>
      </div>
    </Fold>
    <p v-if="fill" class="figures">
      <span>{{ fill.percent }}% full</span>
      <span v-if="fill.tokens">{{ ContextLook.size(fill.tokens) }} / {{ Usage.kilo(fill.window) }} tokens</span>
    </p>
    <div v-if="fill" class="bar" :data-pointed="!!pointed">
      <span
        v-for="part in parts"
        :key="part.kind"
        class="segment"
        :data-lit="part.kind === pointed"
        :data-tint="part.tint"
        :style="{ width: part.width }"
        @mouseenter="pointed = part.kind"
        @mouseleave="pointed = undefined"
      />
      <span v-if="!parts.length" class="segment" data-tint="slate" :style="{ width: `${fill.percent}%` }" />
      <Tooltip v-if="compacts" class="line" :label="compacts.says" :style="{ left: shareOf(compacts.at) }">
        <span class="line-mark" />
      </Tooltip>
    </div>
    <p v-if="!parts.length" class="quiet">{{ waiting }}</p>
    <ul v-else class="parts">
      <li
        v-for="part in parts"
        :key="part.kind"
        class="part"
        @mouseenter="pointed = part.kind"
        @mouseleave="pointed = undefined"
      >
        <span class="swatch" :data-tint="part.tint" aria-hidden="true" />
        <span class="name">{{ part.label }}</span>
        <span class="size">{{ ContextLook.size(part.tokens) }}</span>
        <Fold v-if="part.items" class="items" :open="isReport">
          <p v-for="(item, at) in part.items" :key="at" class="item">
            <span class="name">{{ item.name }}</span>
            <span class="size">{{ ContextLook.size(item.tokens) }}</span>
          </p>
        </Fold>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.card {
  @apply mb-2 flex max-h-[50vh] flex-col overflow-hidden rounded-bubble bg-surface-raised [--ink-fill:var(--surface)];
}

.head {
  @apply flex h-11 flex-none items-center gap-3 pr-2 pl-4;
}

.title {
  @apply ink-text-small-strong;
}

.act {
  @apply border-0 bg-transparent p-0 ink-text-small text-ink-secondary transition-colors duration-quick ease-out;
}

.act:hover,
.act[aria-expanded="true"] {
  @apply text-ink;
}

.shut {
  @apply ml-auto;
}

.figures {
  @apply m-0 flex flex-none justify-between gap-3 px-4 pb-2 ink-text-small text-ink-secondary tabular-nums;
}

.bar {
  @apply relative mx-4 mb-2 flex h-1.5 flex-none gap-0.5 rounded-full bg-(--ink-fill);
}

.segment {
  @apply min-w-1 flex-none rounded-full bg-tint transition-opacity duration-quick ease-out;
}

.bar[data-pointed="true"] .segment:not([data-lit="true"]) {
  @apply opacity-30;
}

.bar > .line {
  @apply absolute -inset-y-1 w-2 -translate-x-1/2;
}

.line-mark {
  @apply mx-auto block h-full w-px bg-ink-tertiary;
}

.quiet {
  @apply m-0 px-4 pt-1 pb-3 ink-text-small text-ink-tertiary;
}

.parts {
  @apply m-0 min-h-0 list-none overflow-y-auto px-4 pt-1 pb-3;
}

.part {
  @apply flex flex-wrap items-center gap-x-2.5 py-1 ink-text-small;
}

.swatch {
  @apply size-2.5 flex-none rounded-xs bg-tint;
}

.name {
  @apply min-w-0 flex-1 truncate text-ink;
}

.size {
  @apply flex-none text-ink-secondary tabular-nums;
}

.items {
  @apply basis-full;
}

.item {
  @apply m-0 flex gap-2.5 py-0.5 pl-5 first:pt-1.5;
}

.item .name,
.item .size {
  @apply text-ink-tertiary;
}

.compact {
  @apply flex flex-col gap-2 px-4 pb-3;
}

.foot {
  @apply flex items-center gap-2.5;
}

.note {
  @apply min-w-0 flex-1 ink-text-caption text-ink-secondary;
}

.field {
  @apply m-0 box-border field-sizing-content max-h-19 min-h-8 w-full resize-none rounded-lg border-0 bg-surface px-3 py-1.5 ink-text-small text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:text-ink-disabled;
}
</style>
