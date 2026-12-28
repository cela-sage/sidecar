<script lang="ts" setup>
import { Button, Fold, Tooltip } from "@cela/design";
import type { ContextPartKind } from "~~/shared/types/usage";
import { useContextFill } from "~/composables/conversation/context";

const { conversation, isBusy, name } = defineProps<{ conversation: string; isBusy: boolean; name: string }>();
const emit = defineEmits<{ close: [] }>();

const sidecar = $sidecar();
const usage = $usage();
const { busy } = $conversation();
const fill = useContextFill(() => conversation);
const field = useTemplateRef<HTMLTextAreaElement>("field");
const focus = ref("");
const isReport = ref(false);
const isCompact = ref(false);
const pointed = ref<ContextPartKind>();

const isAsleep = computed(() => isOffline(sidecar.sessions, conversation));
const own = computed(() => usage.of(conversation));
const isCompacting = computed(() => !!busy.keys[conversation]?.compacting);
const breakdown = computed(() => own.value?.breakdown);
const shareOf = (tokens: number): string => `${Math.min((tokens / (fill.value?.window ?? 1)) * 100, 100)}%`;
const parts = computed(() =>
  (breakdown.value?.parts ?? []).map((part) => ({ ...part, ...ContextLook.of(part), width: shareOf(part.tokens) })),
);
const ticks = computed(() => {
  const { line, window = 0 } = fill.value ?? {};
  const own = breakdown.value?.autoCompactPercent;
  if (line)
    return [
      { at: line.soft, says: `Compacts when a turn ends past ${Count.whole(line.soft)}` },
      { at: line.hard, says: `Compacts at ${Count.whole(line.hard)}, even in the middle of a turn` },
    ];
  return own ? [{ at: (own / 100) * window, says: `Compacts by itself at ${own}%` }] : [];
});
const note = computed(() => {
  if (isCompacting.value) return "Summarizing the conversation";
  if (isBusy) return `${name} is working, so compact once they stop`;
  return ticks.value[0]?.says ?? "";
});

const waiting = computed(() => {
  if (isAsleep.value) return `Wake ${name} up to see what fills it`;
  return fill.value ? "Reading what fills it" : `Shows once ${name} answers`;
});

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

watch(isCompacting, (now) => {
  if (now) return;
  isCompact.value = false;
  focus.value = "";
});
</script>

<template>
  <ComposerPanel
    data-region="context-usage"
    title="Context usage"
    toggle="[data-region='context-ring']"
    @close="emit('close')"
  >
    <template #acts>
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
        v-if="!isAsleep"
        :aria-expanded="isCompact"
        class="act plain-button focusable"
        type="button"
        @click="openCompact"
      >
        {{ isCompact ? "Cancel" : "Compact" }}
      </button>
    </template>
    <Fold :open="isCompact">
      <div class="compact">
        <textarea
          ref="field"
          v-model="focus"
          aria-label="What the summary should keep"
          class="field"
          :disabled="isCompacting"
          placeholder="What the summary should keep"
          rows="1"
        />
        <div class="foot">
          <span class="note">{{ note }}</span>
          <Button :disabled="isBusy || isCompacting" size="sm" variant="primary" @click="compact">Compact</Button>
        </div>
      </div>
    </Fold>
    <p v-if="fill" class="figures">
      <span>{{ fill.percent }}% full</span>
      <span v-if="fill.tokens">{{ ContextLook.size(fill.tokens) }} / {{ Count.whole(fill.window) }} tokens</span>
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
      <Tooltip v-for="{ at, says } in ticks" :key="at" class="line" :label="says" :style="{ left: shareOf(at) }">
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
  </ComposerPanel>
</template>

<style scoped>
.act {
  @apply border-0 bg-transparent p-0 ink-text-small text-ink-secondary transition-colors duration-quick ease-out;
}

.act:hover,
.act[aria-expanded="true"] {
  @apply text-ink;
}

.figures {
  @apply m-0 flex flex-none justify-between gap-3 px-2 pb-2 ink-text-small text-ink-secondary tabular-nums;
}

.bar {
  @apply relative mx-2 mb-2 flex h-1.5 flex-none gap-0.5 rounded-full bg-ink/12;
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
  @apply m-0 px-2 pt-1 pb-2 ink-text-small text-ink-tertiary;
}

.parts {
  @apply m-0 min-h-0 scrollbar-thin list-none overflow-y-auto px-2 pt-1 pb-2;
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
  @apply flex flex-col gap-2 px-2 pb-3;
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
