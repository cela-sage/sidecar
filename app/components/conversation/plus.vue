<script lang="ts" setup>
import { MenuBack, MenuItem, Tooltip } from "@cela/design";
import type { MentionSign } from "~/utils/mentions";
import type { RulesTab } from "~/components/conversation/config/rules.vue";

const {
  mode,
  shelf,
  signs = [],
} = defineProps<{
  mode?: string;
  shelf?: HTMLElement;
  signs?: MentionSign[];
}>();

const emit = defineEmits<{ files: [files: File[]]; sign: [sign: MentionSign] }>();

const presence = $presence();
const panel = useTemplateRef<{ open: (tab: RulesTab) => void }>("panel");
const isOpen = defineModel<boolean>("open", { default: false });
const isMode = ref(false);

const modeName = computed(() => (mode ? SessionModes.nameOf(mode) : "Mode"));

watch(isOpen, (open) => {
  if (!open) isMode.value = false;
});

const close = (): void => {
  isOpen.value = false;
};

const openRules = (tab: RulesTab): void => {
  close();
  panel.value?.open(tab);
};
</script>

<template>
  <span class="host">
    <ConversationPermissions ref="panel" :mode="mode" />
    <ComposerPlus
      v-model:open="isOpen"
      :shelf="shelf"
      :signs="signs"
      @files="emit('files', $event)"
      @sign="emit('sign', $event)"
    >
      <template #more>
        <Tooltip label="Asleep, so the mode can't change" :open="presence.isOffline ? undefined : false">
          <MenuItem :disabled="presence.isOffline" icon="lock" opens @click="isMode = true">
            Mode
            <template #end>
              <span class="value">{{ modeName }}</span>
            </template>
          </MenuItem>
        </Tooltip>
      </template>
      <template v-if="isMode" #default>
        <ConversationConfigMode :current="mode" flat @done="close" @rules="openRules">
          <template #lead>
            <MenuBack @back="isMode = false" />
          </template>
        </ConversationConfigMode>
      </template>
    </ComposerPlus>
  </span>
</template>

<style scoped>
.host {
  @apply contents;
}

.value {
  @apply min-w-0 truncate ink-text-caption text-ink-secondary;
}
</style>
