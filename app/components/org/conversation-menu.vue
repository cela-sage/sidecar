<script lang="ts" setup>
import { MenuItem, MenuList, MenuSeparator } from "@cela/design";
import { useConversationActions, type ConversationAction } from "~/composables/conversation/actions";
import type { ConversationTarget } from "~/stores/conversation-menu";

const conversationMenu = $conversationMenu();
const { isOpen, point, openAt } = useMenuAt();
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
  isOpen.value = false;
  actions.rename(title);
};

watch(isOpen, (open) => !open && conversationMenu.closed());

watch(
  () => conversationMenu.asked,
  (asked) => {
    if (!asked) return;
    target.value = asked.target;
    isRenaming.value = false;
    openAt(asked.x, asked.y);
  },
);
</script>

<template>
  <Popover v-model:open="isOpen" align="start" :at="point" :offset="0" width="w-68">
    <template #default="{ close }">
      <MenuList data-region="org-conversation-menu" label="Conversation">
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
      </MenuList>
    </template>
  </Popover>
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
