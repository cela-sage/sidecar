<script lang="ts" setup>
import { Button, ErrorLine, IconButton, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";

const shown = useFaceShown();
const sidecar = $sidecar();
const { branches, diff, land, list, log, rollback, stage, tab, view } = $git();
const logTable = useTemplateRef<{ focus: () => void }>("logTable");
const split = useTemplateRef<{ showList: () => void }>("split");

const repo = computed(() => tab.repo);
const workCount = computed(() => repo.value?.work.length ?? 0);

const emptyList = computed(() => {
  if (tab.view?.kind === "gone") {
    return `${homePath(tab.view.path)} no longer exists, so git can't read it, and To review still has what changed`;
  }
  return tab.view?.kind === "none" ? "This folder isn't in a git repository" : "Reading the repository…";
});

const paneEmpty = computed(() => {
  if (diff.view && "reason" in diff.view) {
    return diff.view.reason === "binary" ? "A binary file, so there is nothing to compare" : "Too large to compare";
  }
  const against = repo.value?.against;
  if (tab.chip === "against" && against && !against.total) {
    const [left = "", right = ""] = against.heads.map((one) => one.split(" · ")[0] ?? "");
    return `${right} and ${left} are the same commit`;
  }
  return "Nothing to compare";
});

const fetchedTip = computed(() => {
  const at = repo.value?.fetchedAt;
  return at ? `Fetch from origin · last fetched ${When.age(at, tab.now)}` : "Fetch from origin";
});

useShownReads({ key: () => sidecar.sessionKey, read: tab.refresh, topics: ["folder.changed", "git.changed"] });

// An agent's edit reaches its transcript a moment after the file.
useEvents().on("transcript.changed", ({ data }) => {
  if (shown.value && data.key === sidecar.sessionKey) void stage.loadTurns();
});

const crew = computed(() =>
  sidecar.sessions.map(({ cwd, key, name, presence }) => [key, name, presence, cwd].join(":")).join("\n"),
);
watch(crew, () => shown.value && void tab.refresh());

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
    Digit1: () => (tab.chip = "work"),
    Digit2: { run: () => (tab.chip = "against"), when: () => !!repo.value?.against },
    Digit3: () => (tab.chip = "log"),
    Digit4: () => (tab.chip = "worktrees"),
    Escape: {
      run: () => (view.panel ? void view.closePanel() : branches.closeCompare()),
      when: () => !!view.panel || tab.chip === "compare",
    },
    L: () => view.toggleLines(),
    N: () => branches.startNew(),
    Slash: { run: () => logTable.value?.focus(), when: () => tab.chip === "log" },
    U: { run: () => void branches.update(), when: () => !!repo.value?.canUpdate },
    "Mod+Z": {
      run: () => void view.undoLast(),
      when: () => !!tab.repo?.rolled || tab.repo?.landing?.undoKind === "commit",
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
            :disabled="tab.isFetching"
            icon="refresh"
            size="sm"
            @click="tab.fetchOrigin()"
          />
        </Tooltip>
      </FaceActions>
      <ErrorLine v-if="tab.failure" class="failure" :text="tab.failure" />

      <template v-if="repo">
        <GitHead :repo="repo" />
        <GitChips :repo="repo" />
        <GitList :repo="repo" />
        <GitCommit v-if="tab.chip === 'work' && workCount" />
        <footer v-else-if="repo.foot || land.button" class="foot">
          <p v-if="repo.foot" class="foot-note">{{ repo.foot }}</p>
          <Tooltip
            v-if="land.button"
            :label="(land.button.tip || undefined) ?? ''"
            :open="land.button.tip || undefined ? undefined : false"
          >
            <Button
              data-region="review-git-push"
              :disabled="land.button.isOff"
              size="sm"
              variant="primary"
              @click="land.press()"
            >
              {{ land.button.label }}
            </Button>
          </Tooltip>
        </footer>
      </template>
      <p v-else :class="{ 'ink-breathe': !tab.view }" class="state-list">
        {{ emptyList }}
      </p>
    </template>

    <div class="pane" data-region="review-git-changes">
      <GitLog v-if="tab.chip === 'log'" ref="logTable" :is-short="!!diff.file" />
      <GitTrees v-if="tab.chip === 'worktrees'" />
      <GitDiff v-if="diff.file && list.current" :current="list.current" :file="diff.file" />
      <p v-else-if="tab.chip !== 'log' && tab.chip !== 'worktrees'" class="state-pane">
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
