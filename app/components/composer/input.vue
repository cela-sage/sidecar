<script lang="ts" setup>
import type { IconName } from "@cela/design";
import { sortBy } from "es-toolkit";
import type { SessionCommand } from "~~/shared/types/command";
import type { ElementPick } from "~~/shared/types/pick";
import { Handles, type RefKind } from "~~/shared/utils/handles";
import type { Tone, ToneRange } from "~/utils/channel/cast";
import type { MentionSign, Typed } from "~/utils/mentions";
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

/** Who hears a post here: a member's name is always the member's, and @all reaches them all. */
export interface ComposerRoster {
  members: string[];
  tones: (text: string) => ToneRange[];
}

const text = defineModel<string>({ required: true });
const {
  candidates = [],
  commands,
  hasShell = false,
  isTall = false,
  label,
  pieces = [],
  placeholder,
  roster,
  runsCommands = false,
  shelf,
  tickets = [],
} = defineProps<{
  candidates?: OrgConversation[];
  commands?: SessionCommand[];
  /** A leading ! runs in a terminal here, so a ticket is offered from the second word on. */
  hasShell?: boolean;
  isTall?: boolean;
  label: string;
  pieces?: ComposerPieceItem[];
  placeholder: string;
  roster?: ComposerRoster;
  /** A command picked here is sent at once, where one typed to many needs a name first. */
  runsCommands?: boolean;
  /** Where the open list stands inside the prompt, in place of floating over the input. */
  shelf?: HTMLElement;
  tickets?: TaskMeta[];
}>();
const emit = defineEmits<{
  escape: [event: KeyboardEvent];
  files: [files: File[]];
  list: [];
  open: [id: string, at: ViewBox];
  remove: [id: string];
  send: [];
}>();

interface Segment {
  text: string;
  kind: "text" | "mention";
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

const tree = useOrgTree();
const front = $frontProject();

const sources = computed(() => ({
  candidates,
  commands: commands ? SlashCommand.menu(commands) : [],
  domains: tree.value.projects.find((one) => one.project.key === front.project?.key)?.domains ?? [],
  members: roster?.members,
  seatOf: (key: string) => Org.seatOf(tree.value, key),
  tickets,
}));

const {
  cursor,
  dismiss,
  onKey: onPickKey,
  pick,
  picks,
  start,
} = usePromptMenu({
  typed: () => ({ text: text.value, caret: caret.value }),
  sources: () => sources.value,
  edit,
  hasShell: () => hasShell,
  send: runsCommands ? () => emit("send") : undefined,
});

const signs = computed(() => Mentions.signsOf(sources.value));

const agentWords = computed(
  () => new Set(candidates.flatMap((one) => (one.agent ? [one.agent.name.toLowerCase(), one.key] : []))),
);

const handles = computed(() =>
  Handles.of(text.value)
    .filter((one) => agentWords.value.has(one.word.toLowerCase()))
    .map(({ start, end }) => ({ start, end, tone: "agent" as const })),
);

// The textarea draws no colour of its own, so this copy under it is what shows a mention or a file as one piece.
const segments = computed((): Segment[] => {
  const named = roster ? roster.tones(text.value) : handles.value;
  const files = Mentions.of(text.value).map(({ kind, ...one }) => ({ ...one, tone: kind }));
  return Spans.cut({
    text: text.value,
    spans: sortBy([...named, ...files], ["start"]),
    partOf: ({ tone }, raw): Segment => ({ text: raw, kind: "mention", tone }),
    wordsOf: (words) => ({ text: words, kind: "text" }),
  });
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
  if (onPickKey(event)) return;
  if (event.key === "Escape") {
    event.preventDefault();
    emit("escape", event);
  } else if (isPlainEnter(event)) {
    event.preventDefault();
    if (!event.repeat) emit("send");
  }
};

watch(text, () => void nextTick(track));
watch(
  () => !!picks.value.length,
  (isOpen) => {
    if (isOpen) emit("list");
  },
);

defineExpose({ dismiss, focus, focusEnd, signs, start: (sign: MentionSign): void => start(sign) });
</script>

<template>
  <div class="composer-input" @dragover="onDragOver" @drop="take($event, $event.dataTransfer?.files)">
    <ComposerShelf :open="!!picks.length" :to="shelf">
      <ComposerPicks :cursor="cursor" :flat="!!shelf" :picks="picks" @pick="pick" @point="cursor = $event" />
    </ComposerShelf>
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
        <template v-for="(one, at) in segments" :key="at">
          <mark v-if="one.kind === 'mention'" class="mention" :data-tone="one.tone">{{ one.text }}</mark>
          <template v-else>{{ one.text }}</template>
        </template>
        <span>&#8203;</span>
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
  @apply m-0 box-border min-h-6 w-full border-0 p-0 ink-text-body-lg break-words whitespace-pre-wrap;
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
  @apply rounded-xs bg-[var(--ink-fill,var(--surface-raised))] box-decoration-clone text-ink;
}

.mention[data-tone="user"] {
  @apply text-danger;
}
</style>
