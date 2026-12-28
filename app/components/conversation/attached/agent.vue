<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";

const { agent, detail } = defineProps<{ agent: string; detail?: string }>();

const tree = useOrgTree();
const nav = $nav();
const card = computed(() => Org.cardNamed(tree.value, agent));

const open = (): void => {
  if (card.value?.key) nav.go({ kind: "conversation", key: card.value.key });
};
</script>

<template>
  <ConversationAttachedRow
    v-if="card"
    :detail="detail ?? card.step ?? card.work"
    has-face
    :title="card.name"
    @open="open"
  >
    <AgentAvatar
      :asleep="isShut(card.role, card.presence)"
      :size="28"
      v-bind="faceOf({ ...card.face, name: card.name, role: card.role, state: Org.faceStateOf(card.mark) })"
    />
  </ConversationAttachedRow>
</template>
