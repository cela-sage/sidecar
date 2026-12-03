<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { GitBox } from "~~/shared/types/git";

const { change } = defineProps<{ change: number }>();

const git = $git();

const state = computed<GitBox>(() => {
  const hunk = git.file?.changes[change];
  return hunk && git.pick ? GitPicks.stateOf(GitPicks.rowsOf(hunk), git.pick.staged) : "off";
});
const tip = computed(() => {
  if (state.value === "on") return "In the commit · space takes it out";
  return state.value === "mix" ? "Some of its lines are in the commit" : "Out of the commit · space puts it in";
});
const isFocused = computed(() => git.zone === "diff" && git.hunkAt === change);
const isArmed = computed(() => git.rollArm?.kind === "hunk" && git.rollArm.change === change);
const isLines = computed(() => git.linesOf === change);

const focus = (): void => {
  git.zone = "diff";
  git.hunkAt = change;
};

const toggleLines = (): void => {
  git.linesOf = isLines.value ? undefined : change;
};
</script>

<template>
  <span class="pill editor-tokens" :data-armed="isArmed" :data-focused="isFocused" @click="focus">
    <ReviewGitBox :state="state" :tip="tip" tone="editor" @toggle="git.toggleHunk(change)" />
    <Tooltip label="Pick single lines · L">
      <button
        class="more plain-button focusable"
        type="button"
        aria-label="Pick single lines"
        :data-on="isLines"
        @click.stop="toggleLines"
      >
        <Icon name="listChecks" :size="12" />
      </button>
    </Tooltip>
    <Tooltip label="Roll back this hunk · ⌥⌘Z">
      <button
        class="more plain-button focusable"
        type="button"
        aria-label="Roll back this hunk"
        @click.stop="git.pressRollHunk(change)"
      >
        <Icon name="undo" :size="12" />
      </button>
    </Tooltip>
    <Tooltip v-if="isArmed" label="Press again to roll back · esc cancels">
      <button class="confirm plain-button focusable" type="button" @click.stop="git.pressRollHunk(change)">
        Roll back? Press again
      </button>
    </Tooltip>
  </span>
</template>

<style scoped>
.pill {
  @apply inline-flex items-center gap-px px-1;
}

.more {
  @apply hidden size-4.5 cursor-pointer place-items-center rounded-full text-ed-muted;
}

.pill:hover .more,
.pill[data-focused="true"] .more,
.pill[data-armed="true"] .more {
  @apply grid;
}

.more[data-on="true"] {
  @apply bg-ed-button text-ed-ink;
}

.confirm {
  @apply ml-0.5 cursor-pointer rounded-full bg-ed-ink px-2 ink-text-caption font-medium whitespace-nowrap text-ed-bar;
}
</style>
