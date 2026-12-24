<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { ComposerInput } from "~/types/composer";
import type { StackCard } from "~/utils/notice/cards";
import { TicketBoard } from "~/utils/ticket/board";

const { card } = defineProps<{ card: StackCard }>();

const chief = $chief();
const front = $frontProject();
const round = $round();
const sc = useSidecar();
const tree = useOrgTree();
const { attach, clear, failure, files, isPending, pieces, remove } = useAttached();
const input = useTemplateRef<ComposerInput>("input");

const text = computed({
  get: () => round.drafts[card.id] ?? "",
  set: (now) => (round.drafts[card.id] = now),
});
const face = computed(() => card.speaker && agentOf(card.speaker));
const placeholder = computed(() => {
  if (card.kind === "signOff") return `Or tell ${card.name} what to change`;
  return round.pressesOf(card).length ? `Or tell ${card.name} something else` : `Reply to ${card.name}`;
});
const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => (front.project ? TicketBoard.ticketsOf(sc.catalogue.value, front.project.key) : []));
const canSend = computed(() => (!!text.value.trim() || !!files.value.length) && !isPending.value);

const send = (): void => {
  if (!canSend.value) return;
  const said = AttachedFiles.append(
    text.value,
    files.value.map((one) => one.path),
  );
  text.value = "";
  clear();
  round.say(card, said);
};

const leave = (): void => round.speak("chief");

watch(() => chief.focusAsked, leave);
watch(
  () => card.id,
  () => {
    clear();
    void nextTick(() => input.value?.focusEnd());
  },
);
onMounted(() => input.value?.focusEnd());
</script>

<template>
  <ComposerDock calls :can-send="canSend" data-region="asker-prompt" :error="failure" @send="send">
    <template #start
      ><AgentAvatar v-if="face" :key="card.speaker?.key" class="face" :size="28" v-bind="face"
    /></template>
    <template #input="{ shelf }">
      <ComposerInput
        ref="input"
        v-model="text"
        :candidates="candidates"
        is-tall
        :label="placeholder"
        :pieces="pieces"
        :placeholder="placeholder"
        :shelf="shelf"
        :tickets="tickets"
        @escape="leave"
        @files="attach"
        @remove="remove"
        @send="send"
      />
    </template>
    <template #plus="{ shelf }">
      <ComposerPlus :shelf="shelf" :signs="input?.signs" @files="attach" @sign="input?.start($event)" />
    </template>
  </ComposerDock>
</template>

<style scoped>
.face {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}
</style>
