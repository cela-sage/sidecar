<script lang="ts" setup>
import { Icon, type IconName } from "@cela/design";
import type { SessionCommand } from "~~/shared/types/command";
import type { AttachedFile } from "~~/shared/types/file";
import type { ElementPick } from "~~/shared/types/pick";
import { Handles, type RefKind } from "~~/shared/utils/handles";
import type { Tone, ToneRange } from "~/utils/channel/cast";
import type { ChannelPick } from "~/utils/channel/picker";
import type { Typed } from "~/utils/mentions";
import type { OrgConversation } from "~/utils/org/seat";
import type { TaskMeta } from "~/utils/workstream/look";
import type { ViewBox } from "~/types/frame";

export interface ComposerPieceItem {
  canOpen?: boolean;
  id: string;
  icon: IconName;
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
  hasCommands = true,
  hasShell = true,
  isTall = false,
  label,
  menuTo,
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
  /** A composer whose words are only handed on offers no slash command and reads a leading ! as a ticket. */
  hasCommands?: boolean;
  hasShell?: boolean;
  isTall?: boolean;
  label: string;
  /** Where the open list stands, flat in that element, in place of floating over the input. */
  menuTo?: HTMLElement;
  opens?: "up" | "down";
  pieces?: ComposerPieceItem[];
  placeholder: string;
  roster?: ComposerRoster;
  tickets?: TaskMeta[];
}>();
const emit = defineEmits<{
  escape: [];
  files: [files: File[]];
  fill: [];
  open: [id: string, at: ViewBox];
  remove: [id: string];
  send: [];
}>();

interface Segment {
  text: string;
  kind: "text" | "mention" | "file";
  tone?: Tone | RefKind;
}

const box = useTemplateRef<HTMLTextAreaElement>("box");
const mirror = useTemplateRef<HTMLElement>("mirror");
const caret = ref(0);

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
  commands: () => (hasCommands ? SlashCommand.menu(commands) : []),
  complete,
});

const {
  choose,
  cursor,
  isRoster,
  menu,
  onKey: onMentionKey,
  picking,
  picks,
  rows,
} = useMentionMenu({
  typed: () => ({ text: text.value, caret: caret.value }),
  candidates: () => candidates,
  tickets: () => tickets,
  edit,
  attached: () => attached,
  roster: () => roster,
  isBlocked: () => !!commandRows.value.length,
  hasShell,
});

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

const onKey = (event: KeyboardEvent): void => {
  if (event.isComposing) return;
  if (onCommandKey(event) || onMentionKey(event)) return;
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

watch(text, () => void nextTick(track));

const isPicking = computed(() => !!commandRows.value.length || !!picking.value);

defineExpose({ edit, focus, focusEnd, isPicking });
</script>

<template>
  <div class="composer-input" @dragover="onDragOver" @drop="take($event, $event.dataTransfer?.files)">
    <Teleport defer :disabled="!menuTo" :to="menuTo ?? 'body'">
      <ComposerCommands
        v-if="commandRows.length"
        :class="{ menu: !menuTo }"
        :cursor="commandCursor"
        :data-opens="opens"
        :flat="!!menuTo"
        :rows="commandRows"
        @pick="complete"
        @point="commandCursor = $event"
      />
      <ComposerRoster
        v-else-if="picking && isRoster"
        :class="{ menu: !menuTo }"
        :cursor="cursor"
        :data-opens="opens"
        :flat="!!menuTo"
        :none="menu.none"
        :rows="picks"
        @pick="choose"
        @point="cursor = $event"
      />
      <ComposerMentions
        v-else-if="picking"
        :class="{ menu: !menuTo }"
        :cursor="cursor"
        :data-opens="opens"
        :flat="!!menuTo"
        :label="menu.label"
        :none="menu.none"
        :rows="rows"
        @pick="choose"
        @point="cursor = $event"
      />
    </Teleport>
    <TransitionGroup v-if="pieces.length" class="pieces" name="piece" tag="div">
      <ComposerPiece
        v-for="one in pieces"
        :key="one.id"
        :can-open="one.canOpen"
        :icon="one.icon"
        :is-mono="one.isMono"
        :label="one.label"
        :pick="one.pick"
        :preview="one.preview"
        :tip="one.tip"
        @open="emit('open', one.id, $event)"
        @remove="emit('remove', one.id)"
      />
    </TransitionGroup>
    <div class="area" :data-tall="isTall">
      <div ref="mirror" class="mirror" aria-hidden="true">
        <template v-for="(one, at) in segments" :key="at"
          ><mark v-if="one.kind === 'mention'" class="mention" :data-tone="one.tone">{{ one.text }}</mark
          ><mark v-else-if="one.kind === 'file'" class="file"
            ><span class="at">@<Icon class="clip" name="paperclip" :size="12" /></span>{{ one.text.slice(1) }}</mark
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
  @apply absolute top-auto right-0 bottom-full left-0 z-3 mb-2;
}

.menu[data-opens="down"] {
  @apply top-full bottom-auto mt-2 mb-0;
}

.pieces {
  @apply flex flex-wrap gap-1.5;
}

.piece-enter-active {
  @apply transition-[opacity,transform] duration-quick ease-out;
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
  @apply m-0 box-border min-h-5.5 w-full border-0 p-0 font-sans text-[15px] leading-[22px] break-words whitespace-pre-wrap;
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

.mention,
.file {
  @apply rounded-xs bg-[var(--ink-fill,var(--surface-raised))] box-decoration-clone text-ink;
}

.mention[data-tone="boss"] {
  @apply text-danger;
}

/* The glyph sits over a transparent @, so the copy keeps the textarea's widths and the caret lines up. */
.at {
  @apply relative text-transparent;
}

.clip {
  @apply absolute top-1/2 left-1/2 -translate-1/2 text-ink-secondary;
}
</style>
