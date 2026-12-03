<script lang="ts" setup>
const { isBusy } = defineProps<{ isBusy: boolean }>();

const usage = $usage();
const presence = $presence();
const forms = $commandForms();
const sc = useSidecar();
const popover = useTemplateRef<{ open: () => void }>("popover");

const context = computed(() => usage.front?.context);
const line = computed(() => (context.value?.tokens ? usage.front?.line : undefined));
const percent = computed(() => {
  const tokens = context.value?.tokens ?? 0;
  return Math.round(line.value ? (tokens / line.value) * 100 : (context.value?.percent ?? 0));
});
const reading = computed(() =>
  line.value ? `${Usage.kilo(context.value?.tokens ?? 0)} / ${Usage.kilo(line.value)}` : `${percent.value}%`,
);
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
        :data-tip="tip"
        type="button"
      >
        <UsageContextDial
          :is-compacting="usage.isCompacting"
          :is-over="percent > 100 && !!line"
          :label="reading"
          :percent="percent"
        />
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
  @apply inline-flex h-7 items-center gap-1.5 rounded-full border border-transparent bg-transparent pr-2.25 pl-1.75 ink-text-meta font-medium whitespace-nowrap text-ink-secondary transition-colors duration-quick ease-out;
}

.meter[aria-expanded="true"] {
  @apply border-line-strong bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .meter:hover {
    @apply bg-surface-raised text-ink;
  }
}
</style>
