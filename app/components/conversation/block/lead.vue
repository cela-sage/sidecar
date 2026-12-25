<script lang="ts" setup>
import { Message } from "@cela/design";

const { conversation } = defineProps<{ conversation: string }>();

const tree = useOrgTree();
const talker = useTalker(() => conversation);
const domain = computed(() => Org.cardOf(tree.value, conversation)?.domain);
</script>

<template>
  <Message from="event">{{ talker.name }} joined{{ domain ? ` as ${domain} lead` : "" }}</Message>
</template>
