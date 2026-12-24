<script lang="ts" setup>
import { AgentAvatar, Popover } from "@cela/design";
import { useContextFill } from "~/composables/conversation/context";
import type { ComposerInput } from "~/types/composer";
import type { MentionSign } from "~/utils/mentions";
import { TicketBoard } from "~/utils/ticket/board";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { isQuiet = false, isWaiting = false } = defineProps<{
  /** Leaves the caret alone until a press or ⌘K, where the screen has keys of its own. */
  isQuiet?: boolean;
  isWaiting?: boolean;
}>();

const FULL_AT = 90;

const prompt = $prompt();
const chief = $chief();
const sc = useSidecar();
const task = $task();
const tree = useOrgTree();
const busy = $busy();
const input = useTemplateRef<ComposerInput>("input");

const key = computed(() => prompt.key ?? "");
const talker = useTalker(() => prompt.key);
const isChief = computed(() => talker.value.role === "EA");
const placeholder = computed(() => `${isChief.value ? "Ask" : "Message"} ${talker.value.name}`);

const isBusy = computed(() => !isOffline(sc.sessions.value, key.value) && !!busy.keys[key.value]?.doing);
const isCompacting = computed(() => !!busy.keys[key.value]?.compacting);
const canStop = computed(() => isBusy.value && !isCompacting.value);

const candidates = computed(() => Org.mentionable(tree.value, key.value));
const project = computed(
  () => Org.placeOf(tree.value, key.value)?.group?.project.key ?? $frontProject().project?.key ?? task.projects[0]?.key,
);
const tickets = computed(() => (project.value ? TicketBoard.ticketsOf(sc.catalogue.value, project.value) : []));

const fill = useContextFill();
// Sidecar compacts at its own line, so near that line the warning names it instead of a percent of the window.
const contextFull = computed(() => {
  if (chief.isHearing) return undefined;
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
  if (prompt.holding[key.value]) return "Model switches after this turn";
  if (isWaiting && !chief.isHearing) return "Model switch waiting";
  return contextFull.value;
});

const pieces = usePromptPieces();

const attach = (files: File[]): void => {
  for (const file of files) void prompt.upload(file);
};

const signs = computed(() => input.value?.signs ?? []);
const start = (sign: MentionSign): void => input.value?.start(sign);

const send = (): void => void prompt.send(SpawnPlace.of(tree.value, key.value));

const leave = (): void => {
  chief.dismiss();
  prompt.focus();
};

const onEscape = (): void => {
  if (chief.isCalled) leave();
  else if (canStop.value) void prompt.stop();
};

useShortcuts({}, { dismiss: leave, layer: Layer.Surface, when: () => chief.isCalled });

watch([() => prompt.focusAsked, () => chief.focusAsked], () => void nextTick(() => input.value?.focus()));
watch(
  () => prompt.endAsked,
  () => void nextTick(() => input.value?.focusEnd()),
);
const settle = (): void => {
  if (!isQuiet) input.value?.focusEnd();
};
watch(key, () => void nextTick(settle));
onMounted(settle);
</script>

<template>
  <div data-region="conversation-prompt" :data-called="chief.isCalled">
    <ComposerDock
      :busy="canStop && prompt.isEmpty"
      :calls="!isChief"
      :can-send="!prompt.isEmpty && !prompt.isSending"
      :error="prompt.failure"
      :hint="hint"
      :hint-opens="!!hint && hint === contextFull"
      :leaves="chief.isCalled ? 'Close Chief of Staff' : undefined"
      :send-tip="isBusy ? 'Send, after the turn in flight' : 'Send'"
      @hint="openContext"
      @leave="leave"
      @send="send"
      @stop="prompt.stop()"
    >
      <template #tray><ConversationSaid v-if="chief.isHearing && chief.key" :conversation="chief.key" /></template>
      <template #start>
        <AgentAvatar
          v-if="talker.face"
          :key="talker.name"
          :asleep="talker.isAsleep"
          class="face"
          :size="28"
          v-bind="talker.face"
        />
      </template>
      <template #input="{ shelf }">
        <ComposerInput
          ref="input"
          v-model="prompt.text"
          :candidates="candidates"
          :commands="prompt.commands"
          has-shell
          is-tall
          :label="placeholder"
          :pieces="pieces"
          :placeholder="placeholder"
          :shelf="shelf"
          :tickets="tickets"
          @escape="onEscape"
          @files="attach"
          @open="prompt.reopen"
          @remove="prompt.unattach"
          @send="send"
        />
      </template>
      <template #plus="{ shelf }">
        <ComposerPlus v-if="chief.isHearing" :shelf="shelf" :signs="signs" @files="attach" @sign="start" />
        <slot v-else name="plus" :attach="attach" :shelf="shelf" :signs="signs" :start="start" />
        <Popover v-if="warning" v-model:open="isContextOpen" align="end" :anchor="warning" :gap="8" side="top">
          <UsageContextPanel class="context" :is-busy="isBusy" @done="isContextOpen = false" />
        </Popover>
      </template>
    </ComposerDock>
    <template v-if="!chief.isHearing">
      <ConversationConfig />
      <CommandSheet />
    </template>
  </div>
</template>

<style scoped>
.face {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}

.context {
  @apply w-80;
}
</style>
