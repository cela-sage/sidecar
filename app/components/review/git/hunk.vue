<script lang="ts" setup>
import { Button, IconButton, Tooltip } from "@cela/design";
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
  <span class="pill" :data-armed="isArmed" :data-focused="isFocused" @click="focus">
    <ReviewGitBox :state="state" :tip="tip" tone="editor" @toggle="git.toggleHunk(change)" />
    <Tooltip label="Pick single lines · L">
      <IconButton
        class="more"
        icon="listChecks"
        label="Pick single lines"
        :pressed="isLines"
        size="sm"
        @click.stop="toggleLines"
      />
    </Tooltip>
    <Tooltip label="Roll back this hunk · ⌥⌘Z">
      <IconButton
        class="more"
        icon="undo"
        label="Roll back this hunk"
        size="sm"
        @click.stop="git.pressRollHunk(change)"
      />
    </Tooltip>
    <Tooltip v-if="isArmed" label="Press again to roll back · esc cancels">
      <Button class="confirm" size="sm" variant="danger" @click.stop="git.pressRollHunk(change)">
        Roll back? Press again
      </Button>
    </Tooltip>
  </span>
</template>

<style scoped>
.pill {
  @apply inline-flex items-center gap-px px-1;
}

.more {
  @apply hidden size-4.5;
}

.pill:hover .more,
.pill[data-focused="true"] .more,
.pill[data-armed="true"] .more {
  @apply grid;
}

.confirm {
  @apply ml-0.5 h-5;
}
</style>
