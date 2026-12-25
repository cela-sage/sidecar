<script lang="ts" setup>
import { useNow } from "@vueuse/core";
import { clamp } from "es-toolkit";
import { stepKeys, useShortcuts } from "~/composables/chrome/shortcut";

const sidecar = $sidecar();
const shown = useFaceShown();
const history = useHistory();
const review = $review();
const now = useNow({ interval: 30_000 });
const body = useTemplateRef<HTMLElement>("body");
const inView = ref<string>();
const isChangesOnly = ref(false);
// The turn picked when changes only went on stays listed until the reader moves.
const kept = ref<number>();

const turn = computed(() => history.picked.value);
const asked = computed(() => history.turns.value.filter((one) => !one.isOpen).length);
const visible = computed(() =>
  history.turns.value.filter(
    (one) => !isChangesOnly.value || one.files.length || one.state !== "done" || one.turn === kept.value,
  ),
);
const at = computed(() => visible.value.findIndex((one) => one.turn === turn.value?.turn));

// The agent is named where the conversation has one, and Claude Code, the engine, where it has none.
// Receipts only see deletes done with rm, so a command may have written what History can't show.
const quiet = computed(() => {
  if (!turn.value) return "";
  const who = sidecar.session?.agent?.name ?? "Claude Code";
  const { commands, isOpen, state, turn: number } = turn.value;
  const later = `, and its changes show up here as ${who} makes them`;
  const label = isOpen ? "This work" : `Turn ${number}`;
  if (state === "running") return `${label} is still running${later}`;
  if (state === "waiting") return `${label} is waiting on you${later}`;
  if (commands)
    return `${who} made no edits in this turn, and History can't see what its ${plural(commands, "command")} wrote`;
  return `${who} read and answered, and changed no file in this turn`;
});

const pick = (next: number): void => {
  kept.value = undefined;
  history.pick(next);
};

const step = (by: number): void => {
  const rows = visible.value;
  const next = rows[clamp(Math.max(at.value, 0) + by, 0, rows.length - 1)];
  if (next && next.turn !== turn.value?.turn) pick(next.turn);
};

const showFile = (path: string): void => {
  const section = body.value?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`);
  if (!body.value || !section) return;
  body.value.scrollTop = section.offsetTop;
  inView.value = path;
};

// Follows whichever file header the diff has scrolled under, so the list marks what is on screen.
const onScroll = (): void => {
  if (!body.value) return;
  const { scrollTop } = body.value;
  const sections = [...body.value.querySelectorAll<HTMLElement>("[data-path]")];
  const last = sections.findLast(({ offsetTop }) => offsetTop <= scrollTop + 4);
  inView.value = last?.dataset.path ?? turn.value?.files[0]?.path;
};

watch(isChangesOnly, (on) => (kept.value = on ? turn.value?.turn : undefined));
watch(
  () => turn.value?.turn,
  () => {
    inView.value = turn.value?.files[0]?.path;
    void nextTick(() => {
      if (body.value) body.value.scrollTop = 0;
    });
  },
  { immediate: true },
);

useShortcuts(stepKeys(step), {
  activeOn: "Focus",
  target: useFaceRoot(),
  when: () => shown.value && !sidecar.failure,
});
</script>

<template>
  <FaceSplit data-region="history" :count="asked" icon="history" label="Turns" :picked="!!turn" region="history-turns">
    <template #list>
      <VersionTurns
        v-model:is-changes-only="isChangesOnly"
        :history="history"
        :in-view="inView"
        :now="now.getTime()"
        :shown="visible"
        @file="showFile"
        @pick="pick"
      />
    </template>

    <div class="pane" data-region="history-changes">
      <template v-if="turn">
        <VersionHead
          :is-newest="at <= 0"
          :is-oldest="at < 0 || at >= visible.length - 1"
          :now="now.getTime()"
          :turn="turn"
          @step="step"
        />

        <div v-if="history.capped.value" class="notice" role="status">
          The version store hit its size budget for this conversation, so some files were never kept. Anything missing
          below is missing from the store, not from the conversation.
        </div>

        <template v-if="turn.files.length">
          <div class="heads mono-meta">
            <span>Before {{ Turns.pointOf(turn) }}</span>
            <span>After {{ Turns.pointOf(turn) }}</span>
          </div>
          <div ref="body" class="changes" @scroll.passive="onScroll">
            <VersionFile
              v-for="file in turn.files"
              :key="file.path"
              :body="history.bodyOf(file)"
              :cwd="sidecar.session?.folder"
              :file="file"
              :is-compact="review.isCompact"
              :is-restoring="history.restoring.value === file.path"
              :is-wrapped="review.isWrapped"
              :notice="history.notices.value[file.path]"
              :plan="history.planOf(file)"
              :turn="turn"
              @restore="(force) => history.restore(file, force)"
              @undo="history.undo(file)"
            />
          </div>
        </template>
        <p v-else class="state-pane">{{ quiet }}</p>
      </template>

      <p v-else-if="history.loading.value" class="state-pane ink-breathe">Reading the turns…</p>
      <p v-else class="state-pane">Pick a turn to see what it changed</p>
    </div>
  </FaceSplit>
</template>

<style scoped>
.pane {
  @apply flex min-h-0 flex-col overflow-hidden bg-surface-raised [--ink-fill:var(--surface)];
}

.notice {
  @apply m-2 flex flex-none items-center gap-2 rounded-xl bg-surface ink-text-body;
}

.heads {
  @apply grid flex-none grid-cols-2 border-b border-b-line bg-surface-raised py-1.25 pr-0 pl-13.5 text-ink-tertiary normal-case;
}

.changes {
  @apply relative min-h-0 flex-1 overflow-y-auto bg-surface-raised pb-(--float-clear);
}
</style>
