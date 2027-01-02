<script lang="ts" setup>
import { Button } from "@cela/design";

const { isWriting } = defineProps<{ isWriting: boolean }>();

const { act, branches, log, picked, place } = $code();
const isArmed = ref(false);

const branch = computed(() => (picked.pick?.kind === "branch" ? branches.picked : undefined));
const at = computed(() => picked.work ?? branches.picked);
const isOwnPlace = computed(() => at.value?.tree?.path === place.folder);
const canPush = computed(() => branches.hasRemote && isOwnPlace.value);
const unpushed = computed(() => {
  const { commits = 0, isMain, sha } = at.value ?? {};
  if (!canPush.value || (picked.commit && !picked.commit.isLocal)) return 0;
  return isMain ? commits : log.rows.filter((one) => one.of === sha && one.isLocal).length;
});
const canMerge = computed(() => {
  const one = branch.value;
  if (!one?.commits || one.isMain || one.isConflicted) return false;
  const pull = branches.pullOf(one);
  return pull ? !pull.isDraft : !!branches.main?.tree;
});
const isElsewhere = computed(() => !!at.value && !picked.commit && !branches.isMine(at.value));

const isHeld = computed(() => act.isRunning || !act.paths.length);
const mergeWord = computed(() => {
  if (act.doing === "merge") return "Merging";
  return isArmed.value ? "Merge? Press again" : "Merge";
});

const merge = (): void => {
  if (!branch.value) return;
  if (isArmed.value) void act.merge(branch.value);
  isArmed.value = !isArmed.value;
};

watch(
  () => branch.value?.name,
  () => (isArmed.value = false),
);
</script>

<template>
  <footer v-if="at" class="acts">
    <Button v-if="isElsewhere" :disabled="act.isRunning" @click="act.goTo(at)">Switch here</Button>
    <template v-if="isWriting">
      <Button
        :disabled="isHeld"
        :variant="canPush && !isElsewhere ? 'secondary' : 'primary'"
        @click="act.commit(false)"
      >
        {{ act.doing === "commit" ? "Committing" : "Commit" }}
      </Button>
      <Button v-if="canPush && !isElsewhere" :disabled="isHeld" variant="primary" @click="act.commit(true)">
        Commit and push
      </Button>
    </template>
    <template v-else>
      <Button v-if="at.isMain && at.behind && isOwnPlace" :disabled="act.isRunning" @click="act.pull(at)">
        {{ act.doing === "pull" ? "Pulling" : `Pull ${plural(at.behind, "commit")}` }}
      </Button>
      <Button
        v-if="unpushed"
        :disabled="act.isRunning"
        :variant="canMerge ? 'secondary' : 'primary'"
        @click="act.push(at)"
      >
        {{ act.doing === "push" ? "Pushing" : `Push ${plural(unpushed, "commit")}` }}
      </Button>
      <Button
        v-if="canMerge"
        :disabled="act.isRunning"
        variant="primary"
        @blur="isArmed = false"
        @click="merge"
        @keydown.esc.stop="isArmed = false"
      >
        {{ mergeWord }}
      </Button>
    </template>
  </footer>
</template>

<style scoped>
.acts {
  @apply flex flex-none flex-wrap justify-end gap-2;
}
</style>
