<script lang="ts" setup>
import { Icon, IconButton, Tooltip } from "@cela/design";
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

const PLUS = "Attach, model and mode";
const FULL_AT = 90;

const prompt = $prompt();
const turn = $turn();
const boards = $boards();
const dock = $dock();
const usage = $usage();
const models = $models();
const sc = useSidecar();
const tree = useOrgTree();
const input = useTemplateRef<{ focus: () => void; focusEnd: () => void }>("input");
const plus = useTemplateRef<{ close: () => void }>("plus");
const attach = useTemplateRef<{ pick: () => void }>("attach");
const modelPicker = useTemplateRef<{ open: () => void }>("modelPicker");
const modePicker = useTemplateRef<{ open: () => void }>("modePicker");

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

const modelName = computed(() => {
  const named = model ? models.nameOf(model) : "Model";
  const level = effort ? SessionModels.levelOn(effort, model)?.name : undefined;
  return level ? `${named} · ${level}` : named;
});
const modeName = computed(() => (mode ? SessionModes.nameOf(mode) : "Mode"));

const contextFull = computed(() => {
  const context = usage.front?.context;
  const line = context?.tokens ? usage.front?.line : undefined;
  const percent = Math.round(line ? ((context?.tokens ?? 0) / line) * 100 : (context?.percent ?? 0));
  if (percent >= 100) return "Context is full";
  return percent >= FULL_AT ? `Context ${percent}% full` : undefined;
});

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

const choose = (open: () => void): void => {
  plus.value?.close();
  open();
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
      <span class="anchors">
        <ComposerAttach ref="attach" hidden @files="uploadAll" />
        <ConversationModel
          ref="modelPicker"
          :current="model"
          :effort="effort"
          :has-history="hasHistory"
          :is-held="isHeld"
          :is-picked="isPicked"
          :is-resent="isResent"
          :is-waiting="isWaiting"
        />
        <ConversationMode ref="modePicker" :current="mode" />
        <Popover ref="plus" :estimated-height="140" placement="top" width="w-64">
          <template #trigger>
            <Tooltip :label="PLUS">
              <IconButton icon="plus" :label="PLUS" />
            </Tooltip>
          </template>
          <div class="plus" role="menu" :aria-label="PLUS">
            <button class="ink-menu__item" role="menuitem" type="button" @click="choose(() => attach?.pick())">
              <span class="ink-menu__label">Attach a file</span>
            </button>
            <button class="ink-menu__item" role="menuitem" type="button" @click="choose(() => modelPicker?.open())">
              <span class="ink-menu__label">Model</span>
              <span class="value">{{ modelName }}</span>
              <Icon name="chevronRight" :size="14" />
            </button>
            <button class="ink-menu__item" role="menuitem" type="button" @click="choose(() => modePicker?.open())">
              <span class="ink-menu__label">Mode</span>
              <span class="value">{{ modeName }}</span>
              <Icon name="chevronRight" :size="14" />
            </button>
          </div>
        </Popover>
      </span>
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
      <span v-if="hint" class="ink-composer__hint" role="status">{{ hint }}</span>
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
  @apply relative max-w-none items-center;
}

.anchors {
  @apply -ml-2 flex flex-none items-center self-end;
}

.input {
  @apply flex-1 self-center;
}

.plus {
  @apply flex flex-col p-1;
}

.value {
  @apply min-w-0 truncate ink-text-caption text-ink-secondary;
}
</style>
