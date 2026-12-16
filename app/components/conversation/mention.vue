<script lang="ts" setup>
import { AgentAvatar, Button, StateMark } from "@cela/design";
import type { Cast } from "~/utils/channel-cast";
import type { NoteHint } from "~~/shared/utils/channel-note";
import { Handles } from "~~/shared/utils/handles";

const { by, cast, conversation, hints, words } = defineProps<{
  by?: string;
  cast: Cast;
  conversation: string;
  hints: NoteHint[];
  words: string;
}>();

const OPENER =
  /^(`[0-9a-f]{8}`|[^\n`]+?) (?:in|mentioned you in|answered your @boss in) #([a-z0-9][a-z0-9-]*)[^:\n]*:\s*/;
const THREAD = /--thread (\S+)/;
const QUIET = new Set(["all", "boss"]);
const VERDICT = /^(?:\p{Extended_Pictographic}\uFE0F?\s)+(?=(yes|no),)/u;

const channel = $channel();

const note = computed(() => {
  const [opener, who = "", slug] = OPENER.exec(words) ?? [];
  if (!opener || !slug) return undefined;
  const key = who.replaceAll("`", "");
  const speaker = cast.get(key);
  const thread = hints.map((hint) => THREAD.exec(hint.command)?.[1]).find(Boolean);
  const said = words.slice(opener.length);
  const [stood, verdict] = VERDICT.exec(said) ?? [];
  const body = stood ? said.slice(stood.length) : said;
  return { body, key, slug, speaker, ...(thread ? { thread } : {}), ...(verdict ? { verdict } : {}) };
});

const self = computed(() => cast.get(conversation)?.name.toLowerCase());

// The card opens on the sentence that names this agent, since a post that reaches several agents says to each its own part.
const shown = computed(() => {
  const body = note.value?.body ?? "";
  const at = self.value ? body.toLowerCase().indexOf(`@${self.value}`) : -1;
  if (at <= 0) return body;
  const before = body.slice(0, at);
  return body.slice(Math.max(before.lastIndexOf(". ") + 2, before.lastIndexOf("\n") + 1, 0));
});

const others = computed(() => {
  const words = Handles.of(note.value?.body ?? "").map((one) => one.word);
  return [...new Set(words)].filter((word) => !QUIET.has(word.toLowerCase()) && word.toLowerCase() !== self.value);
});

const open = (): void => {
  if (note.value) channel.land({ slug: note.value.slug, ...(note.value.thread ? { thread: note.value.thread } : {}) });
};
</script>

<template>
  <article v-if="note" class="mention" :aria-label="`${note.speaker?.name ?? note.key} in ${note.slug}`">
    <div class="head">
      <template v-if="note.speaker">
        <ChannelFace look="plain" :size="16" :speaker="note.speaker" />
        <span class="who">{{ note.speaker.name }}</span>
      </template>
      <template v-else>
        <AgentAvatar asleep :animated="false" mono :size="16" />
        <span class="who key">{{ note.key }}</span>
      </template>
      <span>in</span>
      <ProseChannel :slug="note.slug">#{{ note.slug }}</ProseChannel>
      <StateMark
        v-if="note.verdict"
        :label="note.verdict === 'yes' ? 'Yes' : 'No'"
        :state="note.verdict === 'yes' ? 'done' : 'error'"
      />
    </div>
    <Prose class="body" :cast="cast" :conversation="conversation" :value="shown" />
    <div v-if="note.thread || others.length" class="foot">
      <Button v-if="note.thread" size="sm" @click="open">Open thread</Button>
      <span v-if="others.length" class="also">also mentions {{ others.join(", ") }}</span>
    </div>
  </article>
  <div v-else class="said">
    <span v-if="by" class="by">{{ by }}</span>
    <Prose :cast="cast" :conversation="conversation" :value="words" />
  </div>
</template>

<style scoped>
.mention {
  @apply box-border w-[min(--spacing(130),85%)] min-w-0 rounded-xl bg-surface-raised px-3.5 py-3 [--ink-fill:var(--surface)];
}

.said {
  @apply max-w-[min(--spacing(130),100%)] min-w-0 rounded-xl bg-surface-raised px-3.5 py-2.25 text-pretty;
}

.head {
  @apply flex min-w-0 items-center gap-1.5 ink-text-caption text-ink-secondary;
}

.by {
  @apply ink-text-caption text-ink-secondary;
}

.who {
  @apply font-medium text-ink;
}

.key {
  @apply font-mono font-normal;
}

.body {
  @apply mt-1.5 line-clamp-3;
}

.foot {
  @apply mt-2.5 flex items-center gap-2.5;
}

.also {
  @apply ink-text-caption text-ink-tertiary;
}
</style>
