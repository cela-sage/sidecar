<script lang="ts" setup>
import { Button, IconButton, Tooltip } from "@cela/design";
import type { GitBox } from "~~/shared/types/git/change";

const { change } = defineProps<{ change: number }>();

const arm = $gitArm();
const list = $gitList();
const diff = $gitDiff();
const stage = $gitStage();
const rollback = $gitRollback();

const state = computed<GitBox>(() => {
  const hunk = diff.file?.changes[change];
  return hunk && diff.pick ? GitPicks.stateOf(GitPicks.rowsOf(hunk), diff.pick.staged) : "off";
});
const tip = computed(() => {
  if (state.value === "on") return "In the commit · space takes it out";
  return state.value === "mix" ? "Some of its lines are in the commit" : "Out of the commit · space puts it in";
});
const isFocused = computed(() => list.zone === "diff" && diff.hunkAt === change);
const isArmed = computed(() => arm.isOnHunk(change));
const isLines = computed(() => diff.linesOf === change);

const focus = (): void => {
  list.zone = "diff";
  diff.hunkAt = change;
};
</script>

<template>
  <span class="pill" :data-armed="isArmed" :data-focused="isFocused" @click="focus">
    <GitBox :state="state" :tip="tip" tone="editor" @toggle="stage.toggleHunk(change)" />
    <Tooltip label="Pick single lines · L">
      <IconButton
        class="more"
        icon="listChecks"
        label="Pick single lines"
        :pressed="isLines"
        size="sm"
        @click.stop="diff.toggleLines(change)"
      />
    </Tooltip>
    <Tooltip label="Roll back this hunk · ⌥⌘Z">
      <IconButton
        class="more"
        icon="undo"
        label="Roll back this hunk"
        size="sm"
        @click.stop="rollback.pressHunk(change)"
      />
    </Tooltip>
    <Tooltip v-if="isArmed" label="Press again to roll back · esc cancels">
      <Button class="confirm" size="sm" variant="danger" @click.stop="rollback.pressHunk(change)">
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
