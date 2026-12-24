<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import type { WritableComputedRef } from "vue";
import type { ComposerInput } from "~/types/composer";
import type { MentionSign } from "~/utils/mentions";
import { TicketBoard } from "~/utils/ticket/board";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { isQuiet = false } = defineProps<{
  /** Leaves the caret alone until a press or ⌘K, where the screen has keys of its own. */
  isQuiet?: boolean;
}>();

type Panel = "context" | "model" | "plus";

const prompt = $prompt();
const chief = $chief();
const forms = $commandForms();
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

const above = useTemplateRef<HTMLElement>("above");
const panel = ref<Panel>();
// One at a time, the list for what is typed included, since two of them push the prompt out of a small window.
const isShown = (name: Panel): WritableComputedRef<boolean> =>
  computed({
    get: () => panel.value === name,
    set: (open) => {
      if (open) input.value?.dismiss();
      if (open || panel.value === name) panel.value = open ? name : undefined;
    },
  });
const closePanel = (): void => {
  panel.value = undefined;
};
const isContextOpen = isShown("context");
const isModelOpen = isShown("model");
const showModel = (open: boolean): void => {
  isModelOpen.value = open;
};
const isPlusOpen = isShown("plus");
const showPlus = (open: boolean): void => {
  isPlusOpen.value = open;
};

watch([key, () => chief.isHearing], closePanel);
watchEffect(() => {
  if (!forms.contextAsked || forms.contextAsked !== sc.sessionKey.value) return;
  forms.contextAsked = undefined;
  isContextOpen.value = true;
});

const hint = computed(() => {
  if (prompt.isBang) return "Opens a terminal";
  return isCompacting.value ? "Compacting" : undefined;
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
      :leaves="chief.isCalled ? 'Close Chief of Staff' : undefined"
      :send-tip="isBusy ? 'Send, after the turn in flight' : 'Send'"
      @leave="leave"
      @send="send"
      @stop="prompt.stop()"
    >
      <template #above>
        <div ref="above" />
        <ComposerShelf v-if="above" is-whole :open="isContextOpen" :to="above">
          <UsageContextPanel :conversation="key" :is-busy="isBusy" :name="talker.name" @close="isContextOpen = false" />
        </ComposerShelf>
      </template>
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
          @list="closePanel"
          @open="prompt.reopen"
          @remove="prompt.unattach"
          @send="send"
        />
      </template>
      <template #plus="{ shelf }">
        <ComposerPlus
          v-if="chief.isHearing"
          v-model:open="isPlusOpen"
          :shelf="shelf"
          :signs="signs"
          @files="attach"
          @sign="start"
        />
        <slot
          v-else
          name="plus"
          :attach="attach"
          :is-open="isPlusOpen"
          :shelf="shelf"
          :show="showPlus"
          :signs="signs"
          :start="start"
        />
      </template>
      <template v-if="!chief.isHearing" #foot="{ shelf }">
        <slot name="model" :is-open="isModelOpen" :shelf="shelf" :show="showModel" />
        <UsageContextRing v-model:open="isContextOpen" />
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
</style>
