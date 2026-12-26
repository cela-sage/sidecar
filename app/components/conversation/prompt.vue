<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import { useElementVisibility } from "@vueuse/core";
import type { ComposerInput } from "~/types/composer";
import type { MentionSign } from "~/utils/mentions";
import type { StackCard } from "~/utils/notice/card/kind";
import type { AgentTalk } from "~/composables/conversation/talk";
import { TicketBoard } from "~/utils/ticket/board";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import { useAskerDraft } from "~/composables/notice/asker";

const {
  asked,
  isChiefs = false,
  isQuiet = false,
  talk,
} = defineProps<{
  /** The question that words typed here answer, while a command still goes to whoever the chat is with. */
  asked?: StackCard;
  /** Chief of Staff's own, over the whole project or in Settings, while the one of the place under it stays as it was. */
  isChiefs?: boolean;
  /** Leaves the caret alone until a press or ⌘K, where the screen has keys of its own. */
  isQuiet?: boolean;
  /** The chat over this prompt, which has none where only Chief of Staff or the Project Lead hears it. */
  talk?: AgentTalk;
}>();

const { delivery, draft, prompt, remark } = $composer();
const { forms, list } = $command();
const chief = $chief();
const helpers = $helper();
const sidecar = $sidecar();
const task = $task();
const tree = useOrgTree();
const { busy } = $conversation();
const { waiting } = $notice();
const asker = useAskerDraft(() => asked);
const root = useTemplateRef<HTMLElement>("root");
const input = useTemplateRef<ComposerInput>("input");

const hearer = computed(() => (isChiefs ? chief : draft.below));
const at = computed(() => hearer.value?.talk ?? sidecar.sessionKey);
const key = computed(() => at.value ?? "");
const held = computed(() => draft.heldOf(at.value));
const isEmpty = computed(() => !held.value || PromptDrafts.isEmpty(held.value));
const talker = useTalker(() => at.value);
const isAsked = computed(() => talker.value.role === "EA" || talker.value.role === "PL");
// The chat's own prompt stays mounted under a screen that opens over it, which has a prompt too.
const isOnScreen = useElementVisibility(root);
const hearerKey = computed(() => (isOnScreen.value ? (hearer.value?.talk ?? "") : ""));
const hearerTalk = useTalk({ key: hearerKey, since: () => hearer.value?.since ?? 0 });
const heard = computed(() => {
  if (!hearer.value) return talk;
  return isOnScreen.value && hearer.value.key ? hearerTalk : undefined;
});

const isBusy = computed(() => !isOffline(sidecar.sessions, key.value) && !!busy.keys[key.value]?.doing);
const isCompacting = computed(() => !!busy.keys[key.value]?.compacting);
const canStop = computed(() => isBusy.value && !isCompacting.value);

const candidates = computed(() => (asked ? Org.everyone(tree.value) : Org.mentionable(tree.value, key.value)));
const project = computed(
  () => Org.placeOf(tree.value, key.value)?.group?.project.key ?? $frontProject().project?.key ?? task.projects[0]?.key,
);
const tickets = computed(() => (project.value ? TicketBoard.ticketsOf(sidecar.catalogue, project.value) : []));

const { close: closePanel, isAnyOpen, isShown } = usePromptPanels(() => input.value?.dismiss());
const isContextOpen = isShown("context");
const isModeOpen = isShown("mode");
const isModelOpen = isShown("model");
const isPlusOpen = isShown("plus");
const isReviewOpen = isShown("review");
const isStatusOpen = isShown("status");
const isUsageOpen = isShown("usage");

// The model is the chat's own, so the prompt that holds its list is too.
const isToAsker = computed(() => !!asked && !asker.isCommand.value && !isModelOpen.value);
const isFaceOfLead = computed(() => HelperJob.splits(talker.value.role) && !isToAsker.value);
const hears = computed(() => (isToAsker.value ? { face: asker.face.value, name: asked?.name } : talker.value));
const placeholder = computed(() =>
  isToAsker.value ? asker.placeholder.value : `${isAsked.value ? "Ask" : "Message"} ${talker.value.name}`,
);
const text = computed({
  get: () => (asked ? asker.text.value : (held.value?.text ?? "")),
  set: (now) => {
    if (asked) asker.text.value = now;
    else if (at.value) draft.of(at.value).text = now;
  },
});
const canSend = computed(() => (asked ? asker.canSend.value : !isEmpty.value) && !prompt.isSending);

watch([key, hearer], closePanel);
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
  if (held.value && PromptDrafts.bangOf(held.value)) return "Opens a terminal";
  return isCompacting.value ? "Compacting" : undefined;
});

const own = usePromptPieces(() => at.value);
const pieces = computed(() => (asked ? asker.pieces.value : own.value));

const attach = (files: File[]): void => {
  if (asked) return asker.attach(files);
  for (const file of files) void draft.upload(file, at.value);
};

const remove = (id: string): void => (asked ? asker.remove(id) : draft.remove(id, at.value));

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

// One press closes one thing, so what the panel took goes no further.
const onEscape = (event: KeyboardEvent): void => {
  if (isAnyOpen.value) {
    event.stopPropagation();
    closePanel();
  } else if (isToAsker.value) waiting.writingTo = undefined;
  else if (isChiefs && chief.isCalled) chief.dismiss();
  else if (canStop.value) void delivery.stop();
};

useShortcuts(
  {},
  { dismiss: chief.dismiss, layer: Layer.Surface, when: () => isChiefs && chief.isCalled && !chief.job },
);

watch(
  () => chief.focusAsked,
  () => (waiting.writingTo = undefined),
);
const focus = (): void => void nextTick(() => input.value?.focus());
watch(
  () => draft.focusAsked,
  (asked) => asked.key === at.value && focus(),
);
watch(
  () => chief.focusAsked,
  () => (isChiefs ? !chief.job : at.value === chief.talk) && focus(),
);
watch(
  () => draft.endAsked,
  () => void nextTick(() => input.value?.focusEnd()),
);
const settle = (): void => {
  if (!isQuiet && !isAnyOpen.value) input.value?.focusEnd();
};
watch([key, () => asked?.id], () => void nextTick(settle));
onMounted(settle);
</script>

<template>
  <div ref="root" data-region="conversation-prompt">
    <ComposerDock
      :busy="!asked && canStop && isEmpty"
      :can-send="canSend"
      :error="isToAsker ? asker.failure.value : draft.failureOf(at)"
      :hint="hint"
      :leaves="isChiefs && chief.isCalled ? `Close ${ROLE_NAME.EA}` : undefined"
      :send-tip="isBusy && !isToAsker ? 'Send, after the turn in flight' : 'Send'"
      @leave="chief.dismiss"
      @send="send"
      @stop="delivery.stop()"
    >
      <template #tray>
        <ChiefSaid v-if="isChiefs && hearerKey" :color="talker.color" :talk="hearerTalk" />
        <ConversationSaid v-else-if="hearerKey" :color="talker.color" :talk="hearerTalk" />
      </template>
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
          :commands="list.of(at)"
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
        <template v-if="!hearer && at === sidecar.sessionKey">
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
    <template v-if="!hearer">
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
