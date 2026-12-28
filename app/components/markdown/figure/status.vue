<script lang="ts" setup>
import { Pulls } from "~~/shared/utils/pull";
import { TicketBoard } from "~/utils/ticket/board";

const { of, says } = defineProps<{ of: string; says?: string }>();

const sidecar = $sidecar();
const tree = useOrgTree();
const frame = useChatFrame();

const pull = computed(() => {
  const ref = Pulls.refOf(of);
  return ref && Pulls.nameOf(ref);
});
const isTicket = computed(() => !!TicketBoard.named(sidecar.catalogue, of));
const isAgent = computed(() => !!Org.cardNamed(tree.value, of));
const place = computed(
  () =>
    frame && {
      above: frame.value.above,
      arriving: frame.value.bubble.arriving,
      at: frame.value.bubble.at,
      below: frame.value.below,
    },
);
</script>

<template>
  <PullRow v-if="pull" v-bind="place" :of="pull" :says="says" />
  <ConversationAttachedTicket v-else-if="isTicket" v-bind="place" :id="of" :detail="says" />
  <ConversationAttachedAgent v-else-if="isAgent" v-bind="place" :agent="of" :detail="says" />
  <ConversationAttachedRow v-else v-bind="place" :can-open="false" detail="Nothing here has this name" :title="of" />
</template>
