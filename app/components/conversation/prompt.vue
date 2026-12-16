<script lang="ts" setup>
import { Icon, Popover, Tooltip } from "@cela/design";
import { useContextFill } from "~/composables/conversation/context";
import { TicketBoard } from "~/utils/ticket/board";

const {
  effort,
  hasHistory = false,
  isBusy,
  isHeld = false,
  isPicked = false,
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
  isWaiting?: boolean;
  mode?: string;
  model?: string;
  name: string;
  phase: string;
  startedAt?: number;
}>();

const FULL_AT = 90;

const prompt = $prompt();
const turn = $turn();
const boards = $boards();
const dock = $dock();
const sc = useSidecar();
const tree = useOrgTree();
const input = useTemplateRef<{ focus: () => void; focusEnd: () => void }>("input");

const busy = $busy();
const isCompacting = computed(() => !!busy.keys[sc.sessionKey.value ?? ""]?.compacting);
const canStop = computed(() => isBusy && !isCompacting.value);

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

const fill = useContextFill();
// The sidecar compacts at its own line, so near that line the warning names it instead of a percent of the window.
const contextFull = computed(() => {
  const { percent = 0, line } = fill.value ?? {};
  if (line) return line.percent >= FULL_AT ? `Compacts at ${Usage.kilo(line.tokens)}` : undefined;
  if (percent >= 100) return "Context is full";
  return percent >= FULL_AT ? `Context ${percent}% full` : undefined;
});
const warning = useTemplateRef<HTMLElement>("warning");
const isContextOpen = ref(false);

const hint = computed(() => {
  if (prompt.isBang) return "Opens a terminal";
  if (isCompacting.value) return "Compacting";
  if (isHeld) return "Model switches after this turn";
  if (isWaiting) return "Model switch waiting";
  return contextFull.value;
});

const pieces = usePromptPieces();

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
  <div class="dock" data-region="conversation-prompt" :data-docked="dock.isOpen && dock.isReady">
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
    <div class="ink-composer">
      <ConversationPlus
        :effort="effort"
        :has-history="hasHistory"
        :is-held="isHeld"
        :is-picked="isPicked"
        :is-waiting="isWaiting"
        :mode="mode"
        :model="model"
        @files="uploadAll"
      />
      <ComposerInput
        ref="input"
        v-model="prompt.text"
        class="input"
        :candidates="candidates"
        :commands="prompt.commands"
        is-tall
        :label="`Message ${name}`"
        :pieces="pieces"
        :placeholder="`Message ${name}`"
        :tickets="tickets"
        @escape="onEscape"
        @files="uploadAll"
        @open="prompt.reopen"
        @remove="prompt.unattach"
        @send="send"
      />
      <button
        v-if="hint && hint === contextFull"
        ref="warning"
        class="ink-composer__hint plain-button focusable"
        type="button"
        @click="isContextOpen = !isContextOpen"
      >
        {{ hint }}
      </button>
      <span v-else-if="hint" class="ink-composer__hint" role="status">{{ hint }}</span>
      <Popover v-if="warning" v-model:open="isContextOpen" align="end" :anchor="warning" :gap="8" side="top">
        <ConversationContextPanel class="context" :is-busy="isBusy" @done="isContextOpen = false" />
      </Popover>
      <Tooltip v-if="canStop && prompt.isEmpty" kbd="esc" label="Stop">
        <button class="ink-composer__send" aria-label="Stop" type="button" @click="prompt.stop()">
          <Icon name="stop" />
        </button>
      </Tooltip>
      <Tooltip v-else kbd="↵" :label="isBusy ? 'Send, after the turn in flight' : 'Send'">
        <button
          class="ink-composer__send"
          aria-label="Send"
          :disabled="prompt.isEmpty || prompt.isSending"
          type="button"
          @click="send"
        >
          <Icon name="arrowUp" />
        </button>
      </Tooltip>
    </div>
    <p v-if="prompt.failure" class="ink-composer__error" role="alert">
      <Icon name="x" :size="14" />{{ prompt.failure }}
    </p>
    <ConversationConfig />
    <ConversationSheet />
  </div>
</template>

<style scoped>
.dock {
  @apply mx-auto box-border w-full max-w-180 flex-none px-6;
  padding-bottom: max(--spacing(4.5), calc(var(--dock-h, 0px) + var(--gutter)));
}

.dock[data-docked="true"] {
  @apply pb-4.5;
}

.board {
  @apply mb-2;
}

.arrive-enter-active,
.arrive-leave-active {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform var(--duration-base) var(--ease-out);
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

.ink-composer {
  @apply relative max-w-none;
}

.input {
  @apply flex-1 py-1.25;
}

.context {
  @apply w-80;
}
</style>
