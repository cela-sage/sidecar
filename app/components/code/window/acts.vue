<script lang="ts" setup>
import { Button } from "@cela/design";

const { isWriting } = defineProps<{ isWriting: boolean }>();

const { act, ask, branches, picked } = $code();

const at = computed(() => picked.work ?? branches.picked);
const isNamed = computed(() => !!at.value && branches.pickedRef?.kind !== "remote" && branches.isLocal(at.value.name));
const unpushed = computed(() => {
  const isSent = picked.commit && !picked.commit.isLocal;
  return branches.hasRemote && isNamed.value && !isSent ? (at.value?.ahead ?? 0) : 0;
});
const canMerge = computed(() => {
  const one = picked.pick?.kind === "branch" ? at.value : undefined;
  return !!one && isNamed.value && CodeLook.canMerge(one, branches.pullOf(one));
});
const canOpen = computed(
  () =>
    !!branches.pickedRef &&
    branches.pickedRef.kind !== "tag" &&
    !picked.commit &&
    !!at.value &&
    !branches.isOpened(at.value),
);
const isHeld = computed(() => act.isRunning || !act.paths.length);

const open = (): void => {
  if (picked.work) void act.open({ kind: "local", name: picked.work.name });
  else if (branches.pickedRef) void act.open(branches.pickedRef);
};

const commitAndPush = async (): Promise<void> => {
  const name = picked.work?.name;
  if (!(await act.commit())) return;
  const branch = branches.named(name);
  if (branch) await ask.open("push", branch);
};
</script>

<template>
  <footer v-if="at" class="acts">
    <Button v-if="canOpen" :disabled="act.isRunning" @click="open">
      {{ act.doing === "open" ? "Opening" : "Open" }}
    </Button>
    <template v-if="isWriting">
      <Button :disabled="isHeld" :variant="branches.hasRemote ? 'secondary' : 'primary'" @click="act.commit()">
        {{ act.doing === "commit" ? "Committing" : "Commit" }}
      </Button>
      <Button v-if="branches.hasRemote && isNamed" :disabled="isHeld" variant="primary" @click="commitAndPush">
        Commit and push…
      </Button>
    </template>
    <template v-else>
      <Button v-if="at.isMain && at.behind && at.tree" :disabled="act.isRunning" @click="act.pull(at)">
        {{ act.doing === "pull" ? "Pulling" : `Pull ${plural(at.behind, "commit")}` }}
      </Button>
      <Button
        v-if="unpushed"
        :disabled="act.isRunning"
        :variant="canMerge ? 'secondary' : 'primary'"
        @click="ask.open('push', at)"
      >
        Push {{ plural(unpushed, "commit") }}…
      </Button>
      <Button v-if="canMerge" :disabled="act.isRunning" variant="primary" @click="ask.open('merge', at)">Merge…</Button>
    </template>
  </footer>
</template>

<style scoped>
.acts {
  @apply flex flex-none flex-wrap justify-end gap-2;
}
</style>
