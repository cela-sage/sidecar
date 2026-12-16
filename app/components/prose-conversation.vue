<script lang="ts" setup>
import { type Agent, Tag } from "@cela/design";

const { conversation } = defineProps<{ conversation: string }>();

const sc = useSidecar();
const conversationMenu = $conversationMenu();
const tree = useOrgTree();

const place = computed(() => Org.placeOf(tree.value, conversation));
const agent = computed((): Agent | undefined => {
  const row = place.value?.row;
  return row?.agent ? faceOf({ name: row.agent.name, role: row.role }) : undefined;
});

const isPeeking = ref(false);

const open = (): void => {
  isPeeking.value = false;
  if (sc.sessionKey.value === conversation) return;
  sc.sessionKey.value = conversation;
  void navigateTo(`/c/${conversation}`, { replace: true });
};

const menuFor = (event: MouseEvent): void => {
  const row = place.value?.row;
  isPeeking.value = false;
  if (row) conversationMenu.openFor(event, { key: row.key, title: row.title });
};
</script>

<template>
  <MentionPeek v-if="place" v-model:open="isPeeking" :lights="conversation">
    <Tag :agent="agent" :aria-label="place.row.title" kind="agent" @click="open" @contextmenu.prevent="menuFor">
      {{ agent?.name ?? place.row.name }}
    </Tag>
    <template #card>
      <ConversationPeek :conversation="conversation" />
    </template>
  </MentionPeek>
  <span v-else><slot /></span>
</template>
