<script lang="ts" setup>
import { Badge, Icon } from "@cela/design";
import type { CommentKind, TicketAttachment, TicketComment } from "~~/shared/types/ticket";
import type { ChatMedia } from "~/components/conversation/media.vue";
import type { Speaker } from "~/utils/channel/cast";
import type { TaskMeta } from "~/utils/workstream/look";

const { meta } = defineProps<{ meta: TaskMeta }>();

const KIND_LABEL: Record<CommentKind, string> = {
  handoff: "Handoff",
  "needs-you": "Needs you",
  qa: "QA",
  receipt: "Receipt",
};

const sc = useSidecar();
const ticket = $ticket();
const draft = ref("");
const isSending = ref(false);
const failure = ref<string>();
const scroller = useTemplateRef<HTMLElement>("scroller");

const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sc.sessions.value));

const speakerOf = (comment: TicketComment): Speaker => {
  if (comment.who === "YOU")
    return { key: "YOU", kind: "you", name: "You", work: "", isMember: true, presence: "online" };
  const known = comment.key ? cast.value.get(comment.key) : undefined;
  if (known) return known;
  const name = comment.from || (comment.who === "UNSEATED" ? "An agent" : ROLE_NAME[comment.who]);
  return { key: comment.key ?? "", kind: "agent", name, work: "", isMember: false, presence: "removed" };
};

const mediaOf = (list: TicketAttachment[] = []): ChatMedia[] =>
  list.flatMap((one) => {
    const kind = FileKind.of(one.name);
    if (kind !== "image" && kind !== "video" && kind !== "audio") return [];
    return [{ path: one.path, kind, src: one.src, ...(one.size ? { size: one.size } : {}) }];
  });

const filesOf = (list: TicketAttachment[] = []): TicketAttachment[] =>
  list.filter((one) => {
    const kind = FileKind.of(one.name);
    return kind !== "image" && kind !== "video" && kind !== "audio";
  });

const send = async (): Promise<void> => {
  const text = draft.value.trim();
  if (!text || isSending.value) return;
  isSending.value = true;
  failure.value = undefined;
  failure.value = await ticket.comment(text);
  if (!failure.value) draft.value = "";
  isSending.value = false;
};

watch(
  () => ticket.comments.length,
  () => void nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight })),
  { immediate: true },
);
</script>

<template>
  <section class="comments" aria-label="Comments and receipts on this ticket">
    <div ref="scroller" class="list">
      <p v-if="!ticket.comments.length" class="state">
        Handover notes, manual setup steps, and QA receipts land here as brief comments.
      </p>
      <article v-for="one in ticket.comments" :key="one.id" class="comment" :data-kind="one.kind">
        <header class="head">
          <ChannelFace class="face" is-bare look="plain" :size="20" :speaker="speakerOf(one)" />
          <span class="author ink-text-body-strong">{{ speakerOf(one).name }}</span>
          <Badge v-if="one.kind" class="kind" :data-kind="one.kind">{{ KIND_LABEL[one.kind] }}</Badge>
          <span class="grow" />
          <time class="at ink-text-meta" :datetime="one.at">{{ When.stamp(one.at) }}</time>
        </header>
        <MarkdownMessage v-if="one.text" :value="one.text" />
        <div v-if="mediaOf(one.attachments).length" class="media">
          <ConversationMedia v-for="item in mediaOf(one.attachments)" :key="item.src" :media="item" />
        </div>
        <div v-if="filesOf(one.attachments).length" class="files">
          <a
            v-for="file in filesOf(one.attachments)"
            :key="file.src"
            class="file"
            :href="file.src"
            rel="noopener"
            target="_blank"
          >
            <Icon name="fileText" :size="14" />
            <span class="file-name">{{ file.name }}</span>
            <span v-if="file.size" class="file-size ink-text-meta">{{ sizeLabel(file.size) }}</span>
          </a>
        </div>
      </article>
    </div>
    <TicketComposer
      v-model="draft"
      class="composer"
      :error="failure"
      :is-busy="isSending"
      label="Add a comment"
      :meta="meta"
      @send="send"
    />
  </section>
</template>

<style scoped>
.comments {
  @apply flex min-h-0 flex-1 flex-col;
}

.list {
  @apply mx-auto flex min-h-0 w-full max-w-190 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4;
}

.comment {
  --ink-fill: var(--surface);
  @apply flex flex-none flex-col gap-2.5 rounded-lg border border-line bg-surface-raised px-3.5 py-3 ink-text-body;
}

.comment[data-kind="needs-you"] {
  @apply border-line-strong;
}

.head {
  @apply flex items-center gap-2;
}

.face {
  @apply flex-none;
}

.author {
  @apply truncate text-ink;
}

.kind {
  @apply flex-none;
}

.grow {
  @apply flex-1;
}

.state {
  @apply state-line text-center;
}

.at {
  @apply flex-none text-ink-secondary;
}

.media {
  @apply flex flex-col gap-2;
}

.files {
  @apply flex flex-wrap gap-2;
}

.file {
  @apply inline-flex max-w-full items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 ink-text-caption text-ink no-underline;
}

.file:hover {
  @apply border-line-strong;
}

.file-name {
  @apply truncate;
}

.file-size {
  @apply flex-none text-ink-secondary;
}

.composer {
  @apply mx-auto w-full max-w-190;
}
</style>
