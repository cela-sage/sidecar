<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const {
  effort,
  hasHistory = false,
  isHeld = false,
  isPicked = false,
  isWaiting = false,
  model,
  scope,
} = defineProps<{
  effort?: string;
  hasHistory?: boolean;
  isHeld?: boolean;
  isPicked?: boolean;
  isWaiting?: boolean;
  model?: string;
  scope: string;
}>();

const sc = useSidecar();
const prompt = $prompt();
const models = $models();
const presence = $presence();
const forms = $commandForms();
const isOpen = ref(false);
const isTyped = ref(false);

const running = computed(() => (effort ? SessionModels.levelOn(effort, model) : undefined));
const note = computed(() => {
  if (isHeld) return "after this turn";
  return isWaiting ? "waiting" : running.value?.name;
});
const tip = computed(() => (presence.isOffline ? `${scope} is asleep, so this can't change` : `What ${scope} runs on`));

watchEffect(() => {
  if (!forms.pickAsked || forms.pickAsked !== sc.sessionKey.value) return;
  forms.pickAsked = undefined;
  isTyped.value = isOpen.value = !presence.isOffline;
});

// Asked for with /model, so leaving it gives the caret back to the prompt rather than to this button.
watch(isOpen, async (now) => {
  if (now || !isTyped.value) return;
  isTyped.value = false;
  await nextTick();
  prompt.focus();
});

const close = (): void => {
  isOpen.value = false;
  prompt.focus();
};

const pickModel = (id: string): void => {
  close();
  void prompt.pick(id);
};

const pickLevel = (level: string): void => {
  const key = sc.sessionKey.value;
  close();
  if (key && (isPicked || level !== running.value?.id))
    void prompt.run({ key, command: { name: "effort", args: level } });
};
</script>

<template>
  <Popover v-model:open="isOpen" align="end" label="Model and effort" placement="top" width="w-72">
    <template #trigger>
      <Tooltip :label="tip" :open="isOpen ? false : undefined">
        <button
          :aria-expanded="isOpen"
          class="pick plain-button focusable"
          data-region="model-pick"
          :disabled="presence.isOffline"
          type="button"
        >
          <span class="name">{{ model ? models.nameOf(model) : "Model" }}</span>
          <span v-if="note" class="note">{{ note }}</span>
          <Icon class="mark" name="chevronDown" :size="14" />
        </button>
      </Tooltip>
    </template>
    <ModelMenu
      :current="model"
      :effort="effort"
      :has-history="hasHistory"
      :scope="scope"
      @done="close"
      @level="pickLevel"
      @pick="pickModel"
    />
  </Popover>
</template>

<style scoped>
.pick {
  @apply flex h-7 min-w-0 items-center gap-1.5 rounded-md border-0 bg-transparent px-2 ink-text-small text-ink-secondary transition-colors duration-quick ease-out;
}

.pick:hover:not(:disabled),
.pick[aria-expanded="true"] {
  @apply bg-surface-raised text-ink;
}

.note,
.mark {
  @apply flex-none text-ink-tertiary;
}

.name {
  @apply min-w-0 truncate;
}

.mark {
  @apply -mr-0.5;
}
</style>
