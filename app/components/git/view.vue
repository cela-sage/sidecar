<script lang="ts" setup>
import { Button, ErrorLine, IconButton, Tooltip } from "@cela/design";
import { useIntervalFn } from "@vueuse/core";
import { useShortcuts } from "~/composables/chrome/shortcut";

const shown = useFaceShown();
const git = $git();
const view = $gitView();
const log = $gitLog();
const branches = $gitBranches();
const list = $gitList();
const diff = $gitDiff();
const stage = $gitStage();
const rollback = $gitRollback();
const landing = $gitLand();
const logTable = useTemplateRef<{ focus: () => void }>("logTable");
const split = useTemplateRef<{ showList: () => void }>("split");

const repo = computed(() => git.repo);
const workCount = computed(() => repo.value?.work.length ?? 0);

const emptyList = computed(() => {
  if (git.view?.kind === "gone") {
    return `${homePath(git.view.path)} no longer exists, so git can't read it, and To review still has what changed`;
  }
  return git.view?.kind === "none" ? "This folder isn't in a git repository" : "Reading the repository…";
});

const paneEmpty = computed(() => {
  if (diff.view && "reason" in diff.view) {
    return diff.view.reason === "binary" ? "A binary file, so there is nothing to compare" : "Too large to compare";
  }
  const against = repo.value?.against;
  if (git.chip === "against" && against && !against.total) {
    const [left = "", right = ""] = against.heads.map((one) => one.split(" · ")[0] ?? "");
    return `${right} and ${left} are the same commit`;
  }
  return "Nothing to compare";
});

const fetchedTip = computed(() => {
  const at = repo.value?.fetchedAt;
  return at ? `Fetch from origin · last fetched ${When.age(at)}` : "Fetch from origin";
});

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

const faceRoot = useFaceRoot();

useShortcuts(
  {
    A: () => void stage.toggleAll(),
    "Alt+B": () => (log.isBlame = !log.isBlame),
    "Alt+Mod+Z": () => view.roll(),
    ArrowDown: { repeat: true, run: () => view.move(1) },
    ArrowLeft: () => view.goLeft(),
    ArrowRight: () => view.goRight(),
    ArrowUp: { repeat: true, run: () => view.move(-1) },
    B: () => {
      split.value?.showList();
      branches.toggle();
    },
    Digit1: () => (git.chip = "work"),
    Digit2: { run: () => (git.chip = "against"), when: () => !!repo.value?.against },
    Digit3: () => (git.chip = "log"),
    Digit4: () => (git.chip = "worktrees"),
    Escape: {
      run: () => (view.panel ? void view.closePanel() : branches.closeCompare()),
      when: () => !!view.panel || git.chip === "compare",
    },
    L: () => view.toggleLines(),
    N: () => branches.startNew(),
    Slash: { run: () => logTable.value?.focus(), when: () => git.chip === "log" },
    U: { run: () => void branches.update(), when: () => !!repo.value?.canUpdate },
    "Mod+Z": {
      run: () => void view.undoLast(),
      when: () => !!git.repo?.rolled || git.repo?.landing?.undoKind === "commit",
    },
    Space: () => view.toggle(),
  },
  { activeOn: "Focus", target: faceRoot, when: () => shown.value && !branches.isOpen },
);
</script>

<template>
  <FaceSplit
    ref="split"
    data-region="review"
    :count="workCount"
    icon="gitBranch"
    label="Git"
    :picked="!!diff.file"
    region="review-git"
  >
    <template #list>
      <FaceActions>
        <Tooltip v-if="repo?.rolled" :label="`Undo the roll back of ${repo.rolled.label} · ⌘Z`">
          <IconButton
            :label="`Undo the roll back of ${repo.rolled.label}`"
            icon="undo"
            size="sm"
            @click="rollback.undo()"
          />
        </Tooltip>
        <Tooltip v-if="repo?.hasRemote" :label="fetchedTip">
          <IconButton
            label="Fetch from origin"
            :disabled="git.isFetching"
            icon="refresh"
            size="sm"
            @click="git.fetchOrigin()"
          />
        </Tooltip>
      </FaceActions>
      <ErrorLine v-if="git.failure" class="failure" :text="git.failure" />

      <template v-if="repo">
        <GitHead :repo="repo" />
        <GitChips :repo="repo" />
        <GitList :repo="repo" />
        <GitCommit v-if="git.chip === 'work' && workCount" />
        <footer v-else-if="repo.foot || landing.button" class="foot">
          <p v-if="repo.foot" class="foot-note">{{ repo.foot }}</p>
          <Tooltip
            v-if="landing.button"
            :label="(landing.button.tip || undefined) ?? ''"
            :open="landing.button.tip || undefined ? undefined : false"
          >
            <Button
              data-region="review-git-push"
              :disabled="landing.button.isOff"
              size="sm"
              variant="primary"
              @click="landing.press()"
            >
              {{ landing.button.label }}
            </Button>
          </Tooltip>
        </footer>
      </template>
      <p v-else :class="{ 'ink-breathe': !git.view }" class="state-list">
        {{ emptyList }}
      </p>
    </template>

    <div class="pane" data-region="review-git-changes">
      <GitLog v-if="git.chip === 'log'" ref="logTable" :is-short="!!diff.file" />
      <GitTrees v-if="git.chip === 'worktrees'" />
      <GitDiff v-if="diff.file && list.current" :current="list.current" :file="diff.file" />
      <p v-else-if="git.chip !== 'log' && git.chip !== 'worktrees'" class="state-pane">
        {{ paneEmpty }}
      </p>

      <GitPanel v-if="view.panel" :panel="view.panel" />
    </div>
  </FaceSplit>
</template>

<style scoped>
.failure {
  @apply flex-none border-b border-b-line px-3.5 py-2;
}

.pane {
  @apply flex min-h-0 flex-col overflow-hidden;
}

.foot {
  @apply flex flex-none flex-wrap items-center justify-end gap-1.5 border-t border-t-line px-3 pt-2 pb-[calc(8px_+_var(--float-clear))];
}

.foot-note {
  @apply m-0 basis-full ink-text-caption text-pretty text-ink-secondary;
}
</style>
