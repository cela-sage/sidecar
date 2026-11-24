<script lang="ts" setup>
import { ArrowUp, Paperclip, TextQuote } from "@lucide/vue";
import type { ComposerPieceItem } from "~/components/composer/input.vue";
import { TicketBoard } from "~/utils/ticket/board";

const {
  effort,
  hasHistory = false,
  isBusy,
  isHeld = false,
  isPicked = false,
  isResent = false,
  isWaiting = false,
  mode,
  model,
  name,
  phase,
  startedAt,
} = defineProps<{
  effort?: string;
  hasHistory?: boolean;
  isBusy: boolean;
  isHeld?: boolean;
  isPicked?: boolean;
  isResent?: boolean;
  isWaiting?: boolean;
  mode?: string;
  model?: string;
  name: string;
  phase: string;
  startedAt?: number;
}>();

const prompt = $prompt();
const turn = $turn();
const boards = $boards();
const dock = $dock();
const stage = $face();
const sc = useSidecar();
const tree = useOrgTree();
const input = useTemplateRef<{ focus: () => void; focusEnd: () => void }>("input");

const busy = $busy();
const isCompacting = computed(() => !!busy.keys[sc.sessionKey.value ?? ""]?.compacting);
const canStop = computed(() => isBusy && !isCompacting.value);
const folder = computed(() => {
  const cwd = sc.sessions.value.find((one) => one.key === sc.sessionKey.value)?.cwd;
  return cwd ? SessionRules.folderOf(cwd) : "this conversation's folder";
});

const candidates = computed(() => (sc.sessionKey.value ? Org.mentionable(tree.value, sc.sessionKey.value) : []));
const tickets = computed(() => {
  const project = sc.sessionKey.value ? Org.placeOf(tree.value, sc.sessionKey.value)?.group?.project.key : undefined;
  return project ? TicketBoard.ticketsOf(sc.catalogue.value, project) : [];
});
const domainBoards = computed(() =>
  (sc.sessionKey.value ? Org.domainsOf(tree.value, sc.sessionKey.value) : []).flatMap(
    (slug) => boards.domains[slug] ?? [],
  ),
);

const pieces = computed<ComposerPieceItem[]>(() => [
  ...prompt.blocks.map((one) => ({ id: one.id, icon: TextQuote, label: one.label, tip: one.text.slice(0, 400) })),
  ...prompt.files.map((one) => ({
    id: one.path,
    icon: Paperclip,
    label: one.name,
    preview: one.preview,
    tip: one.path,
  })),
]);

const uploadAll = (files: File[]): void => {
  for (const file of files) void prompt.upload(file);
};

const send = (): void => {
  const key = sc.sessionKey.value;
  void prompt.send(key ? SpawnPlace.of(tree.value, key) : {});
};

const onEscape = (): void => {
  if (isBusy && !isCompacting.value) void prompt.stop();
};

watch(
  () => prompt.focusAsked,
  () => void nextTick(() => input.value?.focus()),
);

watch(
  () => prompt.endAsked,
  () => void nextTick(() => input.value?.focusEnd()),
);
</script>

<template>
  <div
    class="dock"
    data-region="conversation-prompt"
    :data-beside="stage.isOpen"
    :data-docked="dock.isOpen && dock.isReady"
  >
    <Transition name="arrive">
      <ConversationTurnTeam v-if="turn.team" class="board" :board="turn.team" :is-running="isBusy" />
      <ConversationTurnBoard
        v-else-if="TurnBoard.isLive(turn.board)"
        class="board"
        :is-running="isBusy"
        :phase="phase"
        :started-at="startedAt"
      />
    </Transition>
    <ConversationTurnDomain v-for="one in domainBoards" :key="one.slug" class="board" :board="one" />
    <div class="box">
      <ComposerInput
        ref="input"
        v-model="prompt.text"
        :candidates="candidates"
        :commands="prompt.commands"
        is-tall
        :label="`Message ${name}`"
        :pieces="pieces"
        :placeholder="`Message ${name}`"
        :tickets="tickets"
        @escape="onEscape"
        @files="uploadAll"
        @remove="prompt.unattach"
        @send="send"
      />
      <span v-if="prompt.isBang" class="bang" role="status">
        Opens a terminal in the chat, in {{ folder }}, and the model answers when it ends.
      </span>
      <div class="bar">
        <ComposerAttach @files="uploadAll" />
        <ConversationModel
          :current="model"
          :effort="effort"
          :has-history="hasHistory"
          :is-held="isHeld"
          :is-picked="isPicked"
          :is-resent="isResent"
          :is-waiting="isWaiting"
        />
        <ConversationMode :current="mode" />
        <ConversationConfig />
        <ConversationSheet />
        <span class="spacer" />
        <ConversationContext :is-busy="isBusy" />
        <button
          v-if="canStop"
          class="send plain-button focusable"
          aria-label="Stop"
          data-tip="Stop · {esc}"
          type="button"
          @click="prompt.stop()"
        >
          <span class="stop-square" aria-hidden="true" />
        </button>
        <button
          v-if="!canStop || !prompt.isEmpty"
          class="send plain-button focusable"
          aria-label="Send"
          :data-tip="isBusy ? 'Send, after the turn in flight · {enter}' : 'Send · {enter}'"
          :disabled="prompt.isEmpty || prompt.isSending"
          type="button"
          @click="send"
        >
          <UiIcon :icon="ArrowUp" size="sm" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Clear of the door's pill and the notes, which float over the panel's bottom unless the terminal dock is under it. */
.dock {
  @apply mx-auto box-border w-full max-w-175 flex-none pr-34 pl-6;
  padding-bottom: max(--spacing(3.5), calc(var(--dock-h, 0px) + var(--gutter)));
}

.dock[data-docked="true"] {
  @apply pr-6 pb-3.5;
}

.dock[data-beside="true"] {
  @apply pr-6;
}

.board {
  @apply mb-2;
}

.arrive-enter-active,
.arrive-leave-active {
  transition:
    opacity var(--duration-moderate) var(--ease-drawer),
    transform var(--duration-moderate) var(--ease-drawer);
}

.arrive-enter-from,
.arrive-leave-to {
  @apply translate-y-2 opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .arrive-enter-active,
  .arrive-leave-active {
    transition: none;
  }
}

.box {
  @apply relative flex flex-col gap-1.5 rounded-2xl border border-border-strong bg-raised pt-2.5 pr-2.5 pb-2 pl-3.5 shadow-sm transition-colors duration-(--duration-fast) ease-out;
}

.box:focus-within {
  @apply border-fg;
}

.bang {
  @apply typo-meta text-pretty text-muted;
}

.bar {
  @apply flex items-center gap-2;
}

.bar > :first-child {
  @apply -ml-1.5;
}

.spacer {
  @apply flex-1;
}

.send {
  @apply inline-flex size-7.5 flex-none items-center justify-center rounded-full border-0 bg-fg text-canvas transition-colors duration-(--duration-fast) ease-out;
}

.send:disabled {
  @apply bg-sunken text-subtle;
}

.stop-square {
  @apply size-2.75 rounded-xs bg-current;
}
</style>
