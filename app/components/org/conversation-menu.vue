<script lang="ts" setup>
import { MenuItem, MenuSeparator } from "@cela/design";
import { useConversationActions, type ConversationAction } from "~/composables/conversation/actions";
import type { ConversationTarget } from "~/stores/conversation-menu";

const conversationMenu = $conversationMenu();
const menu = useTemplateRef<{ openAt: (x: number, y: number) => void; close: () => void }>("menu");
const target = ref<ConversationTarget>();
const isRenaming = ref(false);

const actions = useConversationActions(
  () => target.value,
  () => (isRenaming.value = true),
);

const act = (close: () => void, action: ConversationAction): void => {
  if (action.id !== "rename") close();
  void action.run();
};

const rename = (title: string): void => {
  menu.value?.close();
  actions.rename(title);
};

watch(
  () => conversationMenu.asked,
  (asked) => {
    if (!asked) return;
    target.value = asked.target;
    isRenaming.value = false;
    menu.value?.openAt(asked.x, asked.y);
  },
);
</script>

<template>
  <ContextMenu ref="menu" data-region="org-conversation-menu" label="Conversation" width="w-68">
    <template #default="{ close }">
      <OrgDraft
        v-if="isRenaming && target"
        action="Rename"
        :initial="target.title"
        label="Rename the conversation"
        placeholder="The conversation's new title"
        tip="Rename, keeping its key · {enter}"
        @cancel="close()"
        @name="rename"
      />
      <template v-else>
        <div v-if="target" class="head">
          <span class="title">{{ actions.nameOf(target) }}</span>
          <span class="key mono-meta">{{ target.key }}</span>
        </div>
        <template v-for="(group, at) in actions.groups.value" :key="at">
          <MenuSeparator v-if="at" />
          <MenuItem
            v-for="action in group"
            :key="action.id"
            :danger="action.danger"
            :disabled="action.disabled"
            @click="act(close, action)"
          >
            {{ action.label }}
          </MenuItem>
        </template>
      </template>
    </template>
  </ContextMenu>
</template>

<style scoped>
.head {
  @apply flex min-w-0 flex-col gap-1 px-2 pt-2 pb-2;
}

.title {
  @apply truncate ink-text-caption font-medium text-ink;
}

.key {
  @apply text-ink-secondary normal-case;
}
</style>
