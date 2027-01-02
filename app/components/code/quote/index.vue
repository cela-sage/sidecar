<script lang="ts" setup>
import { FileIcon, Icon, Tooltip } from "@cela/design";
import { Syntax } from "@cela/design/syntax";

const { code, conversation, path } = defineProps<{ code: string; conversation: string; path: string }>();

const FULL = 8;
const FIRST = 4;

const links = useLinks();
const events = useEvents();
const { busy } = $conversation();
const { picked, place } = $code();
const isWhole = ref(false);
const turn = ref(0);

const { data: standing } = useApi(() => api.conversation.quoted(conversation, { code, path }), {
  watch: () => [code, path, turn.value, !!busy.keys[conversation]?.doing],
});
events.on("git.changed", () => (turn.value += 1));

const text = computed(() => CodeRows.dedented(code));
const lines = useCodeTokens(() => ({ language: Syntax.languageOf(path), text: text.value }));
const shown = computed(() => (isWhole.value || lines.value.length <= FULL ? lines.value : lines.value.slice(0, FIRST)));
const hidden = computed(() => lines.value.length - shown.value.length);

const by = computed(() => (standing.value?.kind === "changed" ? standing.value.by : undefined));
const from = computed(() => (standing.value?.kind === "here" ? standing.value.from : by.value?.at.line));
const last = computed(() => (from.value ?? 1) + lines.value.length - 1);
const span = computed(() => {
  if (!from.value) return "";
  return last.value === from.value ? `line ${from.value}` : `lines ${from.value} to ${last.value}`;
});
const folder = computed(() => homePath(path.slice(0, Math.max(path.lastIndexOf("/"), 1))));

const since = computed(() => {
  if (!by.value) return "Changed since";
  const { commit } = by.value;
  return commit ? `Changed since by ${commit.maker?.face.name ?? commit.author}` : "Changed since, not committed yet";
});
const change = computed(() => (by.value && place.folders.includes(by.value.folder) ? by.value : undefined));

const open = (): void => {
  const { kind, path: now = path } = standing.value ?? {};
  void links.open(now, kind === "here" && from.value ? { lines: [from.value, last.value] } : {});
};
</script>

<template>
  <ConversationBubble data-region="attached-code">
    <div class="quote">
      <div class="head">
        <FileIcon :name="path" />
        <Tooltip :label="folder">
          <button class="name plain-button focusable" type="button" @click="open">{{ basename(path) }}</button>
        </Tooltip>
        <span class="span">{{ span }}</span>
      </div>
      <CodeQuoteRows :from="from" :has-room="!standing" :last="last" :lines="shown" />
      <button
        v-if="hidden || isWhole"
        :aria-expanded="isWhole"
        class="foot plain-button focusable"
        type="button"
        @click="isWhole = !isWhole"
      >
        {{ isWhole ? "Fewer lines" : plural(hidden, "more line") }}
        <Icon class="turn" :data-open="isWhole" name="chevronDown" :size="14" />
      </button>
      <button
        v-if="standing?.kind === 'changed'"
        class="foot plain-button focusable"
        :disabled="!change"
        type="button"
        @click="change && picked.openChanged(change)"
      >
        <Icon name="gitBranch" :size="14" />
        {{ since }}
        <Icon v-if="change" name="chevronRight" :size="14" />
      </button>
    </div>
  </ConversationBubble>
</template>

<style scoped>
.quote {
  @apply -mx-2 mb-(--stamp-line,0px) flex min-w-0 flex-col gap-2 rounded-lg bg-surface px-3 py-2.5;
}

.head {
  @apply flex min-w-0 items-center gap-2;
}

.name {
  @apply min-w-0 truncate rounded-sm ink-text-small-strong text-ink;
}

.name:hover {
  @apply underline underline-offset-2;
}

.span {
  @apply flex-none ink-text-small text-ink-tertiary;
}

.foot {
  @apply flex items-center gap-1.5 self-start rounded-sm ink-text-small text-ink-secondary;
}

.foot:enabled:hover {
  @apply text-ink;
}

.turn {
  @apply transition-transform duration-quick ease-out;
}

.turn[data-open="true"] {
  @apply rotate-180;
}
</style>
