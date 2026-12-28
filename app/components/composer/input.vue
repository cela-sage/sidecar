<script lang="ts" setup>
import type { IconName } from "@cela/design";
import { sortBy } from "es-toolkit";
import type { SessionCommand } from "~~/shared/types/command";
import type { ElementPick } from "~~/shared/types/pick";
import { usePromptEditor } from "~/composables/editor/prompt";
import type { PromptName } from "~/utils/composer";
import type { EditorKind } from "~/utils/editor";
import type { MentionSign } from "~/utils/mentions";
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
  members: string[];
  namesIn: (said: string) => PromptName[];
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
  hasShell?: boolean;
  isTall?: boolean;
  label: string;
  pieces?: ComposerPieceItem[];
  placeholder: string;
  roster?: ComposerRoster;
  runsCommands?: boolean;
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

const KINDS: readonly EditorKind[] = [
  { name: "list", tag: "ul" },
  { name: "list", tag: "ol" },
  { name: "quote" },
  { name: "code" },
];

const root = useTemplateRef<HTMLElement>("root");
const box = useTemplateRef<HTMLElement>("box");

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

const signs = computed(() => Mentions.signsOf(sources.value));

const isShell = (said: string): boolean => hasShell && ShellBlock.isBang(said);

const namesIn = computed(() => {
  const teams = sources.value.domains.flatMap((domain) => domain.teams.map(({ meta }) => meta));
  const called = roster?.namesIn ?? ((said: string) => PromptNames.agents(said, candidates));
  return (said: string): PromptName[] => {
    if (isShell(said)) return [];
    const names = [...called(said), ...PromptNames.channels(said, teams), ...PromptNames.refs(said, candidates)];
    return sortBy(names, ["start"]);
  };
});

const onKey = (event: KeyboardEvent): boolean => {
  if (menu.onKey(event)) return true;
  if (event.key === "Escape") emit("escape", event);
  else if (!isPlainEnter(event)) return false;
  else if (!event.repeat) emit("send");
  return true;
};

const { edit, editor, focus, focusEnd, isBare, isPlain, typed } = usePromptEditor({
  element: () => box.value ?? undefined,
  isCommand: (said) => isShell(said) || (!!commands && SlashCommand.isCall(said)),
  label: () => label,
  onKey,
  text,
  namesIn,
});

const menu = usePromptMenu({
  typed: () => typed.value,
  sources: () => sources.value,
  edit,
  hasShell: () => hasShell,
  send: runsCommands ? () => emit("send") : undefined,
});
const { cursor, dismiss, pick, picks, start } = menu;

const take = (event: ClipboardEvent | DragEvent, list?: FileList): void => {
  const files = [...(list ?? [])];
  if (!files.length) return;
  event.preventDefault();
  emit("files", files);
};

const onDragOver = (event: DragEvent): void => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
};

watch(
  () => !!picks.value.length,
  (isOpen) => {
    if (isOpen) emit("list");
  },
);

defineExpose({ dismiss, focus, focusEnd, signs, start: (sign: MentionSign): void => start(sign) });
</script>

<template>
  <div ref="root" class="composer-input" @dragover="onDragOver" @drop="take($event, $event.dataTransfer?.files)">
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
    <div class="area" :data-tall="isTall" @paste="take($event, $event.clipboardData?.files)">
      <span v-if="isBare" aria-hidden="true" class="placeholder">{{ placeholder }}</span>
      <div ref="box" class="box" />
    </div>
    <EditorMenuToolbar v-if="editor && root" :editor="editor" :home="root" :is-off="isPlain" :kinds="KINDS" />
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
  @apply relative max-h-28 min-h-6 overflow-y-auto ink-text-body-lg text-ink;
}

.area[data-tall="true"] {
  @apply max-h-50;
}

.placeholder {
  @apply pointer-events-none absolute inset-x-0 top-0 truncate text-ink-tertiary;
}

.box :deep(.ProseMirror) {
  @apply min-h-6 break-words whitespace-pre-wrap caret-ink outline-none;
}

.box :deep(p) {
  @apply m-0;
}

.box :deep(strong) {
  @apply font-medium;
}

.box :deep(a) {
  @apply text-ink underline underline-offset-2;
}

.box :deep(code) {
  @apply ink-text-caption font-mono;
}

.box :deep(ul) {
  @apply m-0 list-disc pl-5.5;
}

.box :deep(ol) {
  @apply m-0 list-decimal pl-5.5;
}

.box :deep(blockquote) {
  @apply ink-quote m-0;
}

.box :deep(pre) {
  @apply my-1 overflow-x-auto rounded-lg bg-surface px-2.5 py-2 whitespace-pre;
}
</style>
