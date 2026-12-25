<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";

const { agent } = defineProps<{ agent: string }>();

const tree = useOrgTree();
const nav = $nav();
const card = computed(() => {
  const key = Org.keyOf(tree.value, agent);
  return key ? Org.cardOf(tree.value, key) : undefined;
});

const open = (): void => {
  if (card.value?.key) nav.go({ kind: "conversation", key: card.value.key });
};
</script>

<template>
  <ConversationAttachedRow v-if="card" :detail="card.step ?? card.work" :title="card.name" @open="open">
    <AgentAvatar
      :asleep="isShut(card.role, card.presence)"
      :size="28"
      v-bind="faceOf({ ...card.face, name: card.name, role: card.role, state: Org.faceStateOf(card.mark) })"
    />
  </ConversationAttachedRow>
</template>
