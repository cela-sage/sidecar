<script lang="ts" setup>
import { Paperclip } from "@lucide/vue";
import type { Component } from "vue";
import type { SessionCommand } from "~~/shared/types/command";
import type { AttachedFile } from "~~/shared/types/files";
import type { ElementPick } from "~~/shared/types/pick";
import { Handles, type RefKind } from "~~/shared/utils/handles";
import type { Tone, ToneRange } from "~/utils/channel-cast";
import type { ChannelPick } from "~/utils/channel-picker";
import type { MentionRow, Typed } from "~/utils/mentions";
import type { OrgConversation } from "~/utils/org";
import type { TaskMeta } from "~/utils/tasks";

export interface ComposerPieceItem {
  id: string;
  icon: Component;
  isMono?: boolean;
  label: string;
  pick?: ElementPick;
  preview?: string;
  tip?: string;
}

export interface ComposerRoster {
  offer: (query: string) => ChannelPick[];
  tones: (text: string) => ToneRange[];
}

const text = defineModel<string>({ required: true });
const {
  attached = [],
  candidates = [],
  commands = [],
  fillOnTab = false,
  isTall = false,
  label,
  opens = "up",
  pieces = [],
  placeholder,
  roster,
  tickets = [],
} = defineProps<{
  attached?: AttachedFile[];
  candidates?: OrgConversation[];
  commands?: SessionCommand[];
  fillOnTab?: boolean;
  isTall?: boolean;
  label: string;
  opens?: "up" | "down";
  pieces?: ComposerPieceItem[];
  placeholder: string;
  roster?: ComposerRoster;
  tickets?: TaskMeta[];
}>();
const emit = defineEmits<{ escape: []; files: [files: File[]]; fill: []; remove: [id: string]; send: [] }>();

interface Segment {
  text: string;
  kind: "text" | "mention" | "file";
  tone?: Tone | RefKind;
}

const box = useTemplateRef<HTMLTextAreaElement>("box");
const mirror = useTemplateRef<HTMLElement>("mirror");
const caret = ref(0);
const cursor = ref(0);
const isDismissed = ref(false);

const track = (): void => {
  caret.value = box.value?.selectionStart ?? text.value.length;
};

const focus = (): void => {
  box.value?.focus();
  track();
};

const focusEnd = (): void => {
  const end = text.value.length;
  box.value?.focus();
  box.value?.setSelectionRange(end, end);
  caret.value = end;
};

const edit = (change: (from: Typed) => Typed): void => {
  const next = change({ text: text.value, caret: caret.value });
  text.value = next.text;
  void nextTick(() => {
    box.value?.focus();
    box.value?.setSelectionRange(next.caret, next.caret);
    caret.value = next.caret;
  });
};

const complete = (row: SessionCommand): void => {
  const next = `/${row.name} `;
  edit(() => ({ text: next, caret: next.length }));
};

const {
  cursor: commandCursor,
  onKey: onCommandKey,
  rows: commandRows,
} = useSlashMenu({
  text: () => text.value,
  commands: () => SlashCommand.menu(commands),
  complete,
});

const picking = computed(() => {
  const hit = isDismissed.value ? undefined : Mentions.typing({ text: text.value, caret: caret.value });
  if (!hit || commandRows.value.length) return undefined;
  if (hit.symbol === "@" && attached.some((one) => one.name === hit.query)) return undefined;
  const isOffered = hit.symbol === "@" && roster ? true : Mentions.canOffer(hit.symbol, { candidates, tickets });
  return isOffered ? hit : undefined;
});
const isRoster = computed(() => !!roster && picking.value?.symbol === "@");
const picks = computed(() => (picking.value && isRoster.value ? (roster?.offer(picking.value.query) ?? []) : []));
const rows = computed(() =>
  picking.value && !isRoster.value ? Mentions.rowsOf({ ...picking.value, candidates, tickets }) : [],
);
const menu = computed(() => Mentions.menus[picking.value?.symbol ?? "@"]);
const choices = computed(() => (isRoster.value ? picks.value.length : rows.value.length));

const choose = (row: ChannelPick | MentionRow): void =>
  edit((from) => Mentions.put(from, "handle" in row ? row.handle : row.text));

const pickAt = (at: number): void => {
  const row = picks.value[at] ?? rows.value[at];
  if (row) choose(row);
};

const agentWords = computed(
  () => new Set(candidates.flatMap((one) => (one.agent ? [one.agent.name.toLowerCase(), one.key] : []))),
);

const handles = computed(() =>
  Handles.of(text.value)
    .filter((one) => agentWords.value.has(one.word.toLowerCase()))
    .map(({ start, end }) => ({ start, end, tone: "agent" as const })),
);

// The textarea draws no colour of its own, so this copy under it is what shows a mention or a file as one piece.
const segments = computed(() => {
  const named = roster ? roster.tones(text.value) : handles.value;
  const mentions = [
    ...named.map((one) => ({ ...one, kind: "mention" as const })),
    ...Mentions.of(text.value).map(({ kind, ...one }) => ({ ...one, kind: "mention" as const, tone: kind })),
  ];
  const marks = [
    ...mentions,
    ...Attachments.of(text.value, attached).map((one) => ({ ...one, kind: "file" as const, tone: undefined })),
  ].sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let at = 0;
  for (const one of marks) {
    if (one.start < at) continue;
    if (one.start > at) out.push({ text: text.value.slice(at, one.start), kind: "text" });
    out.push({ text: text.value.slice(one.start, one.end), kind: one.kind, ...(one.tone ? { tone: one.tone } : {}) });
    at = one.end;
  }
  if (at < text.value.length) out.push({ text: text.value.slice(at), kind: "text" });
  return out;
});

const scroll = (): void => {
  if (mirror.value && box.value) mirror.value.scrollTop = box.value.scrollTop;
};

const take = (event: ClipboardEvent | DragEvent, list?: FileList): void => {
  const files = [...(list ?? [])];
  if (!files.length) return;
  event.preventDefault();
  emit("files", files);
};

const onDragOver = (event: DragEvent): void => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
};

const STEPS: Partial<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

const onPeopleKey = (event: KeyboardEvent): boolean => {
  const step = STEPS[event.key];
  if (step) cursor.value = Math.min(Math.max(cursor.value + step, 0), Math.max(choices.value - 1, 0));
  else if ((event.key === "Enter" || event.key === "Tab") && cursor.value < choices.value) pickAt(cursor.value);
  else if (event.key === "Escape") isDismissed.value = true;
  else return false;
  event.preventDefault();
  return true;
};

const onKey = (event: KeyboardEvent): void => {
  if (event.isComposing) return;
  if (onCommandKey(event) || (picking.value && onPeopleKey(event))) return;
  if (event.key === "Escape") {
    event.preventDefault();
    emit("escape");
  } else if (event.key === "Tab" && fillOnTab && !event.shiftKey && !text.value.trim()) {
    event.preventDefault();
    emit("fill");
  } else if (isPlainEnter(event)) {
    event.preventDefault();
    emit("send");
  }
};

watch(text, () => {
  isDismissed.value = false;
  cursor.value = 0;
  void nextTick(track);
});

defineExpose({ edit, focus, focusEnd });
</script>

<template>
  <div class="composer-input" @dragover="onDragOver" @drop="take($event, $event.dataTransfer?.files)">
    <ComposerCommands
      v-if="commandRows.length"
      class="menu"
      :cursor="commandCursor"
      :data-opens="opens"
      :rows="commandRows"
      @pick="complete"
      @point="commandCursor = $event"
    />
    <ComposerRoster
      v-else-if="picking && isRoster"
      class="menu"
      :cursor="cursor"
      :data-opens="opens"
      :rows="picks"
      @pick="choose"
      @point="cursor = $event"
    />
    <ComposerMentions
      v-else-if="picking"
      class="menu"
      :cursor="cursor"
      :data-opens="opens"
      :label="menu.label"
      :none="menu.none"
      :rows="rows"
      @pick="choose"
      @point="cursor = $event"
    />
    <TransitionGroup v-if="pieces.length" class="pieces" name="piece" tag="div">
      <ComposerPiece
        v-for="one in pieces"
        :key="one.id"
        :icon="one.icon"
        :is-mono="one.isMono"
        :label="one.label"
        :pick="one.pick"
        :preview="one.preview"
        :tip="one.tip"
        @remove="emit('remove', one.id)"
      />
    </TransitionGroup>
    <div class="area" :data-tall="isTall">
      <div ref="mirror" class="mirror" aria-hidden="true">
        <template v-for="(one, at) in segments" :key="at"
          ><mark v-if="one.kind === 'mention'" class="mention" :data-tone="one.tone">{{ one.text }}</mark
          ><mark v-else-if="one.kind === 'file'" class="file"
            ><span class="at">@<Paperclip class="clip" /></span>{{ one.text.slice(1) }}</mark
          ><template v-else>{{ one.text }}</template></template
        >&#8203;
      </div>
      <textarea
        ref="box"
        v-model="text"
        :aria-label="label"
        class="box"
        rows="1"
        :placeholder="placeholder"
        @click="track"
        @keydown="onKey"
        @keyup="track"
        @paste="take($event, $event.clipboardData?.files)"
        @scroll="scroll"
      />
    </div>
  </div>
</template>

<style scoped>
.composer-input {
  @apply flex min-w-0 flex-col gap-1.5;
}

.menu {
  @apply absolute right-0 bottom-full left-0 z-3 mb-2;
}

.menu[data-opens="down"] {
  @apply top-full bottom-auto mt-2 mb-0;
}

.pieces {
  @apply flex flex-wrap gap-1.5;
}

.piece-enter-active {
  @apply transition-[opacity,transform] duration-150 ease-out;
}

.piece-enter-from {
  @apply scale-96 opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .piece-enter-from {
    @apply scale-100;
  }
}

.area {
  @apply relative;
}

.mirror,
.box {
  @apply m-0 box-border min-h-5.5 w-full border-0 p-0 font-sans ink-text-small leading-normal break-words whitespace-pre-wrap;
}

.mirror {
  @apply max-h-28 overflow-hidden text-ink;
}

.area[data-tall="true"] .mirror {
  @apply max-h-50;
}

.box {
  @apply absolute inset-0 resize-none overflow-y-auto bg-transparent text-transparent caret-ink outline-none placeholder:text-ink-tertiary;
}

.mention {
  @apply rounded-xs bg-surface-raised box-decoration-clone text-ink;
}

.mention[data-tone="boss"] {
  @apply bg-surface-raised text-danger;
}

.mention[data-tone="out"],
.mention[data-tone="conversation"] {
  @apply bg-surface-raised text-ink;
}

.mention[data-tone="ticket"] {
  @apply bg-surface-raised text-success;
}

.file {
  @apply rounded-xs bg-surface-raised box-decoration-clone text-ink-secondary;
}

/* The glyph sits over a transparent @, so the copy keeps the textarea's widths and the caret lines up. */
.at {
  @apply relative text-transparent;
}

.clip {
  @apply absolute top-1/2 left-1/2 size-3 -translate-1/2 text-ink-secondary;
}
</style>
