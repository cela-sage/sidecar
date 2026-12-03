<script lang="ts" setup>
const {
  current,
  effort,
  hasHistory = false,
  isHeld = false,
  isPicked = false,
  isResent = false,
  isWaiting = false,
} = defineProps<{
  current?: string;
  effort?: string;
  hasHistory?: boolean;
  isHeld?: boolean;
  isPicked?: boolean;
  isResent?: boolean;
  isWaiting?: boolean;
}>();

const sc = useSidecar();
const models = $models();
const prompt = $prompt();
const presence = $presence();
const forms = $commandForms();
const picker = useTemplateRef<{ open: () => void; running?: { id: string } }>("picker");

const note = computed(() => {
  if (isHeld) return "after this turn";
  return isWaiting ? "waiting" : undefined;
});
const tip = computed(() => {
  if (isHeld && current) return `Switches to ${models.nameOf(current)} when this turn ends`;
  if (isWaiting && current) {
    const name = models.nameOf(current);
    return isResent
      ? `The first pick of ${name} did not land, so it was sent again and has not landed yet`
      : `The switch to ${name} has not landed yet`;
  }
  return "Model and effort for this session · /model, /effort";
});

watchEffect(() => {
  if (!picker.value || forms.pickAsked !== sc.sessionKey.value) return;
  forms.pickAsked = undefined;
  picker.value.open();
});

defineExpose({ open: (): void => picker.value?.open() });

const pickLevel = (level: string): void => {
  if ((isPicked || level !== picker.value?.running?.id) && sc.sessionKey.value)
    void prompt.run({ key: sc.sessionKey.value, command: { name: "effort", args: level } });
};
</script>

<template>
  <ModelPicker
    ref="picker"
    :current="current"
    :effort="effort"
    :has-history="hasHistory"
    :is-waiting="isWaiting || isHeld"
    :note="note"
    :offline="presence.isOffline ? `Offline, so it can't change model or effort` : undefined"
    scope="this session"
    :tip="tip"
    @level="pickLevel"
    @pick="prompt.pick"
  >
    <template #trigger><span class="anchor" aria-hidden="true" /></template>
  </ModelPicker>
</template>

<style scoped>
.anchor {
  @apply block size-0;
}
</style>
