<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const {
  effort,
  hasHistory = false,
  isHeld = false,
  isLoading = false,
  isPicked = false,
  isWaiting = false,
  model,
  scope,
  shelf,
} = defineProps<{
  effort?: string;
  hasHistory?: boolean;
  isHeld?: boolean;
  isLoading?: boolean;
  isPicked?: boolean;
  isWaiting?: boolean;
  model?: string;
  scope: string;
  /** Where the list stands inside the prompt. */
  shelf?: HTMLElement;
}>();

const isOpen = defineModel<boolean>("open", { default: false });

const sc = useSidecar();
const prompt = $prompt();
const models = $models();
const presence = $presence();
const forms = $commandForms();
const toggle = useTemplateRef<HTMLElement>("toggle");

const running = computed(() => (effort ? SessionModels.levelOn(effort, model) : undefined));
const note = computed(() => {
  if (isHeld) return "after this turn";
  return isWaiting ? "waiting" : running.value?.name;
});
const tip = computed(() => (presence.isOffline ? `${scope} is asleep, so this can't change` : `What ${scope} runs on`));

watchEffect(() => {
  if (!forms.pickAsked || forms.pickAsked !== sc.sessionKey.value) return;
  forms.pickAsked = undefined;
  isOpen.value = !presence.isOffline;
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

onClickOutside(
  () => shelf,
  () => (isOpen.value = false),
  { ignore: [toggle] },
);
useShortcuts({}, { dismiss: close, layer: Layer.Overlay, when: isOpen });
</script>

<template>
  <span ref="toggle" class="host">
    <Tooltip v-if="model || !isLoading" :label="tip" :open="isOpen ? false : undefined">
      <button
        :aria-expanded="isOpen"
        class="pick plain-button focusable"
        data-region="model-pick"
        :disabled="presence.isOffline"
        type="button"
        @click="isOpen = !isOpen"
      >
        <span class="name">{{ model ? models.nameOf(model) : "Model" }}</span>
        <span v-if="note" class="note">{{ note }}</span>
        <Icon class="mark" name="chevronDown" :size="14" />
      </button>
    </Tooltip>
    <ComposerShelf :open="isOpen" :to="shelf">
      <ModelMenu
        :current="model"
        :effort="effort"
        :has-history="hasHistory"
        :scope="scope"
        @done="close"
        @level="pickLevel"
        @pick="pickModel"
      />
    </ComposerShelf>
  </span>
</template>

<style scoped>
.host {
  @apply flex min-w-0;
}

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
