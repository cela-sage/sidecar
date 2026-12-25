<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { Talk } from "~/composables/conversation/talk";

const { name, shelf, talk } = defineProps<{
  name: string;
  /** Where the list stands inside the prompt. */
  shelf?: HTMLElement;
  talk: Talk;
}>();

const isOpen = defineModel<boolean>("open", { default: false });

const sidecar = $sidecar();
const { choice } = $conversation();
const { draft } = $composer();
const { list } = $command();
const models = $models();
const toggle = useTemplateRef<HTMLElement>("toggle");
const { effort, isDropped, isPicked, isWaiting, model } = useModelPick(talk);

const key = computed(() => talk.key.value);
const isAsleep = computed(() => isOffline(sidecar.sessions, key.value));
const running = computed(() => (effort.value ? SessionModels.levelOn(effort.value, model.value) : undefined));
const note = computed(() => {
  if (choice.waiting[key.value]) return "after this turn";
  return isWaiting.value ? "waiting" : running.value?.name;
});
const tip = computed(() => (isAsleep.value ? `${name} is asleep, so this can't change` : `What ${name} runs on`));

const close = (): void => {
  isOpen.value = false;
  draft.focus();
};

const pickModel = (id: string): void => {
  close();
  void choice.setModel({ key: key.value, model: id });
};

const pickLevel = (level: string): void => {
  close();
  if (isPicked.value || level !== running.value?.id)
    void list.run({ key: key.value, command: { name: "effort", args: level } });
};

// A Stop drops what Claude Code had queued, a pick included, so a pick still missing once the conversation is idle goes once more.
watch(isDropped, (dropped) => {
  if (dropped) void choice.resendModel(key.value);
});
onClickOutside(
  () => shelf,
  () => (isOpen.value = false),
  { ignore: [toggle] },
);
useShortcuts({}, { dismiss: close, layer: Layer.Overlay, when: isOpen });
</script>

<template>
  <span ref="toggle" class="host">
    <Tooltip v-if="model || talk.live.isReplayed.value" :label="tip" :open="isOpen ? false : undefined">
      <button
        :aria-expanded="isOpen"
        class="prompt-pick plain-button focusable"
        data-region="model-pick"
        :disabled="isAsleep"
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
        :has-history="!!talk.live.stream.value.length"
        :scope="name"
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
