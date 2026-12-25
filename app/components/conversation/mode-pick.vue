<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { Talk } from "~/composables/conversation/talk";
import type { RulesTab } from "~/components/conversation/config/rules.vue";

const { name, shelf, talk } = defineProps<{
  name: string;
  /** Where the list stands inside the prompt. */
  shelf?: HTMLElement;
  talk: Talk;
}>();

const isOpen = defineModel<boolean>("open", { default: false });

const sidecar = $sidecar();
const { draft } = $composer();
const mode = useModePick(talk);
const toggle = useTemplateRef<HTMLElement>("toggle");
const panel = useTemplateRef<{ open: (tab: RulesTab) => void }>("panel");

const key = computed(() => talk.key.value);
const isAsleep = computed(() => isOffline(sidecar.sessions, key.value));
const tip = computed(() => (isAsleep.value ? `${name} is asleep, so this can't change` : `What ${name} asks first`));

const close = (): void => {
  isOpen.value = false;
  draft.focus();
};

const openRules = (tab: RulesTab): void => {
  isOpen.value = false;
  panel.value?.open(tab);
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
    <ConversationPermissions ref="panel" :conversation="key" :mode="mode" />
    <Tooltip v-if="mode" :label="tip" :open="isOpen ? false : undefined">
      <button
        :aria-expanded="isOpen"
        class="prompt-pick plain-button focusable"
        data-region="mode-pick"
        :disabled="isAsleep"
        type="button"
        @click="isOpen = !isOpen"
      >
        <span class="name">{{ SessionModes.nameOf(mode) }}</span>
        <Icon class="mark" name="chevronDown" :size="14" />
      </button>
    </Tooltip>
    <ComposerShelf :open="isOpen" :to="shelf">
      <ConversationConfigMode :conversation="key" :current="mode" @done="close" @rules="openRules" />
    </ComposerShelf>
  </span>
</template>

<style scoped>
.host {
  @apply flex min-w-0;
}

.name {
  @apply min-w-0 truncate;
}

.mark {
  @apply -mr-0.5 flex-none text-ink-tertiary;
}
</style>
