<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";
import type { ReactionItem } from "~/utils/channel/view";
import type { Choice, MentionCard } from "~/utils/notice/cards";

const { card } = defineProps<{ card: MentionCard }>();
const stack = $noticeStack();
const offline = $offline();

const field = useTemplateRef<HTMLElement>("field");
const failure = ref<string>();
const isReplying = computed(() => stack.replying === card.id);
const report = computed(() => (card.raise.finished ? card.raise : undefined));
const offlineLine = computed(() => {
  const from = report.value?.from;
  if (!from) return undefined;
  const { going, kept, refused } = offline.states;
  if (going.includes(from)) return "Going offline";
  const first = refused[from]?.[0];
  if (first) return `${card.name} stays online, because ${first.what}. Nothing was stopped`;
  return kept[from];
});
const canTakeOffline = computed(() => !!report.value && card.speaker?.presence === "online" && !offlineLine.value);
const raiseAnswers = computed(() => ChannelRaise.answers({ text: card.raise.text, name: card.name }));
const answers = computed<Choice[]>(() => raiseAnswers.value.map(({ label, reason }) => ({ label, tip: reason })));
const own = computed<ReactionItem[]>(() =>
  card.emoji ? [{ emoji: card.emoji, count: 1, own: true, names: "You", gone: false }] : [],
);

const takeOffline = async (slug: string, from: string): Promise<void> => {
  failure.value = undefined;
  failure.value = await offline.press(slug, from);
};

const answer = (label: string): void => {
  const emoji = raiseAnswers.value.find((one) => one.label === label)?.emoji;
  if (emoji) void stack.react(card, emoji);
};

onMounted(() => {
  if (report.value) void offline.sync(report.value.slug);
});

watch(isReplying, (on) => {
  if (on) void nextTick(() => field.value?.querySelector("input")?.focus());
});
</script>

<template>
  <div v-if="isReplying" class="reply" data-region="notice-reply">
    <NoticeChips v-if="stack.files.length" class="attached" :files="stack.files" @remove="stack.removeFile" />
    <div ref="field" class="field">
      <input
        v-model="stack.draft"
        class="field-input"
        :aria-label="`Reply to ${card.name}`"
        :disabled="stack.isSending"
        placeholder="Your answer, in words"
        @keydown.enter.prevent="stack.send()"
        @keydown.esc.prevent.stop="stack.closeReply()"
        @paste="stack.paste"
      />
      <Button
        :disabled="(!stack.draft.trim() && !stack.files.length) || stack.isSending || stack.isPending"
        kbd="↵"
        size="sm"
        variant="primary"
        @click="stack.send()"
        >Send</Button
      >
    </div>
  </div>
  <div v-else-if="card.emoji" class="kept">
    <ChannelPostReactions :reactions="own" @toggle="stack.unreact(card)" />
  </div>
  <div v-else-if="report" class="acts">
    <p v-if="offlineLine" class="goes">{{ offlineLine }}</p>
    <Tooltip
      v-else-if="canTakeOffline"
      label="Takes it offline once nothing is open on it, and it hears your confirmation as its last turn"
    >
      <Button variant="secondary" @click="takeOffline(report.slug, report.from)">Take offline</Button>
    </Tooltip>
  </div>
  <NoticeChoices
    v-else
    :choices="answers"
    hint="Something else"
    :label="card.text"
    @pick="answer"
    @send="stack.reply(card)"
  />
  <div class="ink-question__footer footer">
    <span>Your answer wakes {{ card.name }}.</span>
    <button class="open plain-button focusable" type="button" @click="stack.open(card)">Open thread</button>
  </div>
  <ErrorLine v-if="failure" class="failed" :text="failure" />
</template>

<style scoped>
.failed {
  @apply mt-2;
}

.acts {
  @apply flex items-center gap-2 px-2 pt-1;
}

.goes {
  @apply m-0 ink-text-caption text-ink-secondary;
}

.reply {
  @apply flex flex-col gap-1.5 px-2;
}

.attached {
  @apply px-1.5;
}

.field {
  @apply flex h-10 items-center gap-2 rounded-full bg-surface pr-1 pl-3.5;
}

.field-input {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body text-ink outline-none placeholder:text-ink-tertiary;
}

.kept {
  @apply flex h-7.5 items-center px-2;
}

.footer {
  @apply flex items-center gap-2;
}

.footer > span {
  @apply min-w-0 flex-1;
}

.open {
  @apply flex-none border-0 bg-transparent p-0 ink-text-caption text-ink-secondary hover:text-ink;
}
</style>
