<script lang="ts" setup>
import { Play } from "@lucide/vue";

const { command } = defineProps<{ command: string }>();

const conversation = inject(ProseKeys.conversation, undefined);
const presence = $presence();
const shell = $shell();
const root = useTemplateRef<HTMLElement>("root");
const gate = useShellGate(() => command, root);

const tip = computed(() => {
  if (presence.isOffline) return "Resume this conversation first";
  if (gate.warn.value) return `${gate.warn.value} A terminal's ! does not ask it, so this overrules it`;
  return `Opens a terminal here for ${command}, in this conversation's folder, and the model answers when it ends`;
});

const run = (): void => {
  if (conversation && !presence.isOffline) void shell.run({ key: conversation, command });
};
</script>

<template>
  <span ref="root" class="run">
    <UiIconButton
      :aria-disabled="presence.isOffline"
      aria-label="Run"
      :data-tip="tip"
      :icon="Play"
      size="xs"
      @click="run"
    />
  </span>
</template>

<style scoped>
.run {
  @apply inline-flex;
}
</style>
