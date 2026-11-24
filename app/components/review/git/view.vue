<script lang="ts" setup>
import { useShortcuts } from "@cela/design";
import { FoldVertical, GitBranch, RefreshCw, TextWrap, Undo2, Users } from "@lucide/vue";
import { useIntervalFn } from "@vueuse/core";
import { EditorTheme } from "~/utils/monaco/theme";
import type { PickMarks } from "~/utils/monaco/picks";
import type { GitChip } from "~/stores/git";

const chrome = useChrome();
const shown = useFaceShown();
const review = useReview();
const git = $git();
const log = $gitLog();
const branches = $gitBranches();
const trees = $gitTrees();
const logTable = useTemplateRef<{ focus: () => void }>("logTable");
const viewer = useTemplateRef<{ reveal: (change: number) => void }>("viewer");

const repo = computed(() => git.repo);
const file = computed(() => git.file);
const churn = computed(() => (file.value ? Review.counts(file.value) : undefined));
const kindWord = computed(() => (git.currentChange ? GitKinds.WORD[git.currentChange.kind] : ""));
const hasBox = computed(() => git.chip === "work" && !!repo.value?.work.length);
const canRoll = computed(() => git.current?.scope === "work" && !!git.diff?.restoreCommand);
const canPickHunks = computed(() => !!git.pick && !git.pick.isWhole);

const rollLabel = computed(() => {
  if (git.rollArm?.kind !== "file") return "Roll back";
  if (git.currentChange?.kind === "U") return "Delete it? Press again";
  const counts = churn.value;
  return counts ? `Roll back +${counts.added} −${counts.removed}? Press again` : "Roll back? Press again";
});
const rollTip = computed(() => {
  if (git.rollArm?.kind !== "file") return "Roll back this file · ⌥⌘Z";
  return git.currentChange?.kind === "U"
    ? "Press again to delete · esc cancels"
    : "Press again to roll back · esc cancels";
});

const emptyList = computed(() => {
  const here = git.view;
  if (here?.kind === "gone") {
    return `${homePath(here.path)} no longer exists, so git can't read it. To review still has what Claude changed.`;
  }
  return here?.kind === "none" ? "This folder isn't in a git repository." : "Reading the repository…";
});

const paneEmpty = computed(() => {
  if (git.diff && "reason" in git.diff) {
    return git.diff.reason === "binary" ? "A binary file, so there is nothing to compare." : "Too large to compare.";
  }
  const against = repo.value?.against;
  if (git.chip === "against" && against && !against.total) {
    const [left = "", right = ""] = against.heads.map((one) => one.split(" · ")[0] ?? "");
    return `${right} and ${left} are the same commit.`;
  }
  return "Nothing to compare.";
});

const heads = computed<[string, string]>(() => {
  if (git.chip === "log") {
    if (file.value?.isNew) return ["Did not exist", log.card?.short ?? ""];
    return [log.card?.parent.slice(0, 7) ?? "", log.card?.short ?? ""];
  }
  if (git.chip === "compare") return branches.compare?.heads ?? ["", ""];
  if (git.current?.scope === "against") return repo.value?.against?.heads ?? ["", ""];
  if (git.currentChange?.kind === "U") return ["Did not exist", "Now on disk"];
  return [`HEAD · ${repo.value?.shortHead ?? ""}`, "Now on disk"];
});

const chips = computed<{ count?: number; label: string; tip: string; value: GitChip }[]>(() => {
  const against = repo.value?.against;
  return [
    { count: git.workCount, label: "Working tree", tip: "The working tree against HEAD", value: "work" },
    ...(against
      ? [
          {
            count: against.total,
            label: against.label,
            tip: "Each commit and file since the merge base",
            value: "against" as const,
          },
        ]
      : []),
    { label: "Log", tip: "The commits and their graph · 3", value: "log" },
    {
      count: trees.rows.length || repo.value?.treeCount,
      label: "Worktrees",
      tip: "Every worktree of this repo · 4",
      value: "worktrees",
    },
    ...(branches.compare
      ? [
          {
            count: branches.compare.total,
            label: branches.compare.label,
            tip: "Two branches, commits and files · esc closes it",
            value: "compare" as const,
          },
        ]
      : []),
  ];
});

const fetchedTip = computed(() => {
  const at = repo.value?.fetchedAt;
  return at ? `Fetch from origin · last fetched ${relativeAge(new Date(at).toISOString())} ago` : "Fetch from origin";
});

const marks = computed(() => {
  const here = file.value;
  const pick = git.pick;
  if (!here || !pick || pick.isWhole) return undefined;
  const out: { new: PickMarks; old: PickMarks } = { new: { boxes: [], faint: [] }, old: { boxes: [], faint: [] } };
  for (const [change, hunk] of here.changes.entries()) {
    for (const row of GitPicks.rowsOf(hunk)) {
      const isOn = GitPicks.isRowOn(row, pick.staged);
      if (!isOn && row.old >= 0) out.old.faint.push(row.old + 1);
      if (!isOn && row.new >= 0) out.new.faint.push(row.new + 1);
      if (git.linesOf !== change) continue;
      if (row.new >= 0) out.new.boxes.push({ isOn, line: row.new + 1 });
      else out.old.boxes.push({ isOn, line: row.old + 1 });
    }
  }
  return out;
});

const onBox = (side: "old" | "new", line: number): void => {
  const change = git.linesOf ?? -1;
  const hunk = file.value?.changes[change];
  if (!hunk) return;
  const index = GitPicks.rowsOf(hunk).findIndex((row) => row[side] === line - 1);
  if (index >= 0) void git.toggleRow(change, index);
};

const comment = (event: MouseEvent): void => {
  const here = file.value;
  if (!here) return;
  chrome.comment.open({
    kind: "file",
    label: basename(here.path),
    tell: `About ${homePath(here.path)}:`,
    ...Review.spotNear(event),
  });
};

const blameMarks = computed(() => (log.isBlame ? log.blameShown.map(({ text, tip }) => ({ text, tip })) : []));

const openBlamed = (line: number): void => {
  const mark = log.blameShown[line - 1];
  if (!mark || mark.isUncommitted) return;
  git.chip = "log";
  void log.open(mark.sha);
};

const isBranchKey = (): boolean => shown.value && git.tab === "git" && !branches.isOpen;

const poll = useIntervalFn(() => void git.refresh(), 3000, { immediate: false });

watch(
  shown,
  (isShown) => {
    if (!isShown) return poll.pause();
    poll.resume();
    void git.refresh();
  },
  { immediate: true },
);

watch(
  () => git.hunkAt,
  (at) => viewer.value?.reveal(at),
);

const faceRoot = useFaceRoot();

useShortcuts(
  faceRoot,
  {
    A: () => git.toggleAll(),
    "Alt+B": () => (log.isBlame = !log.isBlame),
    "Alt+Mod+Z": () => git.rollKey(),
    ArrowDown: { repeat: true, run: () => git.move(1) },
    ArrowLeft: () => git.goLeft(),
    ArrowRight: () => git.goRight(),
    ArrowUp: { repeat: true, run: () => git.move(-1) },
    B: () => branches.toggle(),
    Digit1: () => (git.chip = "work"),
    Digit2: { run: () => (git.chip = "against"), when: () => !!repo.value?.against },
    Digit3: () => (git.chip = "log"),
    Digit4: () => (git.chip = "worktrees"),
    Escape: {
      run: () => (git.panel ? void git.closePanel() : branches.closeCompare()),
      when: () => !!git.panel || git.chip === "compare",
    },
    L: () => git.toggleLines(),
    N: () => branches.startNew(),
    Slash: { run: () => logTable.value?.focus(), when: () => git.chip === "log" },
    U: { run: () => void branches.update(), when: () => !!repo.value?.canUpdate },
    "Mod+Z": {
      run: () => void git.undoLast(),
      when: () => !!git.repo?.rolled || git.repo?.landing?.undoKind === "commit",
    },
    Space: () => git.toggleCurrent(),
  },
  { activeOn: "Focus", when: isBranchKey },
);
</script>

<template>
  <FaceSplit data-region="review" :count="git.workCount" :icon="GitBranch" label="Git" region="review-git">
    <template #list>
      <header class="bar">
        <ReviewTabs />
        <span class="spacer" />
        <UiIconButton
          v-if="repo?.rolled"
          :aria-label="`Undo the roll back of ${repo.rolled.label}`"
          :data-tip="`Undo the roll back of ${repo.rolled.label} · ⌘Z`"
          :icon="Undo2"
          icon-size="xs"
          size="xs"
          @click="git.undoRollback()"
        />
        <UiIconButton
          v-if="repo?.hasRemote"
          aria-label="Fetch from origin"
          :data-tip="fetchedTip"
          :disabled="git.isFetching"
          :icon="RefreshCw"
          icon-size="xs"
          size="xs"
          @click="git.fetchOrigin()"
        />
      </header>

      <template v-if="repo">
        <ReviewGitHead :repo="repo" />
        <div class="chips">
          <UiChip
            v-for="one in chips"
            :key="one.value"
            :count="one.count"
            :data-tip="one.tip"
            :selected="git.chip === one.value"
            size="xs"
            @click="git.chip = one.value"
          >
            {{ one.label }}
          </UiChip>
        </div>
        <ReviewGitList :repo="repo" />
        <ReviewGitCommit v-if="hasBox" />
        <footer v-else-if="repo.foot || git.button" class="foot">
          <p v-if="repo.foot" class="foot-note">{{ repo.foot }}</p>
          <button
            v-if="git.button"
            v-press
            class="action focusable"
            type="button"
            data-tone="primary"
            data-region="review-git-push"
            :data-tip="git.button.tip || undefined"
            :disabled="git.button.isOff"
            @click="git.press()"
          >
            {{ git.button.label }}
          </button>
        </footer>
      </template>
      <UiStateMessage v-else class="empty" :kind="git.view ? 'empty' : 'loading'">{{ emptyList }}</UiStateMessage>
    </template>

    <UiSurface class="pane" data-region="review-git-changes" pad="none" variant="raised">
      <ReviewGitLog v-if="git.chip === 'log'" ref="logTable" :is-short="!!file" />
      <ReviewGitTrees v-if="git.chip === 'worktrees'" />
      <template v-if="file && git.current">
        <header
          class="bar"
          data-layout="stacked"
          data-cmt="file"
          :data-cmt-label="basename(file.path)"
          :data-cmt-tell="`About ${homePath(file.path)}:`"
          :data-cmt-excerpt="homePath(file.path)"
        >
          <div class="line">
            <span class="title path" :title="homePath(file.path)">{{ git.current.path }}</span>
            <span v-if="churn" class="churn mono-meta">
              <span data-mark="add">+{{ churn.added }}</span>
              <span data-mark="remove">−{{ churn.removed }}</span>
            </span>
            <span v-if="kindWord" class="kind-word mono-meta">{{ kindWord }}</span>
          </div>
          <div class="line" data-split>
            <span class="group">
              <ChromeAction
                :icon="FoldVertical"
                :is-on="review.isCompact.value"
                shape="pill"
                tip="Hide unchanged lines"
                @click="review.isCompact.value = !review.isCompact.value"
              />
              <ChromeAction
                :icon="TextWrap"
                :is-on="review.isWrapped.value"
                shape="pill"
                tip="Wrap long lines"
                @click="review.isWrapped.value = !review.isWrapped.value"
              />
              <ChromeAction
                :icon="Users"
                :is-on="log.isBlame"
                shape="pill"
                tip="Blame, who last touched each line · ⌥B"
                @click="log.isBlame = !log.isBlame"
              />
            </span>
            <span class="group">
              <button v-press class="action focusable" type="button" @click="comment($event)">Comment</button>
              <button
                v-if="canRoll"
                v-press
                class="action focusable"
                type="button"
                :data-armed="git.rollArm?.kind === 'file'"
                :data-tip="rollTip"
                @click="git.pressRollFile()"
              >
                {{ rollLabel }}
              </button>
            </span>
          </div>
        </header>

        <div class="heads mono-meta" :style="EditorTheme.cssVars">
          <span>{{ heads[0] }}</span>
          <span>{{ heads[1] }}</span>
        </div>

        <div class="diff">
          <DiffSideBySide
            ref="viewer"
            :key="`${git.current.scope}:${git.current.path}`"
            :file="file"
            is-fill
            is-readonly
            :is-compact="review.isCompact.value"
            :is-wrapped="review.isWrapped.value"
            :marks="marks"
            :blame="blameMarks"
            @blame="openBlamed"
            @box="onBox"
          >
            <template v-if="canPickHunks" #hunk="{ change }">
              <ReviewGitHunk :change="change" />
            </template>
          </DiffSideBySide>
        </div>
      </template>
      <UiStateMessage v-else-if="git.chip !== 'log' && git.chip !== 'worktrees'" align="center" class="pane-empty">
        {{ paneEmpty }}
      </UiStateMessage>

      <ReviewGitPanel v-if="git.panel" :panel="git.panel" />
    </UiSurface>
  </FaceSplit>
</template>

<style scoped>
.pane {
  @apply flex min-h-0 flex-col overflow-hidden;
}

.pane-empty {
  @apply flex-1;
}

.bar {
  @apply flex flex-none flex-wrap items-center gap-2 border-b border-b-border px-3.5 py-2.5;
}

.bar[data-layout="stacked"] {
  @apply flex-col items-stretch gap-1.5;
}

.line {
  @apply flex min-w-0 items-center gap-2;
}

.line[data-split] {
  @apply justify-between;
}

.title {
  @apply typo-body-strong font-bold;
}

.path {
  @apply min-w-0 truncate font-mono;
}

.spacer {
  @apply flex-1;
}

.group {
  @apply inline-flex flex-none gap-1;
}

.churn {
  @apply inline-flex flex-none gap-1.5 normal-case;
}

.churn [data-mark="add"] {
  @apply text-success;
}

.churn [data-mark="remove"] {
  @apply text-error;
}

.kind-word {
  @apply flex-none rounded-full bg-sunken px-1.5 py-px text-muted normal-case;
}

.chips {
  @apply flex flex-none flex-wrap items-center gap-1.5 px-3.5 pt-2 pb-0.5;
}

.heads {
  @apply grid flex-none grid-cols-2 border-b border-b-ed-border bg-ed-bar py-1.25 pr-0 pl-13.5 text-ed-muted normal-case;
}

.diff {
  @apply min-h-0 flex-1;
}

.empty {
  @apply p-3.5;
}

.foot {
  @apply flex flex-none flex-wrap items-center justify-end gap-1.5 border-t border-t-border px-3 pt-2 pb-[calc(8px_+_var(--float-clear))];
}

.foot-note {
  @apply m-0 basis-full typo-caption text-pretty text-muted;
}

.action {
  @apply flex-none cursor-pointer rounded-full border border-border-strong bg-raised px-2.75 py-1 typo-caption-strong text-fg;
}

.action:hover:not(:disabled) {
  @apply border-fg;
}

.action[data-tone="primary"] {
  @apply border-primary bg-primary text-primary-content;
}

.action[data-armed="true"] {
  @apply border-fg bg-fg text-canvas;
}

.action:disabled {
  @apply cursor-not-allowed opacity-50;
}
</style>
