<script lang="ts" setup>
import { Pulls } from "~~/shared/utils/pull";
import { TicketBoard } from "~/utils/ticket/board";

const { of, says } = defineProps<{ of: string; says?: string }>();

const sidecar = $sidecar();
const names = $names();
const tree = useOrgTree();

const pull = computed(() => {
  const ref = Pulls.refOf(of);
  return ref && Pulls.nameOf(ref);
});
const isTicket = computed(() => !!TicketBoard.named(sidecar.catalogue, of));
const isAgent = computed(() => !!Org.cardNamed(tree.value, of));
</script>

<template>
  <PullRow v-if="pull" :of="pull" :says="says" />
  <ConversationAttachedTicket v-else-if="isTicket" :id="of" :detail="says" />
  <ConversationAttachedAgent v-else-if="isAgent" :agent="of" :detail="says" />
  <ConversationAttachedRow v-else :can-open="false" detail="Nothing here has this name" :title="names.of(of) ?? of" />
</template>
