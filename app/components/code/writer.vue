<script lang="ts" setup>
import type * as MonacoApi from "monaco-editor";
import type { CodeBlameAsk } from "~~/shared/api/code";
import { LineEnd } from "~/utils/monaco/line-end";

const {
  api: monaco,
  ask,
  editor,
  isDirty = false,
} = defineProps<{
  api: typeof MonacoApi;
  ask: CodeBlameAsk;
  editor: MonacoApi.editor.ICodeEditor;
  isDirty?: boolean;
}>();

const { branches, edit, picked, place } = $code();
const turn = useCodeTurn();
const line = ref<number>();
const end = LineEnd.attach({ api: monaco, editor, onLine: (next) => (line.value = next) });

const { data } = useApi(() => (place.at ? api.code.blame(place.at, ask) : undefined), {
  watch: () => [ask.path, ask.rev, ask.tree, !ask.rev && turn.value],
});
const commits = computed(() => new Map(data.value?.commits.map((one) => [one.sha, one])));

// What is typed moves the lines, so nothing is said of them until the file is saved and read again.
const run = computed(() => {
  const at = line.value;
  return at && !isDirty && !edit.current ? data.value?.runs.findLast(({ from }) => from <= at) : undefined;
});
const commit = computed(() => run.value?.was && commits.value.get(run.value.was.sha));
const agent = computed(() =>
  run.value?.was ? commit.value?.maker : branches.all.find((one) => one.tree?.path === ask.tree)?.agent,
);
const who = computed(() => agent.value?.face.name ?? commit.value?.author ?? "You");

const open = (): void => {
  const { from, was } = run.value ?? {};
  if (!was) return picked.take({ kind: "work", tree: ask.tree });
  if (commit.value && from && line.value)
    picked.openCommit(commit.value, { ...was, line: was.line + line.value - from });
};

onBeforeUnmount(end.dispose);
</script>

<template>
  <Teleport :to="end.host">
    <div v-if="run" class="end">
      <button class="writer plain-button focusable" type="button" @click="open">
        <CodeFace v-if="agent" :agent="agent" />
        <span class="name">{{ who }}</span>
        <span class="what">{{ commit ? commit.subject : "not committed" }}</span>
        <time v-if="commit" class="when">{{ When.brief(commit.at) }}</time>
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.end {
  @apply @container/end flex size-full items-center justify-end;
}

.writer {
  @apply pointer-events-auto flex h-full min-w-0 items-center gap-2 rounded-sm px-2 ink-text-small font-sans text-ink-tertiary;
}

.writer:hover {
  @apply text-ink-secondary;
}

.name {
  @apply min-w-0 shrink-0 truncate text-ink-secondary;
}

.what {
  @apply min-w-0 truncate;
}

@container end (max-width: 16rem) {
  .what {
    @apply hidden;
  }
}

@container end (max-width: 8rem) {
  .when {
    @apply hidden;
  }
}

@container end (max-width: 3.5rem) {
  .writer {
    @apply hidden;
  }
}
</style>
