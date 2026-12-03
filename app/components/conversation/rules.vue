<script lang="ts">
import { Button, Icon, IconButton, Tabs, TextField, Tooltip, type Tab } from "@cela/design";
import { watchDebounced } from "@vueuse/core";
import type { PermissionRule, RuleList, SavePlace } from "~~/shared/types/rules";
import { OwnerAsks } from "~~/shared/utils/owner-asks";
import type { RuleAnswer } from "~/utils/session-rules";

export type RulesTab = RuleList | "blocked";
</script>

<script lang="ts" setup>
interface Row extends PermissionRule {
  id: string;
  isGone: boolean;
}

interface Removed {
  one: PermissionRule & { place: SavePlace };
  id: string;
  index: number;
  at: number;
  timer: ReturnType<typeof setTimeout>;
}

const { mode, opensOn = "allow" } = defineProps<{ mode?: string; opensOn?: RulesTab }>();

const REMOVED_STANDS_MS = 5000;
const ADDED_STANDS_MS = 1600;
const RULE_LANDS_MS = [2500, 6000];
const CHECK_AFTER_MS = 300;

const sc = useSidecar();
const rules = $rules();
const presence = $presence();
const blocked = $blocked();

const tab = ref<RulesTab>(opensOn);
const isBlockedTab = computed(() => tab.value === "blocked");
const tabs = computed((): Tab[] => [
  { id: "blocked", label: "Recently blocked", count: blocked.rows.length },
  ...SessionRules.lists.map((one) => ({ id: one.id, label: one.name, count: countOf(one.id) })),
]);
const typed = ref("");
const place = ref<SavePlace>("local");
const isPlacing = ref(false);
const tested = ref("");
const answer = ref<RuleAnswer>();
const removed = ref<Removed[]>([]);
const added = ref<string>();
const isAsking = ref(false);
const refusal = ref<string>();
let addedTimer: ReturnType<typeof setTimeout> | undefined;
let landedTimers: ReturnType<typeof setTimeout>[] = [];

const key = computed(() => sc.sessionKey.value ?? "");
const all = computed(() => rules.of(key.value));
const folder = computed(() => {
  const cwd = sc.sessions.value.find((one) => one.key === key.value)?.cwd;
  return cwd ? SessionRules.folderOf(cwd) : undefined;
});
const modeName = computed(() => (mode ? SessionModes.nameOf(mode) : "the mode"));
const newRule = computed(() => typed.value.trim());
const problem = computed(() => (newRule.value ? RuleSyntax.problemOf(newRule.value) : undefined));
const isClash = computed(
  () => tab.value !== "deny" && all.value.some((one) => one.list === "deny" && one.rule === newRule.value),
);
const canAdd = computed(() => !!newRule.value && !problem.value && !isAsking.value);

const idOf = ({ list, place: where, rule }: PermissionRule): string => `${list} ${where} ${rule}`;

const rows = computed<Row[]>(() => {
  const listed = all.value
    .filter((one) => one.list === tab.value)
    .map((one): Row => ({ ...one, id: idOf(one), isGone: false }));
  for (const gone of removed.value) {
    if (gone.one.list === tab.value) listed.splice(gone.index, 0, { ...gone.one, id: gone.id, isGone: true });
  }
  return listed;
});

const countOf = (list: RuleList): number => all.value.filter((one) => one.list === list).length;

const check = async (): Promise<void> => {
  const command = tested.value.trim();
  if (!command) {
    answer.value = undefined;
    return;
  }
  if (presence.isOffline) {
    answer.value = SessionRules.offline;
    return;
  }
  const got = await rules.check(key.value, command);
  if (tested.value.trim() === command) answer.value = SessionRules.answerOf(got, modeName.value);
};

watchDebounced(tested, check, { debounce: CHECK_AFTER_MS });
watch([typed, tab], () => (refusal.value = undefined));

// A running session reads a rule from the file about 2 seconds after the write, and later on a busy machine.
const checkOnceLanded = (): void => {
  for (const timer of landedTimers) clearTimeout(timer);
  landedTimers = RULE_LANDS_MS.map((after) => setTimeout(() => void check(), after));
};

const forget = (id: string): void => {
  removed.value = removed.value.filter((one) => one.id !== id);
};

const asking = <T,>(asks: string | undefined, write: () => Promise<T>): Promise<T> => {
  refusal.value = undefined;
  isAsking.value = !!asks;
  return write().finally(() => (isAsking.value = false));
};

const add = async (): Promise<void> => {
  if (!canAdd.value) return;
  if (tab.value === "blocked") return;
  const edit = { list: tab.value, place: place.value, rule: newRule.value };
  const refused = await asking(OwnerAsks.ruleAdded(edit), () => rules.add(key.value, edit));
  if (refused) {
    refusal.value = OwnerAsks.saying("It isn't saved", refused) ?? refused;
    return;
  }
  forget(idOf(edit));
  typed.value = "";
  added.value = idOf(edit);
  clearTimeout(addedTimer);
  addedTimer = setTimeout(() => (added.value = undefined), ADDED_STANDS_MS);
  checkOnceLanded();
};

const remove = async (row: Row): Promise<void> => {
  if (row.place === "managed" || isAsking.value) return;
  const index = rows.value.indexOf(row);
  const one = { list: row.list, place: row.place, rule: row.rule };
  const gone = await asking(OwnerAsks.ruleRemoved(one), () => rules.remove(key.value, one));
  if ("refusal" in gone) {
    refusal.value = OwnerAsks.saying("It isn't removed", gone.refusal) ?? gone.refusal;
    return;
  }
  const timer = setTimeout(() => forget(row.id), REMOVED_STANDS_MS);
  removed.value = [...removed.value, { one, id: row.id, index, at: gone.at, timer }];
  checkOnceLanded();
};

const undo = async (id: string): Promise<void> => {
  const gone = removed.value.find((one) => one.id === id);
  if (!gone || isAsking.value) return;
  clearTimeout(gone.timer);
  const refused = await asking(OwnerAsks.ruleBack(gone.one), () => rules.add(key.value, { ...gone.one, at: gone.at }));
  if (refused) {
    refusal.value = OwnerAsks.saying("It stays removed", refused) ?? refused;
    gone.timer = setTimeout(() => forget(id), REMOVED_STANDS_MS);
    return;
  }
  forget(id);
  checkOnceLanded();
};

const pickPlace = (one: SavePlace): void => {
  place.value = one;
  isPlacing.value = false;
};

onMounted(() => void rules.load(key.value));

onBeforeUnmount(() => {
  clearTimeout(addedTimer);
  for (const timer of [...landedTimers, ...removed.value.map((one) => one.timer)]) clearTimeout(timer);
});
</script>

<template>
  <div class="rules" role="dialog" aria-label="Rules" @click="isPlacing = false">
    <div class="head">
      <span class="title">{{ isBlockedTab ? "Permissions" : "Rules" }}</span>
      <span class="scope">{{ isBlockedTab ? "every session" : "every session here" }}</span>
    </div>

    <div v-if="!isBlockedTab" class="tester">
      <span class="tester-title">Would this run?</span>
      <TextField
        v-model="tested"
        aria-label="Would this run?"
        class="field"
        mono
        placeholder="git push origin main"
        spellcheck="false"
      />
      <span v-if="answer" class="answer" :data-quiet="answer.isQuiet" role="status">
        {{ answer.before }}<span v-if="answer.rule" class="answer-rule">{{ answer.rule }}</span
        >{{ answer.after }}
      </span>
    </div>

    <Tabs v-model="tab" class="tabs" label="What a rule does" :tabs="tabs" />

    <ConversationBlocked v-if="isBlockedTab" />
    <p v-else-if="!all.length && !rows.length" class="empty">No rules, so {{ modeName }} answers every prompt.</p>
    <p v-else-if="!rows.length && tab !== 'blocked'" class="empty">No rules in {{ SessionRules.nameOfList(tab) }}.</p>
    <TransitionGroup v-else :key="tab" class="rows" name="row" tag="div">
      <div v-for="row in rows" :key="row.id" class="row" :data-added="row.id === added" :data-gone="row.isGone">
        <template v-if="row.isGone">
          <span class="removed" role="status"
            >Removed <span class="rule-text">{{ row.rule }}</span></span
          >
          <button class="undo plain-button focusable" type="button" @click="undo(row.id)">Undo</button>
        </template>
        <template v-else>
          <span v-if="row.place === 'managed'" class="lock" role="img" aria-label="Locked">
            <Icon name="lock" :size="12" />
          </span>
          <span class="rule-text grow">{{ row.rule }}</span>
          <Tooltip :label="SessionRules.places[row.place].path">
            <span class="source" tabindex="0">{{ SessionRules.places[row.place].name }}</span>
          </Tooltip>
          <Tooltip v-if="row.place !== 'managed'" class="x" label="Remove">
            <IconButton icon="x" label="Remove" size="sm" @click="remove(row)" />
          </Tooltip>
        </template>
      </div>
    </TransitionGroup>

    <div v-if="!isBlockedTab" class="adding">
      <TextField
        v-model="typed"
        aria-label="New rule"
        :aria-invalid="!!problem"
        class="field"
        mono
        placeholder="Bash(npm test:*)"
        spellcheck="false"
        @keydown.enter.prevent="add"
      />
      <Tooltip label="Where it is saved">
        <button
          class="where plain-button focusable"
          aria-haspopup="menu"
          :aria-expanded="isPlacing"
          type="button"
          @click.stop="isPlacing = !isPlacing"
        >
          {{ SessionRules.places[place].name }}<Icon class="chevron" name="chevronDown" :size="12" />
        </button>
      </Tooltip>
      <Button :disabled="!canAdd" kbd="↵" size="sm" variant="primary" @click="add">Add</Button>
      <div v-if="isPlacing" class="places" role="menu" aria-label="Where it is saved">
        <Tooltip v-if="folder" label="The session's current folder, which /cd moves">
          <span class="place-folder" tabindex="0">In {{ folder }}</span>
        </Tooltip>
        <button
          v-for="one in SessionRules.savePlaces"
          :key="one"
          class="place plain-button focusable"
          :aria-checked="one === place"
          role="menuitemradio"
          type="button"
          @click.stop="pickPlace(one)"
        >
          <span class="words">
            <span class="place-name">{{ SessionRules.places[one].name }}</span>
            <span class="place-path">{{ SessionRules.places[one].path }}</span>
          </span>
          <Icon v-if="one === place" name="check" :size="12" />
        </button>
      </div>
    </div>
    <span v-if="isAsking" class="note" role="status">Waiting for your fingerprint.</span>
    <span v-else-if="refusal" class="note" data-tone="error" role="status">{{ refusal }}</span>
    <span v-else-if="problem" class="note" data-tone="error" role="status">{{ problem }}</span>
    <span v-else-if="isClash" class="note" data-tone="warning" role="status">
      Deny holds this one too, and Deny wins, so it never runs.
    </span>
    <span v-else-if="added" class="note" role="status">It works at once, with no restart.</span>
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
  @apply ink-text-small font-medium;
}

.scope {
  @apply ink-label text-ink-tertiary;
}

.tester {
  @apply flex flex-col gap-1.5 rounded-md bg-surface p-2.5;
}

.tester-title {
  @apply ink-text-caption font-medium text-ink-secondary;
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

.answer-rule,
.rule-text {
  @apply font-mono ink-text-caption;
}

.empty {
  @apply px-1.5 pt-4.5 pb-5 text-center ink-text-small text-pretty text-ink-secondary;
}

.rows {
  @apply relative flex max-h-56 flex-col gap-px overflow-y-auto;
}

.row {
  @apply flex h-8.5 flex-none items-center gap-2 rounded-md px-2;
  transition: background-color var(--duration-base) var(--ease-out);
}

.row[data-gone="true"] {
  @apply bg-surface;
}

.row[data-added="true"] {
  @apply bg-surface;
}

.row-move {
  transition: transform var(--duration-base) var(--ease-out);
}

.row-leave-active {
  @apply absolute inset-x-0;
  transition: opacity var(--duration-quick) var(--ease-out);
}

.row-leave-to {
  @apply opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .row-move {
    transition: none;
  }
}

.lock {
  @apply flex-none text-ink-secondary;
}

.rule-text {
  @apply min-w-0 truncate;
}

.grow {
  @apply flex-1;
}

.source {
  @apply flex-none ink-text-caption text-ink-secondary;
}

.x {
  @apply opacity-0 transition-opacity duration-quick ease-out;
}

.row:hover .x,
.x:focus-within {
  @apply opacity-100;
}

@media (hover: none) {
  .x {
    @apply opacity-100;
  }
}

@media (hover: hover) and (pointer: fine) {
  .row:not([data-gone="true"], [data-added="true"]):hover {
    @apply bg-line;
  }
}

.removed {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.undo {
  @apply flex-none border-0 bg-transparent p-0 ink-text-caption font-medium text-ink;
}

.undo:hover {
  @apply text-ink;
}

.adding {
  @apply relative flex items-center gap-1.5 border-t border-line pt-2;
}

.where {
  @apply inline-flex h-7.5 flex-none items-center gap-1 rounded-md border border-line bg-surface pr-1.75 pl-2.25 ink-text-caption font-medium text-ink;
}

.where:hover,
.where[aria-expanded="true"] {
  @apply bg-line;
}

.chevron {
  @apply text-ink-secondary;
}

.places {
  @apply absolute right-12.5 bottom-9 z-40 flex w-74 flex-col gap-0.5 rounded-md border border-line bg-surface-raised p-1 shadow-float;
}

.place {
  @apply flex items-center gap-2.5 rounded-md border-0 bg-transparent px-2 py-1.75 text-left text-ink;
}

.place[aria-checked="true"],
.place:hover {
  @apply bg-line;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.place-name {
  @apply ink-text-caption font-medium;
}

.place-path,
.place-folder {
  @apply font-mono ink-text-caption text-ink-secondary;
}

.place-folder {
  @apply truncate px-2 pt-1.5 pb-1;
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
