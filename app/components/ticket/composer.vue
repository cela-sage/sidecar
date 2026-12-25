<script lang="ts" setup>
import type { Speaker } from "~/utils/channel/cast";
import type { TaskMeta } from "~/utils/workstream/look";
import type { ComposerInput } from "~/types/composer";
import { TicketBoard } from "~/utils/ticket/board";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { meta, owner } = defineProps<{ meta: TaskMeta; owner: Speaker }>();

const sidecar = $sidecar();
const tree = useOrgTree();
const ticket = $ticket();
const { acts, talk } = $board();
const { draft, remark } = $composer();
const input = useTemplateRef<ComposerInput>("input");

const key = computed(() => TicketKey.keyOf(meta.slug));
const held = computed(() => draft.heldOf(key.value));
const text = computed({
  get: () => held.value?.text ?? "",
  set: (now) => {
    draft.of(key.value).text = now;
  },
});
const pieces = usePromptPieces(() => key.value);

const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => ticket.tickets.filter((one) => one.slug !== meta.slug && TicketBoard.isTicket(one)));
const placeholder = computed(() => (acts.isReturning ? "What should change?" : `Message ${owner.name}`));
const line = computed(() => (acts.isReturning ? acts.failure : undefined) ?? draft.failureOf(key.value));
const canSend = computed(
  () => !!held.value && !PromptDrafts.isEmpty(held.value) && !(talk.isDrafting && talk.isWriting),
);

const attach = (files: File[]): void => {
  for (const file of files) void draft.upload(file, key.value);
};

const send = async (): Promise<void> => {
  if (!canSend.value) return;
  const at = key.value;
  const went = { ...draft.of(at) };
  const words = PromptDrafts.wordsOf(went);
  draft.clear(at, went);
  const isSent = await (acts.isReturning ? acts.sendBack(words) : talk.say(words));
  if (isSent) Attachments.release(went.files);
  else draft.putBack(at, [went]);
};

const stay = (): void => {
  acts.isReturning = false;
};

useShortcuts({}, { dismiss: stay, layer: Layer.Surface, when: () => acts.isReturning });

watch(
  () => draft.focusAsked,
  (asked) => asked.key === key.value && void nextTick(() => input.value?.focus()),
);
watch(
  () => acts.isReturning,
  () => void nextTick(() => input.value?.focusEnd()),
);
watch(
  () => sidecar.ready && meta.slug,
  () => void nextTick(() => input.value?.focusEnd()),
);
onMounted(() => input.value?.focusEnd());
</script>

<template>
  <ComposerDock
    data-region="ticket-prompt"
    :calls="!acts.isReturning"
    :can-send="canSend"
    :error="line"
    :leaves="acts.isReturning ? 'Keep it here' : undefined"
    @leave="stay"
    @send="send"
  >
    <template #start><ChannelFace :size="28" :speaker="owner" /></template>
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
        @files="attach"
        @open="(id, at) => remark.reopen({ at, id, key })"
        @remove="draft.remove($event, key)"
        @send="send"
      />
    </template>
    <template #plus="{ shelf }">
      <ComposerPlus :shelf="shelf" :signs="input?.signs" @files="attach" @sign="input?.start($event)" />
    </template>
  </ComposerDock>
</template>
