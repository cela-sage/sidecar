<script lang="ts" setup>
const { isBusy } = defineProps<{ isBusy: boolean }>();

const usage = $usage();
const presence = $presence();
const forms = $commandForms();
const sc = useSidecar();
const popover = useTemplateRef<{ open: () => void }>("popover");

const CIRCUMFERENCE = 2 * Math.PI * 6;

const context = computed(() => usage.front?.context);
const line = computed(() => (context.value?.tokens ? usage.front?.line : undefined));
const percent = computed(() => {
  const tokens = context.value?.tokens ?? 0;
  return Math.round(line.value ? (tokens / line.value) * 100 : (context.value?.percent ?? 0));
});
const reading = computed(() =>
  line.value ? `${Usage.kilo(context.value?.tokens ?? 0)} / ${Usage.kilo(line.value)}` : `${percent.value}%`,
);
const dash = computed(() => `${((Math.min(percent.value, 100) / 100) * CIRCUMFERENCE).toFixed(1)} ${CIRCUMFERENCE}`);
const tip = computed(() => {
  if (!context.value?.tokens) return "Context";
  const held = `${Usage.kilo(context.value.tokens)} of ${Usage.kilo(context.value.window)} tokens`;
  return line.value ? `Context · ${held} · its line is ${Usage.kilo(line.value)}` : `Context · ${held}`;
});

watchEffect(() => {
  if (!popover.value || forms.contextAsked !== sc.sessionKey.value) return;
  forms.contextAsked = undefined;
  popover.value.open();
});
</script>

<template>
  <UiPopover v-if="usage.front" ref="popover" placement="top" width="w-80" :estimated-height="380">
    <template #trigger="{ open }">
      <button
        class="meter plain-button focusable"
        aria-haspopup="dialog"
        :aria-expanded="open"
        :aria-label="usage.isCompacting ? 'Context, compacting' : `Context, ${reading}`"
        :data-over="percent > 100 && !!line"
        :data-tip="tip"
        type="button"
      >
        <svg v-if="usage.isCompacting" class="spin spinner" viewBox="0 0 12 12" aria-hidden="true">
          <circle class="track" cx="6" cy="6" r="4.5" />
          <path class="arc" d="M6 1.5a4.5 4.5 0 0 1 4.5 4.5" />
        </svg>
        <svg v-else class="dial" viewBox="0 0 16 16" aria-hidden="true">
          <circle class="track" cx="8" cy="8" r="6" />
          <circle class="arc" cx="8" cy="8" r="6" :stroke-dasharray="dash" />
        </svg>
        <span :class="{ shimmer: usage.isCompacting }">{{ usage.isCompacting ? "Compacting" : reading }}</span>
      </button>
    </template>
    <template #default="{ close }">
      <ConversationOffline v-if="presence.isOffline" reason="Offline, so its context can't be read" />
      <ConversationContextPanel v-else :is-busy="isBusy" @done="close" />
    </template>
  </UiPopover>
</template>

<style scoped>
.meter {
  @apply inline-flex h-7 items-center gap-1.5 rounded-full border border-transparent bg-transparent pr-2.25 pl-1.75 typo-mono-meta font-medium whitespace-nowrap text-muted transition-colors duration-(--duration-fast) ease-out;
}

.meter[aria-expanded="true"] {
  @apply border-border-strong bg-sunken;
}

@media (hover: hover) and (pointer: fine) {
  .meter:hover {
    @apply bg-sunken text-fg;
  }
}

svg {
  @apply flex-none fill-none;
}

.dial {
  @apply size-3.5 -rotate-90;
}

.spin {
  @apply size-3;
}

.track {
  @apply stroke-border-strong;
  stroke-width: 2.2;
}

.arc {
  @apply stroke-fg;
  stroke-width: 2.2;
  stroke-linecap: round;
}

.meter[data-over="true"] .arc {
  @apply stroke-warning;
}

.spin .track,
.spin .arc {
  stroke-width: 1.75;
}
</style>
