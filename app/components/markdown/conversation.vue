<script lang="ts" setup>
import { type Agent, Tag, Tooltip } from "@cela/design";

const { conversation } = defineProps<{ conversation: string }>();

const nav = $nav();
const conversationMenu = $conversationMenu();
const tree = useOrgTree();

const place = computed(() => Org.placeOf(tree.value, conversation));
const agent = computed((): Agent | undefined => {
  const row = place.value?.row;
  return row?.agent ? faceOf({ name: row.agent.name, role: row.role }) : undefined;
});

const seat = computed(() => Org.seatOf(tree.value, conversation));

const open = (): void => nav.go({ kind: "conversation", key: conversation });

const menuFor = (event: MouseEvent): void => {
  const row = place.value?.row;
  if (row) conversationMenu.openFor(event, { key: row.key, title: row.title });
};
</script>

<template>
  <Tooltip v-if="place" :label="seat" :open="seat ? undefined : false">
    <Tag :agent="agent" :aria-label="place.row.title" kind="agent" @click="open" @contextmenu.prevent="menuFor">
      {{ agent?.name ?? place.row.name }}
    </Tag>
  </Tooltip>
  <span v-else><slot /></span>
</template>
