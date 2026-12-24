<script lang="ts" setup>
import { AgentAvatar, Composer, Popover, Tooltip, type Agent } from "@cela/design";
import { useContextFill } from "~/composables/conversation/context";
import { TicketBoard } from "~/utils/ticket/board";

const {
  agent,
  effort,
  hasHistory = false,
  isBusy,
  isHeld = false,
  isPicked = false,
  isWaiting = false,
  mode,
  model,
  name,
} = defineProps<{
  agent?: Agent;
  effort?: string;
  hasHistory?: boolean;
  isBusy: boolean;
  isHeld?: boolean;
  isPicked?: boolean;
  isWaiting?: boolean;
  mode?: string;
  model?: string;
  name: string;
}>();

const FULL_AT = 90;

const prompt = $prompt();
const quickPrompt = $quickPrompt();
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

const fill = useContextFill();
// Sidecar compacts at its own line, so near that line the warning names it instead of a percent of the window.
const contextFull = computed(() => {
  const { percent = 0, line } = fill.value ?? {};
  if (line) return line.percent >= FULL_AT ? `Compacts at ${Usage.kilo(line.tokens)}` : undefined;
  if (percent >= 100) return "Context is full";
  return percent >= FULL_AT ? `Context ${percent}% full` : undefined;
});
const warning = shallowRef<HTMLElement>();
const isContextOpen = ref(false);
// The context-full hint opens the context panel over itself, so its press hands the hint as the panel's anchor.
const openContext = (anchor: HTMLElement): void => {
  warning.value = anchor;
  isContextOpen.value = !isContextOpen.value;
};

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
  <div class="dock" data-region="conversation-prompt">
    <Composer
      :busy="canStop && prompt.isEmpty"
      :can-send="!prompt.isEmpty && !prompt.isSending"
      :error="prompt.failure"
      :hint="hint"
      :hint-opens="hint === contextFull"
      :send-tip="isBusy ? 'Send, after the turn in flight' : 'Send'"
      @hint="openContext"
      @send="send"
      @stop="prompt.stop()"
    >
      <template v-if="agent" #start><AgentAvatar :size="32" v-bind="agent" /></template>
      <template #input>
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
      </template>
      <template #end>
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
        <Tooltip label="Ask Chief of Staff">
          <button
            class="call plain-button focusable"
            aria-label="Ask Chief of Staff"
            type="button"
            @click="quickPrompt.open()"
          >
            <kbd class="ink-kbd">⌘K</kbd>
          </button>
        </Tooltip>
        <Popover v-if="warning" v-model:open="isContextOpen" align="end" :anchor="warning" :gap="8" side="top">
          <UsageContextPanel class="context" :is-busy="isBusy" @done="isContextOpen = false" />
        </Popover>
      </template>
    </Composer>
    <ConversationConfig />
    <CommandSheet />
  </div>
</template>

<style scoped>
.dock {
  @apply mx-auto box-border w-full max-w-220 flex-none px-4 pb-4 [--control-md:--spacing(9)];
}

.dock :deep(.ink-composer) {
  @apply relative max-w-none;
}

.dock :deep(.ink-composer__start) {
  @apply size-9;
}

.input {
  @apply flex-1 py-1.5;
}

.call {
  @apply h-9 flex-none rounded-full border-0 bg-transparent px-2 text-ink-tertiary transition-colors duration-quick ease-out;
}

.call .ink-kbd {
  @apply border-0 ink-text-meta;
}

.call:hover {
  @apply bg-surface text-ink;
}

.context {
  @apply w-80;
}
</style>
