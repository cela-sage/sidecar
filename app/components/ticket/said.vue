<script lang="ts" setup>
import { Agent, ErrorLine } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { ChatMedia } from "~/components/conversation/media.vue";
import type { Cast } from "~/utils/channel/cast";
import type { TicketSaid } from "~/utils/ticket/thread";
import type { QuestionOption } from "~~/shared/types/question";
import type { TicketAttachment } from "~~/shared/types/ticket";

const {
  answers = [],
  cast,
  failure,
  isAnswering = false,
  item,
} = defineProps<{
  answers?: QuestionOption[];
  cast: Cast;
  failure?: string;
  isAnswering?: boolean;
  item: TicketSaid;
}>();
const emit = defineEmits<{ pick: [answer: string] }>();

const isOpen = ref(false);

const side = computed(() => (item.speaker.kind === "you" ? "mine" : "theirs"));
const color = computed(() => (side.value === "theirs" ? Agent.hue(Agent.colorOf(agentOf(item.speaker))) : undefined));
const shown = computed(() => AttachedFiles.mediaOf(item.text));
const bubbles = computed(() => (shown.value.text ? Bubbles.of(shown.value.text) : []));
const last = computed(() => bubbles.value.length - 1);
const isCut = computed(() => bubbles.value.some((one) => one.shown));

const mediaOf = ({ name, path, size, src }: TicketAttachment): ChatMedia[] => {
  const kind = FileKind.of(name);
  if (kind !== "image" && kind !== "video" && kind !== "audio") return [];
  return [{ kind, path, src, ...(size ? { size } : {}) }];
};

const media = computed(() => item.attachments.flatMap(mediaOf));
const files = computed(() => item.attachments.filter((one) => !mediaOf(one).length));
const hasFiles = computed(() => !!(shown.value.paths.length || item.attachments.length));
const hasOwnAnswers = computed(() => answers.length > 0 && !bubbles.value.length);
</script>

<template>
  <div class="said" :data-side="side" :style="{ '--who': color }">
    <span v-if="item.isNamed" class="by">
      <ChannelFace is-openable look="faded" :size="20" :speaker="item.speaker" />{{ item.speaker.name }}
    </span>
    <ConversationYouSent
      v-if="side === 'mine' && shown.text"
      :has-above="item.hasAbove"
      :has-below="item.hasBelow || hasFiles"
      :is-read="item.isRead"
      :text="shown.text"
    >
      <template #aside>
        <time class="time" :datetime="item.at">{{ When.clock(item.at) }}</time>
        <ConversationBlockCopy :text="shown.text" />
      </template>
    </ConversationYouSent>
    <template v-else>
      <ConversationBubble
        v-for="(bubble, at) in bubbles"
        :key="at"
        :has-above="at > 0 || item.hasAbove"
        :has-below="at < last || item.hasBelow || hasFiles"
        :is-rich="bubble.isRich"
        side="theirs"
      >
        <ConversationWords :cast="cast" :shown="isOpen ? undefined : bubble.shown" :value="bubble.text" />
        <ConversationReveal
          v-if="at === last && isCut"
          v-model:open="isOpen"
          class="more"
          :label="isOpen ? 'Less' : 'More'"
        />
        <template v-if="at === last && answers.length">
          <QuestionAnswers
            class="answers"
            :is-answering="isAnswering"
            :options="answers"
            :question="item.text"
            @pick="emit('pick', $event)"
          />
          <ErrorLine v-if="failure" class="failed" :text="failure" />
        </template>
        <template v-if="at === last" #aside>
          <ConversationBlockCopy :text="item.text" />
          <time class="time" :datetime="item.at">{{ When.clock(item.at) }}</time>
        </template>
      </ConversationBubble>
    </template>
    <ConversationBubble
      v-if="hasFiles"
      :has-above="!!bubbles.length || item.hasAbove"
      :has-below="item.hasBelow"
      is-rich
      :side="side"
    >
      <MarkdownMediaSet v-if="shown.paths.length" :paths="shown.paths.join('\n')" />
      <ConversationMedia v-for="one in media" :key="one.src" :media="one" />
      <a v-for="one in files" :key="one.src" class="file" :href="one.src" rel="noopener" target="_blank">{{
        one.name
      }}</a>
      <QuestionAnswers
        v-if="hasOwnAnswers"
        :is-answering="isAnswering"
        :options="answers"
        :question="item.text"
        @pick="emit('pick', $event)"
      />
    </ConversationBubble>
  </div>
</template>

<style scoped>
.said {
  @apply flex flex-col gap-0.75;
}

.by {
  @apply mb-1 flex items-center gap-2 ink-text-small text-ink-secondary;
}

.more {
  @apply mt-1 -mb-0.5;
}

.answers {
  @apply mb-1.5;
}

.failed {
  @apply mt-2;
}

.time {
  @apply px-1 ink-text-caption text-ink-tertiary tabular-nums;
}

.file {
  @apply self-start underline underline-offset-4;
}

.file:hover {
  @apply text-ink;
}
</style>
