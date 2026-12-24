<script lang="ts" setup>
import { Button } from "@cela/design";
import type { Speaker } from "~/utils/channel/cast";
import type { TaskMeta } from "~/utils/workstream/look";
import type { ComposerInput } from "~/types/composer";
import { TicketBoard } from "~/utils/ticket/board";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { meta, owner } = defineProps<{ meta: TaskMeta; owner: Speaker }>();
const emit = defineEmits<{ pickTeam: [] }>();

const sc = useSidecar();
const tree = useOrgTree();
const ticket = $ticket();
const talk = $ticketTalk();
const { attach, clear, failure: attachFailure, files, isPending, pieces, remove } = useAttached();
const { acts, failure, isReturning, sendBack } = useTicketActs(
  () => meta,
  () => emit("pickTeam"),
);
const input = useTemplateRef<ComposerInput>("input");

const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => ticket.tickets.filter((one) => one.slug !== meta.slug && TicketBoard.isTicket(one)));
const placeholder = computed(() => (isReturning.value ? "What should change?" : `Message ${owner.name}`));
const line = computed(() => attachFailure.value ?? failure.value ?? talk.failure);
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
  const isSent = await (isReturning.value ? sendBack(text) : talk.say(text));
  if (!isSent && !talk.draft) talk.draft = text;
};

const stay = (): void => {
  isReturning.value = false;
};

useShortcuts({}, { dismiss: stay, layer: Layer.Surface, when: isReturning });

watch(isReturning, () => void nextTick(() => input.value?.focusEnd()));
watch(
  () => sc.ready.value && meta.slug,
  () => void nextTick(() => input.value?.focusEnd()),
);
onMounted(() => input.value?.focusEnd());
</script>

<template>
  <ComposerDock
    data-region="ticket-prompt"
    :calls="!isReturning"
    :can-send="canSend"
    :error="line"
    :leaves="isReturning ? 'Keep it here' : undefined"
    @leave="stay"
    @send="send"
  >
    <template #tray>
      <div v-if="acts.length" class="acts">
        <Button v-for="one in acts" :key="one.label" size="sm" variant="secondary" @click="one.run">
          {{ one.label }}
        </Button>
      </div>
    </template>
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

<style scoped>
.acts {
  @apply flex flex-wrap gap-1.5 px-0.5 pt-1 pb-2 [--ink-fill:var(--surface)];
}
</style>
