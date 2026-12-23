<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import { CodeEditor, DiffEditor } from "@cela/design/editor";

const { id, label } = defineProps<{ id: string; label: string }>();

const rules = $projectRule();
const ask = $projectAsk();
const code = useTemplateRef<InstanceType<typeof CodeEditor>>("code");
const diff = useTemplateRef<InstanceType<typeof DiffEditor>>("diff");
const top = ref(0);
const PATH = "CLAUDE.md";

const job = computed(() => rules.jobOf(id));
const miss = computed(() => rules.missOf(id));
const text = computed({ get: () => rules.textOf(id), set: (next: string) => rules.type(id, next) });
const original = computed(() => rules.storedOf(id));
const proposed = computed({
  get: () => (job.value?.kind === "proposed" ? job.value.text : ""),
  set: (next: string) => rules.revise(id, next),
});

// The two sides meet once every change is taken or refused, and what they agree on is the rule.
const settle = (): void => {
  const sides = diff.value?.diff?.getModel();
  if (!sides) return;
  const agreed = sides.modified.getValue();
  if (sides.original.getValue() !== agreed) return;
  top.value = diff.value?.diff?.getModifiedEditor().getScrollTop() ?? 0;
  if (agreed === original.value) rules.forget(id);
  else rules.type(id, agreed);
};

// A change far down a long rule comes into view, and the rule stays there once it is settled.
watch(
  () => diff.value?.diff,
  (editor) => editor?.revealFirstDiff(),
);
watch(
  () => code.value?.editor,
  (editor) => editor?.setScrollTop(top.value),
);

// One editor holds every rule in turn, so going from one to the next never empties the card.
watch(
  () => id,
  () => {
    top.value = 0;
    code.value?.editor?.setScrollTop(0);
    code.value?.editor?.updateOptions({ ariaLabel: label });
  },
  { flush: "post" },
);
</script>

<template>
  <div class="rule" :data-under="!!ask.exchange">
    <DiffEditor
      v-if="job?.kind === 'proposed'"
      ref="diff"
      v-model="proposed"
      class="code"
      fill
      inline
      :label="`What changes in ${label}`"
      :original="original"
      :path="PATH"
      @hunk="settle"
    />
    <CodeEditor v-else ref="code" v-model="text" class="code" fill :label="label" :path="PATH" />
    <div v-if="job?.kind === 'failed'" class="failed">
      <ErrorLine :text="job.failure" />
      <Button size="sm" @click="original ? rules.forget(id) : rules.retry(id)">
        {{ original ? "Keep it as it is" : "Try again" }}
      </Button>
    </div>
    <p v-else-if="job?.kind === 'writing'" class="writing breathe" role="status">
      Chief of Staff is writing these rules
    </p>
    <ErrorLine v-else-if="miss" class="miss" :text="miss" />
  </div>
</template>

<style scoped>
.rule {
  @apply flex size-full min-h-0 flex-col gap-2 transition-[padding] duration-slow ease-out motion-reduce:transition-none;
}

/* What Chief of Staff says rises over the foot of the card, so the rule ends above it. */
.rule[data-under="true"] {
  @apply pb-20;
}

.code {
  @apply min-h-0 flex-1 rounded-lg bg-surface;
}

/* Monaco paints the card's ground, so the lines are given the one below it, inside an edge that holds still. */
.code :deep(:is(.monaco-editor, .monaco-diff-editor)) {
  --vscode-editor-background: var(--surface);
  --vscode-editorGutter-background: var(--surface);
}

.failed {
  @apply flex items-center gap-3 px-2;
}

.miss,
.writing {
  @apply m-0 px-2;
}

.writing {
  @apply ink-text-small text-ink-secondary;
}
</style>
