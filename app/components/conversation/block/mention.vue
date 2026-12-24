<script lang="ts">
import { AgentAvatar, Button, StateMark, Tooltip } from "@cela/design";
import type { Cast, Speaker } from "~/utils/channel/cast";
import type { Channel } from "~~/shared/types/channel";
import type { NoteHint } from "~~/shared/utils/channel";
import { Handles } from "~~/shared/utils/handles";

// An agent removed from a channel lives on only in that channel's removed list, so each channel is read once for all its cards.
const rooms = new Map<string, Promise<Channel | undefined>>();
</script>

<script lang="ts" setup>
const { at, by, cast, conversation, hints, words } = defineProps<{
  at?: number;
  by?: string;
  cast: Cast;
  conversation: string;
  hints: NoteHint[];
  words: string;
}>();

const OPENER =
  /^(`[0-9a-f]{8}`|[^\n`]+?) (?:in|mentioned you in|answered your @boss in) #([a-z0-9][a-z0-9-]*)[^:\n]*:\s*/;
const THREAD = /--thread (\S+)/;
const SIGNED = /^(?:(.+) )?([0-9a-f]{8})$/;
const QUIET = new Set(["all", "boss"]);
const VERDICT = /^(?:\p{Extended_Pictographic}\uFE0F?\s)+(?=(yes|no),)/u;

const sc = useSidecar();
const channel = $channel();
const room = shallowRef<Channel>();

const note = computed(() => {
  const [opener, who = "", slug] = OPENER.exec(words) ?? [];
  if (!opener || !slug) return undefined;
  const isKey = who.startsWith("`");
  const key = who.replaceAll("`", "");
  const gone = room.value && ChannelCast.castOf(room.value, sc.sessions.value).get(key);
  const speaker: Speaker | undefined = isKey ? (cast.get(key) ?? gone) : { ...ChannelCast.you, key, name: key };
  const thread = hints.map((hint) => THREAD.exec(hint.command)?.[1]).find(Boolean);
  const said = words.slice(opener.length);
  const [stood, verdict] = VERDICT.exec(said) ?? [];
  const body = stood ? said.slice(stood.length) : said;
  return { body, key, slug, speaker, ...(thread ? { thread } : {}), ...(verdict ? { verdict } : {}) };
});

const self = computed(() => cast.get(conversation)?.name.toLowerCase());

const author = computed(() => {
  if (!by) return undefined;
  const [, name, key] = SIGNED.exec(by) ?? [];
  if (!key) return { name: by };
  const speaker = cast.get(key);
  return { key, name: speaker?.name ?? name ?? key, speaker, isKey: !speaker && !name };
});

const readRoom = async (slug: string): Promise<void> => {
  if (!rooms.has(slug))
    rooms.set(
      slug,
      channel.read(slug).catch(() => undefined),
    );
  room.value = await rooms.get(slug);
};

watchEffect(() => {
  const { key, slug, speaker } = note.value ?? {};
  if (key && slug && !speaker && !room.value) void readRoom(slug);
});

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
  <article
    v-if="note"
    class="mention"
    :aria-label="`${note.speaker?.name ?? note.key} in ${Tasks.nameOf(sc.catalogue.value, note.slug).name}`"
  >
    <div class="head">
      <template v-if="note.speaker">
        <ChannelFace look="plain" :size="16" :speaker="note.speaker" />
        <Tooltip :label="note.key" :open="note.speaker.kind === 'you' ? false : undefined">
          <span class="who">{{ note.speaker.name }}</span>
        </Tooltip>
      </template>
      <template v-else>
        <AgentAvatar asleep :animated="false" mono :size="16" />
        <span class="who key">{{ note.key }}</span>
      </template>
      <span>in</span>
      <MarkdownChannel :slug="note.slug">#{{ note.slug }}</MarkdownChannel>
      <span v-if="at" class="time">{{ When.stamp(at) }}</span>
      <StateMark
        v-if="note.verdict"
        :label="note.verdict === 'yes' ? 'Yes' : 'No'"
        :state="note.verdict === 'yes' ? 'done' : 'error'"
      />
    </div>
    <MarkdownMessage class="body" :cast="cast" :conversation="conversation" :value="shown" />
    <div v-if="note.thread || others.length" class="foot">
      <Button v-if="note.thread" size="sm" @click="open">Open thread</Button>
      <span v-if="others.length" class="also">also mentions {{ others.join(", ") }}</span>
    </div>
  </article>
  <div v-else class="said">
    <div v-if="author || at" class="head">
      <template v-if="author">
        <ChannelFace v-if="author.speaker" look="plain" :size="16" :speaker="author.speaker" />
        <AgentAvatar v-else-if="author.key" asleep :animated="false" mono :size="16" />
        <Tooltip v-if="author.key" :label="author.key">
          <span class="who" :class="{ key: author.isKey }">{{ author.name }}</span>
        </Tooltip>
        <span v-else class="who">{{ author.name }}</span>
      </template>
      <span v-if="at" class="time">{{ When.stamp(at) }}</span>
    </div>
    <MarkdownMessage :cast="cast" :conversation="conversation" :value="words" />
  </div>
</template>

<style scoped>
.mention {
  @apply box-border w-[min(--spacing(130),85%)] min-w-0 self-center rounded-xl bg-surface-raised px-3.5 py-3 [--ink-fill:var(--surface)];
}

.said {
  @apply flex max-w-[min(--spacing(130),100%)] min-w-0 flex-col gap-1.5 rounded-xl bg-surface-raised px-3.5 py-2.25 text-pretty;
}

.head {
  @apply flex min-w-0 items-center gap-1.5 ink-text-caption text-ink-secondary;
}

.who {
  @apply font-medium text-ink;
}

.time {
  @apply text-ink-tertiary tabular-nums;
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
