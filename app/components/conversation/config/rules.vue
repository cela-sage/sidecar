<script lang="ts">
import { Button, Tabs, TextField, type Tab } from "@cela/design";
import type { RuleList } from "~~/shared/types/permission";

export type RulesTab = RuleList | "blocked";
</script>

<script lang="ts" setup>
const {
  conversation,
  mode,
  opensOn = "allow",
} = defineProps<{ conversation: string; mode?: string; opensOn?: RulesTab }>();

const sidecar = $sidecar();
const rules = $rules();
const blocked = $blocked();

const tab = ref<RulesTab>(opensOn);
const list = computed(() => (tab.value === "blocked" ? undefined : tab.value));
const all = computed(() => rules.of(conversation));
const tabs = computed((): Tab[] => [
  { id: "blocked", label: "Recently blocked", count: blocked.rows.length },
  ...SessionRules.lists.map(({ id, name }) => ({
    id,
    label: name,
    count: all.value.filter((one) => one.list === id).length,
  })),
]);
const folder = computed(() => {
  const cwd = sidecar.sessionOf(conversation)?.cwd;
  return cwd ? SessionRules.folderOf(cwd) : undefined;
});
const modeName = computed(() => (mode ? SessionModes.nameOf(mode) : "the mode"));

const { answer, askOnceLanded, command } = useRuleTest({ conversation, modeName: () => modeName.value });
const { add, added, canAdd, isWrong, note, place, remove, rows, typed, undo } = useRuleEdits({
  conversation,
  list: () => list.value,
  onWrite: askOnceLanded,
});

onMounted(() => void rules.load(conversation));
</script>

<template>
  <div class="rules" role="dialog" aria-label="Rules">
    <div class="head">
      <span class="title">{{ list ? "Rules" : "Permissions" }}</span>
      <span class="scope">{{ list ? "every session here" : "every session" }}</span>
    </div>

    <div v-if="list" class="tester">
      <span class="tester-title">Would this run?</span>
      <TextField
        v-model="command"
        aria-label="Would this run?"
        class="field"
        mono
        placeholder="git push origin main"
        spellcheck="false"
      />
      <span v-if="answer" class="answer" :data-quiet="answer.isQuiet" role="status">
        <span>{{ answer.before }}</span>
        <span v-if="answer.rule" class="answer-rule">{{ answer.rule }}</span>
        <span>{{ answer.after }}</span>
      </span>
    </div>

    <Tabs v-model="tab" class="tabs" label="What a rule does" :tabs="tabs" />

    <ConversationConfigBlocked v-if="!list" />
    <p v-else-if="!all.length && !rows.length" class="empty">No rules, so {{ modeName }} answers every prompt.</p>
    <p v-else-if="!rows.length" class="empty">No rules in {{ SessionRules.nameOfList(list) }}.</p>
    <TransitionGroup v-else :key="list" class="rows" name="row" tag="div">
      <ConversationConfigRule
        v-for="row in rows"
        :key="row.id"
        :is-added="row.id === added"
        :row="row"
        @remove="remove(row)"
        @undo="undo(row.id)"
      />
    </TransitionGroup>

    <div v-if="list" class="adding">
      <TextField
        v-model="typed"
        aria-label="New rule"
        :aria-invalid="isWrong"
        class="field"
        mono
        placeholder="Bash(npm test:*)"
        spellcheck="false"
        @keydown.enter.prevent="add"
      />
      <ConversationConfigSavedIn v-model="place" :folder="folder" />
      <Button :disabled="!canAdd" kbd="↵" size="sm" variant="primary" @click="add">Add</Button>
    </div>
    <span v-if="note" class="note" :data-tone="note.tone" role="status">{{ note.text }}</span>
  </div>
</template>

<style scoped>
.rules {
  @apply flex flex-col gap-2 p-3;
}

.head {
  @apply flex items-center gap-2;
}

.title {
  @apply ink-text-small-strong;
}

.scope {
  @apply ink-label text-ink-tertiary;
}

.tester {
  @apply flex flex-col gap-1.5 rounded-md bg-surface p-2.5;
}

.tester-title {
  @apply ink-text-caption-strong text-ink-secondary;
}

.field {
  @apply max-w-none min-w-0 flex-1;
}

.answer {
  @apply ink-text-caption text-ink;
}

.answer[data-quiet="true"] {
  @apply text-ink-secondary;
}

.answer-rule {
  @apply ink-text-meta;
}

.empty {
  @apply px-1.5 pt-4.5 pb-5 text-center ink-text-small text-pretty text-ink-secondary;
}

.rows {
  @apply relative flex max-h-56 flex-col gap-px overflow-y-auto;
}

.row-move {
  transition: transform var(--duration-base) var(--ease-out);
  @apply motion-reduce:transition-none;
}

.row-leave-active {
  @apply absolute inset-x-0;
  transition: opacity var(--duration-quick) var(--ease-out);
}

.row-leave-to {
  @apply opacity-0;
}

.adding {
  @apply relative flex items-center gap-1.5 border-t border-line pt-2;
}

.note {
  @apply ink-text-caption text-pretty text-ink-secondary;
}

.note[data-tone="error"] {
  @apply text-danger;
}

.note[data-tone="warning"] {
  @apply text-ink;
}
</style>
