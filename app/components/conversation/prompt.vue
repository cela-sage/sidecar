<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import { useElementVisibility } from "@vueuse/core";
import type { WritableComputedRef } from "vue";
import type { ComposerInput } from "~/types/composer";
import type { MentionSign } from "~/utils/mentions";
import type { StackCard } from "~/utils/notice/card/kind";
import type { AgentTalk } from "~/composables/conversation/talk";
import type { PromptPanel } from "~/stores/command/forms";
import { TicketBoard } from "~/utils/ticket/board";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import { useAskerDraft } from "~/composables/notice/asker";

const {
  asked,
  isQuiet = false,
  talk,
} = defineProps<{
  /** The question that words typed here answer, while a command still goes to whoever the chat is with. */
  asked?: StackCard;
  /** Leaves the caret alone until a press or ⌘K, where the screen has keys of its own. */
  isQuiet?: boolean;
  /** The chat over this prompt, which has none where only the Project Lead hears it. */
  talk?: AgentTalk;
}>();

const { delivery, draft, prompt, remark } = $composer();
const { forms, list } = $command();
const { lead: projectLead } = $project();
const helpers = $helper();
const sidecar = $sidecar();
const task = $task();
const tree = useOrgTree();
const { busy } = $conversation();
const { waiting } = $notice();
const asker = useAskerDraft(() => asked);
const root = useTemplateRef<HTMLElement>("root");
const input = useTemplateRef<ComposerInput>("input");

const key = computed(() => draft.key ?? "");
const talker = useTalker(() => draft.key);
const isLead = computed(() => talker.value.role === projectLead.role);
// The chat's own prompt stays mounted under a screen that opens over it, which has a prompt too.
const isOnScreen = useElementVisibility(root);
const leadKey = computed(() => (projectLead.isHearing && isOnScreen.value ? (projectLead.key ?? "") : ""));
const leadTalk = useTalk({ key: leadKey, since: () => projectLead.since });
const heard = computed(() => {
  if (!projectLead.isHearing) return talk;
  return leadKey.value ? leadTalk : undefined;
});

const isBusy = computed(() => !isOffline(sidecar.sessions, key.value) && !!busy.keys[key.value]?.doing);
const isCompacting = computed(() => !!busy.keys[key.value]?.compacting);
const canStop = computed(() => isBusy.value && !isCompacting.value);

const candidates = computed(() => (asked ? Org.everyone(tree.value) : Org.mentionable(tree.value, key.value)));
const project = computed(
  () => Org.placeOf(tree.value, key.value)?.group?.project.key ?? $frontProject().project?.key ?? task.projects[0]?.key,
);
const tickets = computed(() => (project.value ? TicketBoard.ticketsOf(sidecar.catalogue, project.value) : []));

const panel = ref<PromptPanel>();
// One at a time, the list for what is typed included, since two of them push the prompt out of a small window.
const isShown = (name: PromptPanel): WritableComputedRef<boolean> =>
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
const isModeOpen = isShown("mode");
const isModelOpen = isShown("model");
const isPlusOpen = isShown("plus");
const isReviewOpen = isShown("review");
const isStatusOpen = isShown("status");
const isUsageOpen = isShown("usage");

// The model is the chat's own, so the prompt that holds its list is too.
const isToAsker = computed(() => !!asked && !asker.isCommand.value && !isModelOpen.value);
const isFaceOfLead = computed(() => isLead.value && !isToAsker.value);
const hears = computed(() => (isToAsker.value ? { face: asker.face.value, name: asked?.name } : talker.value));
const placeholder = computed(() =>
  isToAsker.value ? asker.placeholder.value : `${isLead.value ? "Ask" : "Message"} ${talker.value.name}`,
);
const text = computed({
  get: () => (asked ? asker.text.value : draft.text),
  set: (now) => {
    if (asked) asker.text.value = now;
    else draft.text = now;
  },
});
const canSend = computed(() => (asked ? asker.canSend.value : !draft.isEmpty) && !prompt.isSending);

watch([key, () => projectLead.isHearing], closePanel);
const openAsked = (): void => {
  const ask = forms.panelAsked;
  if (!isOnScreen.value || ask?.key !== key.value) return;
  forms.panelAsked = undefined;
  if (ask.panel === "model" && isOffline(sidecar.sessions, key.value))
    return draft.fail(key.value, `${talker.value.name} is asleep, so wake them up to switch the model.`);
  isShown(ask.panel).value = true;
};
watch([() => forms.panelAsked, isOnScreen, key], openAsked);

const hint = computed(() => {
  if (draft.isBang) return "Opens a terminal";
  return isCompacting.value ? "Compacting" : undefined;
});

const own = usePromptPieces();
const pieces = computed(() => (asked ? asker.pieces.value : own.value));

const attach = (files: File[]): void => {
  if (asked) return asker.attach(files);
  for (const file of files) void draft.upload(file);
};

const remove = (id: string): void => (asked ? asker.remove(id) : draft.remove(id));

const signs = computed(() => input.value?.signs ?? []);
const start = (sign: MentionSign): void => input.value?.start(sign);

// Sending closes what was opened to look something up, and the files stay because they are still being reviewed.
const send = (): void => {
  if (canSend.value && !isReviewOpen.value) closePanel();
  if (isToAsker.value) return asker.send();
  if (asked) {
    draft.text = text.value;
    text.value = "";
  }
  void prompt.send(SpawnPlace.of(tree.value, key.value));
};

const leave = (): void => {
  projectLead.dismiss();
  draft.focus();
};

// One press closes one thing, so what the panel took goes no further.
const onEscape = (event: KeyboardEvent): void => {
  if (panel.value) {
    event.stopPropagation();
    closePanel();
  } else if (isToAsker.value) waiting.writingTo = undefined;
  else if (projectLead.isCalled) leave();
  else if (canStop.value) void delivery.stop();
};

useShortcuts({}, { dismiss: leave, layer: Layer.Surface, when: () => projectLead.isCalled });

watch(
  () => projectLead.focusAsked,
  () => (waiting.writingTo = undefined),
);
const focus = (): void => void nextTick(() => input.value?.focus());
watch(
  () => draft.focusAsked,
  (asked) => asked.key === draft.key && focus(),
);
watch(() => projectLead.focusAsked, focus);
watch(
  () => draft.endAsked,
  () => void nextTick(() => input.value?.focusEnd()),
);
const settle = (): void => {
  if (!isQuiet && !panel.value) input.value?.focusEnd();
};
watch([key, () => asked?.id], () => void nextTick(settle));
onMounted(settle);
</script>

<template>
  <div ref="root" data-region="conversation-prompt" :data-called="projectLead.isCalled">
    <ComposerDock
      :busy="!asked && canStop && draft.isEmpty"
      :calls="!!asked || !isLead"
      :can-send="canSend"
      :error="isToAsker ? asker.failure.value : draft.failure"
      :hint="hint"
      :leaves="projectLead.isCalled ? `Close ${projectLead.look.name}` : undefined"
      :send-tip="isBusy && !isToAsker ? 'Send, after the turn in flight' : 'Send'"
      @leave="leave"
      @send="send"
      @stop="delivery.stop()"
    >
      <template #tray><ConversationSaid v-if="leadKey" :talk="leadTalk" /></template>
      <template #start>
        <AgentAvatar
          v-if="hears.face"
          :key="hears.name"
          :asleep="!isToAsker && talker.isAsleep"
          class="face"
          :data-away="isFaceOfLead && helpers.isParting"
          :data-region="isFaceOfLead ? 'lead-face' : undefined"
          :size="28"
          v-bind="hears.face"
        />
        <ChiefWaitingFace v-else-if="asked && isToAsker" :card="asked" :size="28" />
      </template>
      <template #input="{ shelf }">
        <ComposerInput
          ref="input"
          v-model="text"
          :candidates="candidates"
          :commands="list.of(draft.key)"
          :has-shell="!asked"
          is-tall
          :label="placeholder"
          :pieces="pieces"
          :placeholder="placeholder"
          runs-commands
          :shelf="shelf"
          :tickets="tickets"
          @escape="onEscape"
          @files="attach"
          @list="closePanel"
          @open="(id, at) => remark.reopen({ at, id })"
          @remove="remove"
          @send="send"
        />
      </template>
      <template #plus="{ shelf }">
        <ComposerPlus v-model:open="isPlusOpen" :shelf="shelf" :signs="signs" @files="attach" @sign="start" />
      </template>
      <template #lead="{ shelf }">
        <template v-if="!projectLead.isHearing && key === sidecar.sessionKey">
          <ReviewPlace />
          <ReviewLines v-model:open="isReviewOpen" />
        </template>
        <ConversationModePick
          v-if="heard"
          :key="key"
          v-model:open="isModeOpen"
          :name="talker.name"
          :shelf="shelf"
          :talk="heard"
        />
      </template>
      <template #foot="{ shelf }">
        <ModelPicker
          v-if="heard"
          :key="key"
          v-model:open="isModelOpen"
          :name="talker.name"
          :shelf="shelf"
          :talk="heard"
        />
        <UsageContextRing v-model:open="isContextOpen" :conversation="key" />
        <template v-if="shelf">
          <ComposerShelf is-whole :open="isContextOpen" :to="shelf">
            <UsageContextPanel
              :conversation="key"
              :is-busy="isBusy"
              :name="talker.name"
              @close="isContextOpen = false"
            />
          </ComposerShelf>
          <ComposerShelf is-whole :open="isReviewOpen" :to="shelf">
            <ReviewList :name="talker.name" @close="isReviewOpen = false" />
          </ComposerShelf>
          <ComposerShelf is-whole :open="isUsageOpen" :to="shelf">
            <UsagePanel
              :conversation="key"
              :name="talker.name"
              @close="isUsageOpen = false"
              @context="isContextOpen = true"
            />
          </ComposerShelf>
          <ComposerShelf v-if="heard" is-whole :open="isStatusOpen" :to="shelf">
            <ConversationStatus
              :name="talker.name"
              :talk="heard"
              @close="isStatusOpen = false"
              @model="isModelOpen = true"
            />
          </ComposerShelf>
        </template>
      </template>
    </ComposerDock>
    <template v-if="!projectLead.isHearing">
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
