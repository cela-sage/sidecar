<script lang="ts" setup>
const { isBusy } = defineProps<{ isBusy: boolean }>();
const emit = defineEmits<{ done: [] }>();

const sc = useSidecar();
const models = $models();
const usage = $usage();
const focus = ref("");

const key = computed(() => sc.sessionKey.value ?? "");
const breakdown = computed(() => usage.front?.breakdown);
const size = computed(() => usage.front?.context.window ?? 1);
const used = computed(() => usage.front?.context.tokens ?? 0);
const parts = computed(() =>
  (breakdown.value?.parts ?? []).map((part) => ({ ...part, width: `${(part.tokens / size.value) * 100}%` })),
);
const total = computed(() =>
  breakdown.value && used.value
    ? `${Usage.kilo(used.value)} of ${Usage.kilo(size.value)} · ${models.nameOf(breakdown.value.model)}`
    : "",
);
const free = computed(() => Math.max(0, size.value - used.value));
const line = computed(() => usage.front?.line);
const lineAt = computed(() => (line.value ? `${Math.min((line.value / size.value) * 100, 100)}%` : undefined));
const note = computed(() => {
  if (usage.isCompacting) return "Summarizing the conversation";
  if (isBusy) return "Claude is working. Compact once it stops.";
  if (focus.value.trim()) return "Compact keeps what you name here";
  if (line.value) return `The sidecar compacts it when a turn ends past ${Usage.kilo(line.value)}`;
  const at = breakdown.value?.autoCompactPercent;
  return at ? `Compacts by itself at ${at}%` : "";
});

const compact = (): void => {
  if (!isBusy) void usage.compact(key.value, focus.value);
};

onMounted(() => usage.read(key.value));
onBeforeUnmount(() => usage.release(key.value));

watch(
  () => usage.isCompacting,
  (now, before) => {
    if (before && !now) emit("done");
  },
);
</script>

<template>
  <div class="panel" role="dialog" aria-label="Context">
    <div class="head">
      <span class="title">Context</span>
      <span class="total">{{ total }}</span>
    </div>
    <p v-if="!breakdown" class="quiet">Reading the context</p>
    <template v-else>
      <div class="bar" aria-hidden="true">
        <span
          v-for="(part, at) in parts"
          :key="part.label"
          class="segment"
          :data-shade="at"
          :style="{ width: part.width }"
        />
        <span v-if="lineAt" class="line-mark" :style="{ left: lineAt }" />
      </div>
      <div class="rows">
        <div v-for="(part, at) in parts" :key="part.label" class="line">
          <span class="swatch" :data-shade="at" aria-hidden="true" />
          <span class="name">{{ part.label }}</span>
          <span class="size">{{ Usage.kilo(part.tokens) }}</span>
        </div>
        <div class="line" data-free="true">
          <span class="swatch" aria-hidden="true" />
          <span class="name">Free</span>
          <span class="size">{{ Usage.kilo(free) }}</span>
        </div>
      </div>
    </template>
    <label class="focus">
      <span class="focus-label mono-meta">Focus the summary on</span>
      <UiTextarea
        v-model="focus"
        auto-fit
        :disabled="usage.isCompacting"
        :max-rows="3"
        placeholder="What the summary should keep"
        :rows="1"
      />
    </label>
    <div class="foot">
      <span class="note" :class="{ shimmer: usage.isCompacting }">{{ note }}</span>
      <button
        v-if="!usage.isCompacting"
        class="compact plain-button focusable"
        :aria-disabled="isBusy"
        :data-tip="
          isBusy
            ? 'Compact · /compact, once Claude stops'
            : focus.trim()
              ? 'Compact · /compact with your focus'
              : 'Compact · /compact'
        "
        type="button"
        @click="compact"
      >
        Compact
      </button>
    </div>
  </div>
</template>

<style scoped>
.panel {
  @apply flex flex-col gap-3 p-3.5;
}

.head {
  @apply flex items-baseline justify-between gap-2;
}

.title {
  @apply ink-text-small font-medium;
}

.total {
  @apply ink-text-meta text-ink-secondary;
}

.quiet {
  @apply m-0 ink-text-caption text-ink-tertiary;
}

.bar {
  @apply relative flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-raised;
}

.line-mark {
  @apply absolute inset-y-0 w-px bg-ink-tertiary;
}

.segment {
  @apply flex-none;
}

.rows {
  @apply flex flex-col gap-1.5;
}

.line {
  @apply flex items-center gap-2 ink-text-caption;
}

.swatch {
  @apply size-2 flex-none rounded-xs;
}

.name {
  @apply flex-1 text-ink;
}

.size {
  @apply ink-text-meta text-ink-secondary;
}

.line[data-free="true"] .swatch {
  @apply box-border border border-line-strong bg-surface-raised;
}

.line[data-free="true"] .name {
  @apply text-ink-secondary;
}

[data-shade="0"] {
  @apply bg-fg/85;
}

[data-shade="1"] {
  @apply bg-fg/55;
}

[data-shade="2"] {
  @apply bg-fg/35;
}

[data-shade="3"] {
  @apply bg-fg/20;
}

.focus {
  @apply flex flex-col gap-1.5;
}

.focus-label {
  @apply text-ink-tertiary;
}

.foot {
  @apply flex items-center gap-2.5 border-t border-line pt-2.5;
}

.note {
  @apply min-w-0 flex-1 ink-text-caption leading-snug text-balance text-ink-secondary;
}

.compact {
  @apply h-7 flex-none cursor-pointer rounded-full border-0 bg-fg px-3.25 ink-text-caption font-medium text-on-invert transition-opacity duration-quick ease-out;
}

.compact[aria-disabled="true"] {
  @apply cursor-not-allowed border border-line bg-surface-raised text-ink-tertiary;
}
</style>
