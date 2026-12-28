<script lang="ts" setup>
import type { AgentTalk } from "~/composables/conversation/talk";
import type { RulesTab } from "~/components/conversation/config/rules.vue";

const { name, shelf, talk } = defineProps<{ name: string; shelf?: HTMLElement; talk: AgentTalk }>();

const isOpen = defineModel<boolean>("open", { default: false });

const mode = useModePick(() => talk);
const panel = useTemplateRef<{ open: (tab: RulesTab) => void }>("panel");

const key = computed(() => talk.key.value);

const openRules = (tab: RulesTab): void => {
  isOpen.value = false;
  panel.value?.open(tab);
};
</script>

<template>
  <span class="host">
    <ConversationPermissions ref="panel" :conversation="key" :mode="mode" />
    <ComposerDropdown
      v-model:open="isOpen"
      :conversation="key"
      :is-ready="!!mode"
      :name="name"
      region="mode-pick"
      :shelf="shelf"
      :tip="`What ${name} asks first`"
    >
      {{ mode && SessionModes.nameOf(mode) }}
      <template #list="{ close }">
        <ConversationConfigMode :conversation="key" :current="mode" @done="close" @rules="openRules" />
      </template>
    </ComposerDropdown>
  </span>
</template>

<style scoped>
.host {
  @apply flex min-w-0;
}
</style>
