<script lang="ts" setup>
import { Copy, Play } from "@lucide/vue";
import { useIntervalFn, useResizeObserver } from "@vueuse/core";
import { ShellBlock as Block } from "~/utils/shell-block";

const { isOpen = false, language, text } = defineProps<{ isOpen?: boolean; language?: string; text: string }>();

const FOLDED_PX = 260;

const conversation = inject(ProseKeys.conversation, undefined);
const ends = inject(ProseKeys.shellEnds, undefined);
const chrome = useChrome();
const presence = $presence();
const sc = useSidecar();
const shell = $shell();
const root = useTemplateRef<HTMLElement>("root");
const body = useTemplateRef<HTMLElement>("body");
const isTall = ref(false);
const isRead = ref(false);
const highlighted = ref<string[]>([]);

const lines = computed(() => text.replace(/\n$/, "").split("\n"));
const command = computed(() => Block.commandOf(text));
const hasHidden = computed(() => Block.holdsHidden(text));
const isBang = computed(() => Block.isBang(text));
const gate = useShellGate(command, root);
const where = computed(() => {
  const cwd = sc.sessions.value.find((one) => one.key === conversation)?.cwd;
  return cwd ? `in ${SessionRules.folderOf(cwd)}` : "";
});

const live = computed(() =>
  conversation
    ? shell.of(conversation).findLast((run) => run.command === command.value && run.state !== "landed")
    : undefined,
);
const end = computed(() => ends?.value.get(command.value));
const isRunning = computed(() => live.value?.state === "running" || live.value?.state === "landing");
const now = ref(Date.now());
const clock = useIntervalFn(() => (now.value = Date.now()), 1000, { immediate: false });
watch(isRunning, (is) => (is ? clock.resume() : clock.pause()), { immediate: true });
const status = computed(() => {
  if (isOpen) return undefined;
  if (live.value) return ShellLooks.runBlockStatus(live.value, now.value - live.value.startedAt);
  if (end.value) return ShellLooks.blockStatus(end.value);
  return presence.isOffline ? { text: "Offline", tone: "muted" as const } : undefined;
});
const isCancellable = computed(() => live.value?.state === "waiting");
const hasRun = computed(() => !isOpen && !isCancellable.value && !isRunning.value);
const asleep = computed(() => {
  if (hasHidden.value) return "Copy it, and check it in a terminal";
  if (presence.isOffline) return "Resume this conversation first";
  return isTall.value && !isRead.value ? "Read all of it first" : undefined;
});
const warn = computed(() =>
  hasHidden.value ? "This holds characters you can't see, marked here, so it doesn't run from here." : gate.warn.value,
);
const runLabel = computed(() => {
  if (gate.warn.value) return "Run anyway";
  return end.value || live.value ? "Run again" : "Run";
});
const runTip = computed(() => {
  if (asleep.value) return asleep.value;
  if (gate.warn.value)
    return "A rule says no and a terminal's ! does not ask it, so this one says what you are overruling";
  const what = isBang.value ? ` for ${command.value}` : "";
  return `Opens a terminal here${what}, in this conversation's folder, and the model answers when it ends`;
});

const press = (): void => {
  if (asleep.value || !conversation) return;
  void shell.run({ key: conversation, command: command.value, isInBlock: true });
};

const copy = async (): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
    chrome.toast("Copied");
  } catch {
    chrome.toast("The clipboard refused the copy", "destructive");
  }
};

const measure = (): void => {
  isTall.value = !!body.value && body.value.scrollHeight > FOLDED_PX;
};

watch(
  lines,
  async (now) => {
    highlighted.value = await Promise.all(now.map((line) => Syntax.code(line, "bash")));
  },
  { immediate: true },
);

useResizeObserver(body, measure);
</script>

<template>
  <figure ref="root" class="block">
    <figcaption class="bar">
      <span class="language">{{ isBang ? "" : language }}</span>
      <span
        class="where"
        :data-tip="where && !isOpen ? `It runs in this conversation's folder, which /cd moves` : undefined"
      >
        {{ isOpen ? "" : where }}
      </span>
      <span
        v-if="status"
        class="status"
        :class="{ shimmer: status.tone === 'live' }"
        :data-tone="status.tone"
        role="status"
      >
        {{ status.text }}
      </span>
      <UiButton
        v-if="isCancellable && live"
        data-tip="It won't run"
        size="xs"
        variant="outline"
        @click="shell.cancel(live)"
      >
        Cancel
      </UiButton>
      <UiButton
        v-if="hasRun"
        :aria-disabled="!!asleep"
        class="run"
        :data-asleep="!!asleep"
        :data-tip="runTip"
        :icon="Play"
        size="xs"
        variant="outline"
        @click="press"
      >
        {{ runLabel }}
      </UiButton>
      <UiIconButton aria-label="Copy" data-tip="Copy" :icon="Copy" size="xs" @click="copy" />
    </figcaption>
    <div v-if="warn" class="warn" role="status">{{ warn }}</div>
    <div ref="body" class="body" :data-folded="isTall && !isRead">
      <div v-for="(line, at) in lines" :key="at" class="line">
        <span v-if="lines.length > 1" aria-hidden="true" class="number">{{ at + 1 }}</span>
        <span v-if="hasHidden" class="code">
          <template v-for="(piece, index) in Block.piecesOf(line)" :key="index">
            <span v-if="piece.isHidden" class="hidden-mark">{{ piece.text }}</span>
            <template v-else>{{ piece.text }}</template>
          </template>
        </span>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <span v-else-if="highlighted[at] !== undefined" class="code" v-html="highlighted[at]" />
        <span v-else class="code">{{ line }}</span>
      </div>
    </div>
    <button
      v-if="isTall"
      class="read plain-button focusable"
      :data-tip="isRead ? 'Fold it' : 'Read all of it, and Run wakes'"
      type="button"
      @click="isRead = !isRead"
    >
      {{ isRead ? "Fold" : "Read all" }}
    </button>
  </figure>
</template>

<style scoped>
.block {
  @apply mx-0 mt-0 mb-2 flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-sunken;
}

.bar {
  @apply flex h-8.5 flex-none items-center gap-2 border-b border-b-border pr-1.5 pl-3.5;
}

.language {
  @apply flex-none typo-mono-micro font-mono font-medium text-subtle;
}

.where {
  @apply min-w-0 flex-1 truncate typo-mono-micro font-mono text-subtle;
}

.status {
  @apply flex-none typo-meta font-medium text-muted;
}

.status[data-tone="error"] {
  @apply text-error;
}

.run :deep(svg) {
  @apply fill-current;
}

.run[data-asleep="true"] {
  @apply cursor-default opacity-45;
}

.warn {
  @apply border-b border-b-border bg-warning-soft px-3.5 py-2 typo-caption text-pretty text-fg;
}

.body {
  @apply box-border px-3.5 py-2.5;
}

.body[data-folded="true"] {
  @apply max-h-65 overflow-hidden;
  mask-image: linear-gradient(to bottom, black calc(100% - --spacing(10)), transparent);
}

.line {
  @apply flex gap-2.5 typo-mono-meta font-mono leading-5;
}

.number {
  @apply w-4.5 flex-none text-right text-subtle select-none;
}

.code {
  @apply block min-w-0 flex-1 wrap-anywhere whitespace-pre-wrap;
  padding-left: 3ch;
  text-indent: -3ch;
}

.hidden-mark {
  @apply bg-error-soft text-error;
}

.read {
  @apply mx-3.5 mb-2.5 self-start border-0 bg-transparent p-0 typo-meta font-semibold text-primary-deep;
}

@media (hover: hover) and (pointer: fine) {
  .read:hover {
    @apply text-primary;
  }
}
</style>
