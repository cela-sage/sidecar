<script lang="ts" setup>
import { MenuList } from "@cela/design";
import { useConversationActions, type ConversationAction } from "~/composables/conversation/actions";
import type { ConversationTarget } from "~/stores/conversation/menu";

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
          :initial="actions.called.value"
          label="Rename"
          placeholder="New name"
          tip="{enter}"
          @cancel="close()"
          @name="rename"
        />
        <template v-else>
          <ConversationHeadWho v-if="target" :conversation="target.key" />
          <ConversationHeadActions :groups="actions.groups.value" @act="act(close, $event)" />
        </template>
      </MenuList>
    </template>
  </Popover>
</template>
