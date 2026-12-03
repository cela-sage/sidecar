<script lang="ts" setup>
import { type Agent, Tag } from "@cela/design";
import { peekBelow } from "~/components/conversation/peek.vue";

const { conversation } = defineProps<{ conversation: string }>();

const sc = useSidecar();
const conversationMenu = $conversationMenu();
const tree = useOrgTree();

const place = computed(() => Org.placeOf(tree.value, conversation));
const agent = computed((): Agent | undefined => {
  const row = place.value?.row;
  return row?.agent ? faceOf({ name: row.agent.name, role: row.role }) : undefined;
});

const open = (): void => {
  if (sc.sessionKey.value === conversation) return;
  sc.sessionKey.value = conversation;
  void navigateTo(`/c/${conversation}`, { replace: true });
};

const { at, close, enter, hold, leave } = useHoverCard({ place: peekBelow, lights: () => conversation });

const menuFor = (event: MouseEvent): void => {
  const row = place.value?.row;
  close();
  if (row) conversationMenu.openFor(event, { key: row.key, title: row.title });
};
</script>

<template>
  <Tag
    v-if="place"
    :agent="agent"
    :aria-label="place.row.title"
    kind="agent"
    @click="open"
    @contextmenu.prevent="menuFor"
    @mouseenter="enter"
    @mouseleave="leave"
  >
    {{ agent?.name ?? place.row.name }}
    <OrgFloat :at="at" @hold="hold" @leave="leave">
      <ConversationPeek :conversation="conversation" />
    </OrgFloat>
  </Tag>
  <span v-else><slot /></span>
</template>
