<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import type { WritableComputedRef } from "vue";
import type { ComposerInput } from "~/types/composer";
import type { MentionSign } from "~/utils/mentions";
import type { StackCard } from "~/utils/notice/cards";
import { TicketBoard } from "~/utils/ticket/board";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import { useAskerDraft } from "~/composables/notice/asker";

const { asked, isQuiet = false } = defineProps<{
  /** The question that words typed here answer, while a command still goes to whoever the chat is with. */
  asked?: StackCard;
  /** Leaves the caret alone until a press or ⌘K, where the screen has keys of its own. */
  isQuiet?: boolean;
}>();

type Panel = "context" | "mode" | "model" | "plus" | "review";

const prompt = $prompt();
const chief = $chief();
const forms = $commandForms();
const helpers = $helper();
const sc = useSidecar();
const task = $task();
const tree = useOrgTree();
const busy = $busy();
const round = $round();
const asker = useAskerDraft(() => asked);
const input = useTemplateRef<ComposerInput>("input");

const key = computed(() => prompt.key ?? "");
const talker = useTalker(() => prompt.key);
const isChief = computed(() => talker.value.role === "EA");

const isBusy = computed(() => !isOffline(sc.sessions.value, key.value) && !!busy.keys[key.value]?.doing);
const isCompacting = computed(() => !!busy.keys[key.value]?.compacting);
const canStop = computed(() => isBusy.value && !isCompacting.value);

const candidates = computed(() => (asked ? Org.everyone(tree.value) : Org.mentionable(tree.value, key.value)));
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
const isModeOpen = isShown("mode");
const showMode = (open: boolean): void => {
  isModeOpen.value = open;
};
const isPlusOpen = isShown("plus");
const isReviewOpen = isShown("review");

// The model is the chat's own, so the prompt that holds its list is too.
const isToAsker = computed(() => !!asked && !asker.isCommand.value && !isModelOpen.value);
const hears = computed(() => (isToAsker.value ? { face: asker.face.value, name: asked?.name } : talker.value));
const placeholder = computed(() =>
  isToAsker.value ? asker.placeholder.value : `${isChief.value ? "Ask" : "Message"} ${talker.value.name}`,
);
const text = computed({
  get: () => (asked ? asker.text.value : prompt.text),
  set: (now) => {
    if (asked) asker.text.value = now;
    else prompt.text = now;
  },
});
const canSend = computed(() => (asked ? asker.canSend.value : !prompt.isEmpty) && !prompt.isSending);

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

const own = usePromptPieces();
const pieces = computed(() => (asked ? asker.pieces.value : own.value));

const attach = (files: File[]): void => {
  if (asked) return asker.attach(files);
  for (const file of files) void prompt.upload(file);
};

const remove = (id: string): void => (asked ? asker.remove(id) : prompt.unattach(id));

const signs = computed(() => input.value?.signs ?? []);
const start = (sign: MentionSign): void => input.value?.start(sign);

const send = (): void => {
  if (isToAsker.value) return asker.send();
  if (asked) {
    prompt.text = text.value;
    text.value = "";
  }
  void prompt.send(SpawnPlace.of(tree.value, key.value));
};

const leave = (): void => {
  chief.dismiss();
  prompt.focus();
};

const onEscape = (): void => {
  if (panel.value) closePanel();
  else if (isToAsker.value) round.speak("chief");
  else if (chief.isCalled) leave();
  else if (canStop.value) void prompt.stop();
};

useShortcuts({}, { dismiss: leave, layer: Layer.Surface, when: () => chief.isCalled });

watch(
  () => chief.focusAsked,
  () => {
    if (asked) round.speak("chief");
  },
);
watch([() => prompt.focusAsked, () => chief.focusAsked], () => void nextTick(() => input.value?.focus()));
watch(
  () => prompt.endAsked,
  () => void nextTick(() => input.value?.focusEnd()),
);
const settle = (): void => {
  if (!isQuiet && !panel.value) input.value?.focusEnd();
};
watch([key, () => asked?.id], () => void nextTick(settle));
onMounted(settle);
</script>

<template>
  <div data-region="conversation-prompt" :data-called="chief.isCalled">
    <ComposerDock
      :busy="!asked && canStop && prompt.isEmpty"
      :calls="!!asked || !isChief"
      :can-send="canSend"
      :error="isToAsker ? asker.failure.value : prompt.failure"
      :hint="hint"
      :leaves="chief.isCalled ? 'Close Chief of Staff' : undefined"
      :send-tip="isBusy && !isToAsker ? 'Send, after the turn in flight' : 'Send'"
      @leave="leave"
      @send="send"
      @stop="prompt.stop()"
    >
      <template #above>
        <div ref="above" />
        <ComposerShelf v-if="above" is-whole :open="isContextOpen" :to="above">
          <UsageContextPanel :conversation="key" :is-busy="isBusy" :name="talker.name" @close="isContextOpen = false" />
        </ComposerShelf>
        <ComposerShelf v-if="above" is-whole :open="isReviewOpen" :to="above">
          <ReviewList :name="talker.name" @close="isReviewOpen = false" />
        </ComposerShelf>
      </template>
      <template #tray><ConversationSaid v-if="chief.isHearing && chief.key" :conversation="chief.key" /></template>
      <template #start>
        <AgentAvatar
          v-if="hears.face"
          :key="hears.name"
          :asleep="!isToAsker && talker.isAsleep"
          class="face"
          :data-away="isChief && helpers.isParting"
          :data-region="isChief ? 'chief-face' : undefined"
          :size="28"
          v-bind="hears.face"
        />
      </template>
      <template #input="{ shelf }">
        <ComposerInput
          ref="input"
          v-model="text"
          :candidates="candidates"
          :commands="prompt.commands"
          :has-shell="!asked"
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
          @remove="remove"
          @send="send"
        />
      </template>
      <template #plus="{ shelf }">
        <ComposerPlus v-model:open="isPlusOpen" :shelf="shelf" :signs="signs" @files="attach" @sign="start" />
      </template>
      <template v-if="!chief.isHearing" #lead="{ shelf }">
        <template v-if="key === sc.sessionKey.value">
          <ReviewPlace />
          <ReviewLines v-model:open="isReviewOpen" />
        </template>
        <slot name="mode" :is-open="isModeOpen" :shelf="shelf" :show="showMode" />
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

.face[data-away="true"] {
  @apply invisible;
}
</style>
