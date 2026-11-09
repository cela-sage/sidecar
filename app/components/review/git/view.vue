<script lang="ts" setup>
import { useShortcuts } from "@cela/design";
import { FoldVertical, GitBranch, RefreshCw, TextWrap } from "@lucide/vue";
import { useIntervalFn } from "@vueuse/core";
import { OneDarkVivid } from "~/utils/monaco/one-dark-vivid";
import type { GitChip } from "~/stores/git";

const chrome = useChrome();
const shown = useFaceShown();
const review = useReview();
const git = $git();

const repo = computed(() => git.repo);
const file = computed(() => (git.diff && "file" in git.diff ? git.diff.file : undefined));
const churn = computed(() => (file.value ? Review.counts(file.value) : undefined));
const kindWord = computed(() => (git.currentChange ? GitKinds.WORD[git.currentChange.kind] : ""));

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
  const scope = git.current?.scope;
  if (scope === "against") return repo.value?.against?.heads ?? ["", ""];
  if (scope === "unstaged") return ["Staged", "Now on disk"];
  if (scope === "untracked") return ["Did not exist", "Now on disk"];
  return repo.value?.workHeads ?? ["", ""];
});

const chips = computed<{ count: number; label: string; tip: string; value: GitChip }[]>(() => {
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
  ];
});

const fetchedTip = computed(() => {
  const at = repo.value?.fetchedAt;
  return at ? `Fetch from origin · last fetched ${relativeAge(new Date(at).toISOString())} ago` : "Fetch from origin";
});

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

useShortcuts({ Escape: () => void git.closePanel() }, { when: () => git.isArmed && shown.value });
</script>

<template>
  <FaceSplit data-region="review" :count="git.workCount" :icon="GitBranch" label="Git" region="review-git">
    <template #list>
      <header class="bar">
        <ReviewTabs />
        <span class="spacer" />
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
        <footer v-if="repo.foot || git.button" class="foot">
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
            </span>
            <span class="group">
              <button v-press class="action focusable" type="button" @click="comment($event)">Comment</button>
            </span>
          </div>
        </header>

        <div class="heads mono-meta" :style="OneDarkVivid.cssVars">
          <span>{{ heads[0] }}</span>
          <span>{{ heads[1] }}</span>
        </div>

        <div class="diff">
          <DiffSideBySide
            :key="`${git.current.scope}:${git.current.path}`"
            :file="file"
            is-fill
            is-readonly
            :is-compact="review.isCompact.value"
            :is-wrapped="review.isWrapped.value"
          />
        </div>
      </template>
      <UiStateMessage v-else align="center" class="pane-empty">{{ paneEmpty }}</UiStateMessage>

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

.action:disabled {
  @apply cursor-not-allowed opacity-50;
}
</style>
