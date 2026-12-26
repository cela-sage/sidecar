<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { Helper } from "~~/shared/types/helper";
import type { ComposerInput } from "~/types/composer";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import { HelperSays } from "~/utils/helper/says";

const { helper } = defineProps<{ helper: Helper }>();
const emit = defineEmits<{ back: [] }>();

const BACK = `Back to ${ROLE_NAME.EA}`;
const PLACEHOLDER = `Reply to ${HelperSays.NAME}`;

const helpers = $helper();
const tree = useOrgTree();
const { draft, remark } = $composer();
const { say, talk } = useHelperTalk(() => helper);
const input = useTemplateRef<ComposerInput>("input");

const key = computed(() => helper.id);
const held = computed(() => draft.heldOf(key.value));
const text = computed({
  get: () => held.value?.text ?? "",
  set: (now) => {
    draft.of(key.value).text = now;
  },
});
const pieces = usePromptPieces(() => key.value);
const candidates = computed(() => Org.everyone(tree.value));
const canSend = computed(() => !!held.value && !PromptDrafts.isEmpty(held.value));

const attach = (files: File[]): void => {
  for (const file of files) void draft.upload(file, key.value);
};

const send = async (): Promise<void> => {
  if (!canSend.value) return;
  const at = key.value;
  const went = { ...draft.of(at) };
  draft.retry(at);
  draft.clear(at, went);
  try {
    await say(PromptDrafts.wordsOf(went));
    Attachments.release(went.files);
  } catch (error) {
    draft.putBack(at, [went]);
    draft.fail(at, failLine(error, `${HelperSays.NAME} did not get it`));
  }
};

useShortcuts({}, { dismiss: () => emit("back"), layer: Layer.Surface });

watch(
  () => draft.focusAsked,
  (asked) => asked.key === key.value && void nextTick(() => input.value?.focus()),
);
onMounted(() => input.value?.focusEnd());

defineExpose({ isRead: talk.isRead });
</script>

<template>
  <ComposerDock
    data-region="helper-prompt"
    :can-send="canSend"
    :error="draft.failureOf(key)"
    :leaves="BACK"
    @leave="emit('back')"
    @send="send"
  >
    <template #tray>
      <header class="head">
        <Tooltip data-thread="back" kbd="esc" :label="BACK">
          <IconButton icon="chevronLeft" :label="BACK" size="sm" @click="emit('back')" />
        </Tooltip>
        <h2 class="title" data-thread="title">{{ helper.title }}</h2>
      </header>
      <ConversationSaid :talk="talk"><HelperNow :key="helper.id" :helper="helper" /></ConversationSaid>
    </template>
    <template #start>
      <HelperFace
        data-thread="face"
        is-of-chief
        :is-asleep="HelperJob.isHome(helper)"
        :size="28"
        :state="helpers.stateOf(helper)"
      />
    </template>
    <template #input="{ shelf }">
      <ComposerInput
        ref="input"
        v-model="text"
        :candidates="candidates"
        is-tall
        :label="PLACEHOLDER"
        :pieces="pieces"
        :placeholder="PLACEHOLDER"
        :shelf="shelf"
        :tickets="[]"
        @files="attach"
        @open="(id, at) => remark.reopen({ at, id, key })"
        @remove="draft.remove($event, key)"
        @send="send"
      />
    </template>
    <template #plus="{ shelf }">
      <ComposerPlus :shelf="shelf" :signs="input?.signs" @files="attach" @sign="input?.start($event)" />
    </template>
  </ComposerDock>
</template>

<style scoped>
.head {
  @apply flex h-10 items-center gap-1 px-1 pt-1;
}

.title {
  @apply m-0 min-w-0 truncate ink-text-body-strong;
}
</style>
