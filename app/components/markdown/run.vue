<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { command } = defineProps<{ command: string }>();

const conversation = inject(ProseKeys.conversation, undefined);
const { presence } = $conversation();
const shell = $shell();
const toasts = $toasts();
const root = useTemplateRef<HTMLElement>("root");
const gate = useShellGate(() => command, root);

const tip = computed(() => {
  if (presence.isOffline) return "Wake this conversation up first";
  if (gate.warn.value) return `${gate.warn.value} A terminal's ! does not ask it, so this overrules it`;
  return `Opens a terminal here for ${command}, in this conversation's folder, and the model answers when it ends`;
});

// An inline command sits inside a sentence, which has no room for a line, so its failure stays a toast.
const run = async (): Promise<void> => {
  if (!conversation || presence.isOffline) return;
  const failure = await shell.run({ key: conversation, command });
  if (failure) toasts.show(withNextStep(failure, "Press Run again once the conversation is awake."), "destructive");
};
</script>

<template>
  <span ref="root" class="run">
    <Tooltip :label="tip">
      <IconButton :aria-disabled="presence.isOffline" icon="play" label="Run" size="sm" @click="run" />
    </Tooltip>
  </span>
</template>

<style scoped>
.run {
  @apply inline-flex;
}
</style>
