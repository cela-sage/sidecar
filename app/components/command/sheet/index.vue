<script lang="ts" setup>
const sidecar = $sidecar();
const { forms } = $command();

const conversation = computed(() => (forms.sheetAsked?.key === sidecar.sessionKey ? forms.sheetAsked?.key : undefined));
const screen = computed(() => (conversation.value ? forms.sheetAsked?.screen : undefined));
watch(
  () => sidecar.sessionKey,
  (now) => {
    if (forms.sheetAsked?.key !== now) forms.sheetAsked = undefined;
  },
);

const close = (): void => {
  forms.sheetAsked = undefined;
  $composer().draft.focus();
};
</script>

<template>
  <template v-if="conversation">
    <CommandPlugin v-if="screen === 'plugin'" :conversation="conversation" @close="close" />
    <CommandMcp v-else-if="screen === 'mcp'" :conversation="conversation" @close="close" />
    <CommandHooks v-else-if="screen === 'hooks'" :conversation="conversation" @close="close" />
    <CommandWorkflows v-else-if="screen === 'workflows'" :conversation="conversation" @close="close" />
    <CommandTasks v-else-if="screen === 'tasks'" :conversation="conversation" @close="close" />
    <CommandFeedback v-else-if="screen === 'feedback'" :text="forms.sheetAsked?.text" @close="close" />
    <CommandResume
      v-else-if="screen === 'resume'"
      :conversation="conversation"
      :words="forms.sheetAsked?.text"
      @close="close"
    />
  </template>
</template>
