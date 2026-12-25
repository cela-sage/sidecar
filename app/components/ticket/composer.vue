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
const talk = $ticketTalk();
const acts = $ticketActs();
const { attach, clear, failure: attachFailure, files, isPending, pieces, remove } = useAttached();
const input = useTemplateRef<ComposerInput>("input");

const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => ticket.tickets.filter((one) => one.slug !== meta.slug && TicketBoard.isTicket(one)));
const placeholder = computed(() => (acts.isReturning ? "What should change?" : `Message ${owner.name}`));
const line = computed(() => attachFailure.value ?? (acts.isReturning ? acts.failure : undefined) ?? talk.failure);
const canSend = computed(
  () => (!!talk.draft.trim() || !!files.value.length) && !isPending.value && !(talk.isDrafting && talk.isWriting),
);

const send = async (): Promise<void> => {
  if (!canSend.value) return;
  const { draft } = talk;
  const text = AttachedFiles.append(
    draft,
    files.value.map((one) => one.path),
  );
  talk.draft = "";
  clear();
  const isSent = await (acts.isReturning ? acts.sendBack(text) : talk.say(text));
  if (!isSent && !talk.draft) talk.draft = text;
};

const stay = (): void => {
  acts.isReturning = false;
};

useShortcuts({}, { dismiss: stay, layer: Layer.Surface, when: () => acts.isReturning });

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
    <template #start><ChannelFace look="faded" :size="28" :speaker="owner" /></template>
    <template #input="{ shelf }">
      <ComposerInput
        ref="input"
        v-model="talk.draft"
        :candidates="candidates"
        is-tall
        :label="placeholder"
        :pieces="pieces"
        :placeholder="placeholder"
        :shelf="shelf"
        :tickets="tickets"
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
