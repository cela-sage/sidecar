<script lang="ts" setup>
const { conversation } = defineProps<{ conversation: string }>();

const tree = useOrgTree();
const talker = useTalker(() => conversation);
const domain = computed(() => Org.cardOf(tree.value, conversation)?.domain);
</script>

<template>
  <ConversationBlockNote :text="`${talker.name} joined${domain ? ` as ${domain} lead` : ''}`" />
</template>
