<script lang="ts" setup>
const sc = useSidecar();
const forms = $commandForms();

const conversation = computed(() =>
  forms.sheetAsked?.key === sc.sessionKey.value ? forms.sheetAsked?.key : undefined,
);
const screen = computed(() => (conversation.value ? forms.sheetAsked?.screen : undefined));
watch(sc.sessionKey, (now) => {
  if (forms.sheetAsked?.key !== now) forms.sheetAsked = undefined;
});

const close = (): void => {
  forms.sheetAsked = undefined;
  $prompt().focus();
};
</script>

<template>
  <template v-if="conversation">
    <ConversationSheetPlugin v-if="screen === 'plugin'" :conversation="conversation" @close="close" />
    <ConversationSheetMcp v-else-if="screen === 'mcp'" :conversation="conversation" @close="close" />
    <ConversationSheetHooks v-else-if="screen === 'hooks'" :conversation="conversation" @close="close" />
    <ConversationSheetWorkflows v-else-if="screen === 'workflows'" :conversation="conversation" @close="close" />
    <ConversationSheetTasks v-else-if="screen === 'tasks'" :conversation="conversation" @close="close" />
    <ConversationSheetFeedback v-else-if="screen === 'feedback'" :text="forms.sheetAsked?.text" @close="close" />
    <ConversationSheetResume
      v-else-if="screen === 'resume'"
      :conversation="conversation"
      :words="forms.sheetAsked?.text"
      @close="close"
    />
  </template>
</template>
