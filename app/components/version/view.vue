<script lang="ts" setup>
// Receipts only see deletes done with rm, so a command may have written what History can't show.
import { Badge, Button, Chip, Tooltip, Trace } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import { useNow } from "@vueuse/core";

const sc = useSidecar();
const shown = useFaceShown();
const history = useHistory();
const review = useReview();
const now = useNow({ interval: 30_000 });

const isChangesOnly = ref(false);
// The turn picked when changes only went on stays listed until the reader moves.
const kept = ref<number>();
const inView = ref<string>();
const isAskOpen = ref(false);
const isReplyOpen = ref(false);
const listEl = useTemplateRef<HTMLElement>("listEl");
const bodyEl = useTemplateRef<HTMLElement>("bodyEl");

const turn = computed(() => history.picked.value);
const session = computed(() => sc.sessions.value.find((one) => one.key === sc.sessionKey.value));
const cwd = computed(() => session.value?.cwd);
const face = computed(() =>
  faceOf({
    name: session.value?.agent?.name ?? "Claude",
    role: session.value?.seat?.role,
  }),
);
// The turn reads as the conversation drew it: its work folded to one trace line, then the words it ended on.
const reply = computed(() => {
  const rows = turn.value?.reply ?? [];
  const said = rows.findLast((row) => row.role === "assistant" && row.kind !== "acting" && row.text.trim());
  const work = rows.filter((row) => row !== said && row.role === "assistant");
  const results = new Map(rows.flatMap((row) => (row.role === "system" && row.ref ? [[row.ref, row] as const] : [])));
  return rows.length ? { results, said, work } : undefined;
});
const replyLine = computed(
  () => reply.value?.said?.text.split("\n").find((line) => line.trim()) ?? ToolGroup.summaryOf(reply.value?.work ?? []),
);
const asked = computed(() => history.turns.value.filter((one) => !one.isOpen).length);

const visible = computed(() =>
  history.turns.value.filter(
    (one) => !isChangesOnly.value || one.files.length || one.state !== "done" || one.turn === kept.value,
  ),
);

// The divider sits under the turns that landed since the reader last looked, and only when some did.
const dividerAt = computed(() => {
  const seen = history.seen.value;
  const [first] = visible.value;
  if (!seen || !first || first.turn <= seen) return undefined;
  return visible.value.find((one) => one.turn <= seen)?.turn;
});

const at = computed(() => visible.value.findIndex((one) => one.turn === turn.value?.turn));
const isNewest = computed(() => at.value <= 0);
const isOldest = computed(() => at.value < 0 || at.value >= visible.value.length - 1);

const eyebrow = computed(() => {
  const one = turn.value;
  if (!one) return "";
  return `${one.isOpen ? `After turn ${one.turn - 1}` : `Turn ${one.turn}`} · ${When.age(one.at, now.value)}`;
});

const sides = computed(() => {
  const point = turn.value?.isOpen ? "this work" : `turn ${turn.value?.turn}`;
  return [`Before ${point}`, `After ${point}`];
});

// The agent is named where the conversation has one, and Claude Code, the engine, where it has none.
const who = computed(() => session.value?.agent?.name ?? "Claude Code");

const quiet = computed(() => {
  const one = turn.value;
  if (!one || one.files.length) return "";
  const label = one.isOpen ? "This work" : `Turn ${one.turn}`;
  if (one.state === "running") return `${label} is still running, and its changes show up here as ${who.value} makes them`;
  if (one.state === "waiting") return `${label} is waiting on you, and its changes show up here as ${who.value} makes them`;
  if (one.commands)
    return `${who.value} made no edits in this turn, and History can't see what its ${plural(one.commands, "command")} wrote`;
  return `${who.value} read and answered, and changed no file in this turn`;
});

const pick = (next: number): void => {
  kept.value = undefined;
  history.pick(next);
};

const step = (by: number): void => {
  const rows = visible.value;
  const next = rows[Math.min(Math.max(Math.max(at.value, 0) + by, 0), rows.length - 1)];
  if (next && next.turn !== turn.value?.turn) pick(next.turn);
};

const toggleChanges = (): void => {
  kept.value = isChangesOnly.value ? undefined : turn.value?.turn;
  isChangesOnly.value = !isChangesOnly.value;
};

const showFile = (path: string): void => {
  const body = bodyEl.value;
  const section = body?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`);
  if (!body || !section) return;
  body.scrollTop = section.offsetTop;
  inView.value = path;
};

// Follows whichever file header the diff has scrolled under, so the list marks what is on screen.
const onScroll = (): void => {
  const body = bodyEl.value;
  if (!body) return;
  let current = turn.value?.files[0]?.path;
  for (const section of body.querySelectorAll<HTMLElement>("[data-path]")) {
    if (section.offsetTop > body.scrollTop + 4) break;
    current = section.dataset.path;
  }
  inView.value = current;
};

watch(
  () => turn.value?.turn,
  () => {
    isAskOpen.value = false;
    isReplyOpen.value = false;
    inView.value = turn.value?.files[0]?.path;
    void nextTick(() => {
      if (bodyEl.value) bodyEl.value.scrollTop = 0;
      listEl.value?.querySelector("[aria-current='true']")?.scrollIntoView({ block: "nearest" });
    });
  },
  { immediate: true },
);

const faceRoot = useFaceRoot();

useShortcuts(
  {
    ArrowDown: { repeat: true, run: () => step(1) },
    ArrowUp: { repeat: true, run: () => step(-1) },
    J: { repeat: true, run: () => step(1) },
    K: { repeat: true, run: () => step(-1) },
  },
  { activeOn: "Focus", target: faceRoot, when: () => shown.value && !sc.failure.value },
);
</script>

<template>
  <FaceSplit
    data-region="history"
    :count="asked"
    icon="history"
    label="Turns"
    :picked="!!turn"
    region="history-turns"
  >
    <template #list>
      <header class="bar">
        <span class="title">Turns</span>
        <span class="meta mono-meta">{{ plural(asked, "turn") }}</span>
        <span class="spacer" />
        <Tooltip
          v-if="history.turns.value.length"
          :label="isChangesOnly ? 'Show every turn' : 'Hide turns that changed nothing'"
        >
          <Chip :pressed="isChangesOnly" label="Changes only" @click="toggleChanges" />
        </Tooltip>
      </header>

      <div ref="listEl" class="scroll" data-scroll="turns">
        <p v-if="!sc.sessionKey.value" class="state-list">No conversation is selected</p>
        <p v-else-if="history.loading.value" class="state-list breathe">Reading the turns…</p>
        <div v-else-if="history.error.value" class="empty">
          <p class="state error">Couldn't read this conversation's turns.</p>
          <Tooltip :label="history.error.value">
            <Button size="sm" variant="secondary" @click="history.retry()">Try again</Button>
          </Tooltip>
        </div>
        <p v-else-if="!history.turns.value.length" class="state-list">This conversation has no turn recorded yet</p>
        <p v-else-if="!visible.length" class="state-list">No turn has changed a file yet</p>

        <template v-for="one in visible" :key="one.turn">
          <p v-if="one.turn === dividerAt" class="divider mono-meta">new since you looked</p>
          <VersionTurn
            :in-view="inView"
            :is-picked="one.turn === turn?.turn"
            :now="now.getTime()"
            :turn="one"
            @file="showFile"
            @pick="pick(one.turn)"
          />
        </template>
      </div>
    </template>

    <div class="pane" data-region="history-changes">
      <template v-if="turn">
        <header class="bar" data-layout="stacked">
          <div class="line">
            <span class="eyebrow">{{ eyebrow }}</span>
            <Badge v-for="agent in turn.agents" :key="agent">{{ authorOf(agent) }}</Badge>
            <span class="spacer" />
            <ChromeAction
              class="step"
              :disabled="isNewest"
              icon="chevronUp"
              shape="inset"
              tip="Newer turn · {K}"
              @click="step(-1)"
            />
            <ChromeAction
              class="step"
              :disabled="isOldest"
              icon="chevronDown"
              shape="inset"
              tip="Older turn · {J}"
              @click="step(1)"
            />
            <FaceListButton />
          </div>
          <button
            v-if="turn.prompt"
            class="ask plain-button"
            type="button"
            :aria-expanded="isAskOpen"
            @click="isAskOpen = !isAskOpen"
          >
            {{ turn.prompt }}
          </button>
          <p v-else class="ask" data-open="true">Agents kept working after turn {{ turn.turn - 1 }}</p>
          <Trace v-if="reply" v-model:open="isReplyOpen" :agent="face" :summary="replyLine">
            <div class="reply">
              <ConversationBlockGroup
                v-if="reply.work.length && sc.sessionKey.value"
                :conversation="sc.sessionKey.value"
                :is-live="false"
                :results="reply.results"
                :turns="reply.work"
              />
              <MarkdownMessage
                v-if="reply.said"
                can-run
                :conversation="sc.sessionKey.value"
                :turn="reply.said.id"
                :value="reply.said.text"
              />
            </div>
          </Trace>
          <div class="line">
            <VersionMeta :turn="turn" />
            <span class="spacer" />
            <span v-if="turn.files.length" class="group">
              <ChromeAction
                icon="foldVertical"
                :is-on="review.isCompact.value"
                shape="inset"
                tip="Hide unchanged lines"
                @click="review.isCompact.value = !review.isCompact.value"
              />
              <ChromeAction
                icon="textWrap"
                :is-on="review.isWrapped.value"
                shape="inset"
                tip="Wrap long lines"
                @click="review.isWrapped.value = !review.isWrapped.value"
              />
            </span>
          </div>
        </header>

        <div v-if="history.capped.value" class="notice" role="status" data-tone="warning">
          The version store hit its size budget for this conversation, so some files were never kept. Anything missing
          below is missing from the store, not from the conversation.
        </div>

        <template v-if="turn.files.length">
          <div class="heads mono-meta">
            <span>{{ sides[0] }}</span>
            <span>{{ sides[1] }}</span>
          </div>
          <div ref="bodyEl" class="changes" @scroll.passive="onScroll">
            <VersionFile
              v-for="file in turn.files"
              :key="file.path"
              :body="history.bodyOf(file)"
              :cwd="cwd"
              :file="file"
              :is-compact="review.isCompact.value"
              :is-restoring="history.restoring.value === file.path"
              :is-wrapped="review.isWrapped.value"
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

      <p v-else-if="history.loading.value" class="state-pane breathe">Reading the turns…</p>
      <p v-else class="state-pane">Pick a turn to see what it changed</p>
    </div>
  </FaceSplit>
</template>

<style scoped>
.pane {
  @apply flex min-h-0 flex-col overflow-hidden rounded-xl bg-surface-raised [--ink-fill:var(--surface)];
}

.bar {
  @apply flex flex-none items-center gap-2 border-b border-b-line py-2.5 pr-2.5 pl-3.5;
}

.bar[data-layout="stacked"] {
  @apply flex-col items-stretch px-3.5 pt-3 pb-2.5;
}

.line {
  @apply flex min-h-6.5 min-w-0 items-center gap-2;
}

.title {
  @apply ink-text-body-strong font-medium;
}

.meta {
  @apply text-ink-secondary normal-case;
}

.spacer {
  @apply flex-1;
}

.group {
  @apply inline-flex flex-none gap-1;
}

.eyebrow {
  @apply ink-text-caption text-ink-secondary;
}

.step:disabled {
  @apply cursor-default opacity-35;
}

/* Prompts run to 400 characters and replies have no bound, so both fold to three lines until asked. */
.ask {
  @apply m-0 line-clamp-3 text-left text-pretty wrap-anywhere whitespace-pre-line;
}

.ask[aria-expanded="true"],
.ask[data-open="true"] {
  @apply line-clamp-none;
}

.ask {
  @apply ink-text-body text-ink;
}

p.ask {
  @apply text-ink-secondary;
}

.scroll {
  @apply flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pt-1.5 pb-(--float-clear);
}

/* A column flex item shrinks by default, so long content squeezed every row instead of scrolling. */
.scroll > * {
  @apply shrink-0;
}

.divider {
  @apply mx-0 mt-2 mb-1.5 flex items-center gap-2.5 text-ink normal-case;
}

.divider::before,
.divider::after {
  @apply h-px flex-1 bg-invert content-[''];
}

.empty {
  @apply p-0.5;
}

.state {
  @apply state-line;
}

.error {
  @apply text-danger;
}

.notice {
  @apply m-2 flex flex-none items-center gap-2 rounded-xl bg-surface ink-text-body;
}

.notice[data-tone="success"] {
  @apply text-success;
}

.heads {
  @apply grid flex-none grid-cols-2 border-b border-b-line bg-surface-raised py-1.25 pr-0 pl-13.5 text-ink-tertiary normal-case;
}

.changes {
  @apply relative min-h-0 flex-1 overflow-y-auto bg-surface-raised pb-(--float-clear);
}

/* Waiting on a person is not work in progress, so it holds still. */
.reply {
  @apply flex flex-col gap-2;
}
</style>
