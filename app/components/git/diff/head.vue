<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { GitChange } from "~~/shared/types/git/change";
import type { ReviewFile } from "~~/shared/types/review";
import type { GitPick } from "~/stores/git/list";

const { current, file } = defineProps<{ current: GitChange & GitPick; file: ReviewFile }>();

const comment = $comment();
const log = $gitLog();
const diff = $gitDiff();
const rollback = $gitRollback();

const churn = computed(() => Lines.counts(file.changes));
const canRoll = computed(() => current.scope === "work" && !!diff.view?.restoreCommand);

const rollLabel = computed(() => {
  if (!rollback.isFileArmed) return "Roll back";
  if (current.kind === "U") return "Delete it? Press again";
  return `Roll back +${churn.value.added} −${churn.value.removed}? Press again`;
});
const rollTip = computed(() => {
  if (!rollback.isFileArmed) return "Roll back this file · ⌥⌘Z";
  return `Press again to ${current.kind === "U" ? "delete" : "roll back"} · esc cancels`;
});

const noteFile = (): void =>
  comment.take({ kind: "file", label: basename(file.path), tell: `About ${homePath(file.path)}:` });
</script>

<template>
  <header
    class="bar"
    data-cmt="file"
    :data-cmt-label="basename(file.path)"
    :data-cmt-tell="`About ${homePath(file.path)}:`"
    :data-cmt-excerpt="homePath(file.path)"
  >
    <div class="line">
      <Tooltip :label="homePath(file.path)"
        ><span class="title path">{{ current.path }}</span></Tooltip
      >
      <span class="churn mono-meta">
        <span data-mark="add">+{{ churn.added }}</span>
        <span data-mark="remove">−{{ churn.removed }}</span>
      </span>
      <span class="kind-word mono-meta">{{ GitKinds.WORD[current.kind] }}</span>
      <FaceListButton />
    </div>
    <div class="line" data-split>
      <span class="group">
        <ReviewDisplay />
        <ChromeAction
          icon="users"
          :is-on="log.isBlame"
          shape="inset"
          tip="Blame, who last touched each line · ⌥B"
          @click="log.isBlame = !log.isBlame"
        />
      </span>
      <span class="group">
        <Button size="sm" variant="secondary" @click="noteFile()">Comment</Button>
        <Tooltip v-if="canRoll" :label="rollTip">
          <Button :data-armed="rollback.isFileArmed" size="sm" variant="danger" @click="rollback.pressFile()">
            {{ rollLabel }}
          </Button>
        </Tooltip>
      </span>
    </div>
  </header>
</template>

<style scoped>
.bar {
  @apply flex flex-none flex-col items-stretch gap-1.5 border-b border-b-line px-3.5 py-2.5;
}

.line {
  @apply flex min-w-0 items-center gap-2;
}

.line[data-split] {
  @apply justify-between;
}

.title {
  @apply ink-text-body-strong;
}

.path {
  @apply min-w-0 truncate font-mono;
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
  @apply text-danger;
}

.kind-word {
  @apply flex-none rounded-full bg-surface-raised px-1.5 py-px text-ink-secondary normal-case;
}
</style>
