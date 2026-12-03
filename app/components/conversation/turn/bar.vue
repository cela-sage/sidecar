<script lang="ts" setup>
import type { RunningKind, RunningRow } from "~~/shared/types/turn";

const GROUPS: { kind: RunningKind; title: string }[] = [
  { kind: "agent", title: "Agents" },
  { kind: "shell", title: "Shells" },
];

const chrome = useChrome();
const dock = $dock();
const layout = $layout();
const sc = useSidecar();
const turn = $turn();
const popover = useTemplateRef<{ close: () => void }>("popover");

const stopping = ref<string>();

const board = computed(() => {
  if (turn.team?.tasks.length) return TurnBoard.teamOf(turn.team, { me: "", isWaiting: () => false, leadName: "" });
  return TurnBoard.isLive(turn.board) ? TurnBoard.of(turn.board, { isRunning: false, isWhole: false }) : undefined;
});
const count = computed(() => TurnFigures.runningCount(turn.running, layout.isFolded));
const groups = computed(() =>
  GROUPS.map((group) => ({ ...group, rows: turn.running.filter((row) => row.kind === group.kind) })).filter(
    (group) => group.rows.length,
  ),
);

const openRun = async ({ id }: RunningRow): Promise<void> => {
  const key = sc.sessionKey.value;
  if (!key) return;
  popover.value?.close();
  await dock.openAgentShell(key, id).catch(() => chrome.toast("Its output did not open in Run", "destructive"));
};

const stop = async ({ id }: RunningRow): Promise<void> => {
  stopping.value = id;
  const deny = await turn.stop(id);
  stopping.value = undefined;
  if (deny) chrome.toast(deny, "destructive");
};
</script>

<template>
  <div class="marks" role="group" aria-label="This conversation" data-region="turn-bar">
    <span
      v-if="turn.state.usd"
      class="mark"
      data-region="turn-cost"
      data-tip="What this conversation has cost so far, sub agents included, at list prices"
      >{{ TurnFigures.money(turn.state.usd) }}</span
    >
    <button
      v-if="board"
      class="mark plain-button focusable"
      type="button"
      :data-tip="`${board.countTip} · ${turn.isFolded ? 'opens' : 'folds'} the board`"
      @click="turn.fold()"
    >
      {{ board.count }}
    </button>
    <UiPopover v-if="turn.running.length" ref="popover" :estimated-height="320" placement="bottom" width="w-110">
      <template #trigger="{ open }">
        <button
          class="mark plain-button focusable"
          aria-haspopup="dialog"
          data-live="true"
          data-tip="What runs in the background"
          type="button"
          :aria-expanded="open"
          :data-open="open"
        >
          {{ count }}
        </button>
      </template>
      <div class="panel" role="dialog" aria-label="In the background">
        <header class="head">
          <span class="title">In the background</span>
          <span class="where">this conversation</span>
        </header>
        <div class="rows">
          <template v-for="group in groups" :key="group.kind">
            <div class="group">
              <span>{{ group.title }}</span>
              <span class="group-count">{{ group.rows.length }}</span>
            </div>
            <div v-for="row in group.rows" :key="row.id" class="row">
              <button
                v-if="row.kind === 'shell'"
                class="words plain-button focusable"
                data-tip="Opens its output in Run"
                type="button"
                @click="openRun(row)"
              >
                <span class="name" :data-kind="row.kind">{{ row.name }}</span>
                <span class="row-meta">{{ TurnFigures.rowMeta(row, turn.now) }}</span>
              </button>
              <div v-else class="words">
                <span class="name" :data-kind="row.kind">{{ row.name }}</span>
                <span class="row-meta">{{ TurnFigures.rowMeta(row, turn.now) }}</span>
              </div>
              <UiButton
                :data-tip="row.canStop ? `Stops this ${row.kind}` : 'Stop its workflow from /workflows'"
                :disabled="!row.canStop || stopping === row.id"
                size="xs"
                variant="outline"
                @click="stop(row)"
              >
                Stop
              </UiButton>
            </div>
          </template>
        </div>
        <footer class="foot">What ended is in /tasks and /workflows.</footer>
      </div>
    </UiPopover>
  </div>
</template>

<style scoped>
.marks {
  @apply ml-auto flex items-center gap-0.5;
}

.mark {
  @apply inline-flex h-7 flex-none items-center gap-1.5 rounded-md border-0 bg-transparent px-2 ink-text-meta font-medium whitespace-nowrap text-ink-secondary;
}

.mark[data-live="true"],
.mark[data-open="true"] {
  @apply text-ink;
}

.mark[data-open="true"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  button.mark:hover {
    @apply bg-surface-raised text-ink;
  }

  .row:hover {
    @apply bg-surface-raised;
  }
}

.panel {
  @apply flex flex-col overflow-hidden;
}

.head {
  @apply box-border flex h-9.5 items-center gap-2 border-b border-b-border px-3.5;
}

.title {
  @apply ink-text-caption font-medium;
}

.where {
  @apply ink-text-meta font-medium tracking-wider text-ink-secondary;
}

.rows {
  @apply flex max-h-80 flex-col overflow-y-auto px-1.5 pt-1 pb-1.5;
}

.group {
  @apply flex items-center gap-2 px-2 pt-2.5 pb-1 mono-meta text-ink-tertiary;
}

.group-count {
  @apply tracking-normal;
}

.row {
  @apply box-border flex min-h-11 items-center gap-2.5 rounded-md px-2 py-1;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-px;
}

button.words {
  @apply text-left;
}

.name {
  @apply overflow-hidden ink-text-small font-medium whitespace-nowrap;
  mask-image: linear-gradient(to right, black calc(100% - 16px), transparent);
}

.name[data-kind="shell"] {
  @apply ink-text-meta font-medium;
}

.row-meta {
  @apply ink-text-meta whitespace-nowrap text-ink-secondary tabular-nums;
}

.foot {
  @apply border-t border-t-border px-3.5 pt-2 pb-2.5 ink-text-caption leading-snug text-ink-secondary;
}
</style>
