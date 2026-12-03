<script lang="ts" setup>
import { Check, ChevronDown, Lock, X } from "@lucide/vue";
import { OwnerAsks } from "~~/shared/utils/owner-asks";
import type { ConfigChange, ConfigList, ConfigRow, ConfigValue } from "~~/shared/types/config";
import type { SheetTab } from "./sheet/tabs.vue";

type Tab = "all" | "changed";

interface Refusal {
  key: string;
  deny: string;
}

const SAVED_STANDS_MS = 1600;

const sc = useSidecar();
const chrome = useChrome();
const dock = $dock();
const forms = $commandForms();
const presence = $presence();
const prompt = $prompt();
const claude = $claude();

const isOpen = ref(false);
const list = ref<ConfigList>();
const query = ref("");
const tab = ref<Tab>("all");
const saved = ref<string>();
const refusal = ref<Refusal>();
const asking = ref<string>();
const typed = ref<Partial<Record<string, string>>>({});
let savedTimer: ReturnType<typeof setTimeout> | undefined;

const key = computed(() => sc.sessionKey.value ?? "");
const rows = computed(() => (list.value?.state === "read" ? list.value.rows : []));
const changed = computed(() => rows.value.filter(SessionConfig.isChanged));
const isSearching = computed(() => !!query.value.trim());
const found = computed(() => rows.value.filter((row) => SessionConfig.matches(row, query.value)));
const groups = computed(() => {
  if (isSearching.value) return [{ title: "", rows: found.value }];
  return tab.value === "changed" ? [{ title: "", rows: changed.value }] : SessionConfig.grouped(rows.value);
});
const tabs = computed((): SheetTab<Tab>[] => [
  { id: "all", label: "All", count: rows.value.length },
  { id: "changed", label: "Changed", count: changed.value.length },
]);
const isEmpty = computed(() => !groups.value.some((group) => group.rows.length));

const load = async (): Promise<void> => {
  list.value = undefined;
  if (presence.isOffline) {
    list.value = { state: "offline" };
    return;
  }
  const url = `/api/sessions/${encodeURIComponent(key.value)}/config`;
  list.value = await $fetch<ConfigList>(url).catch((): ConfigList => ({ state: "older" }));
};

const open = async (): Promise<void> => {
  isOpen.value = true;
  query.value = "";
  tab.value = "all";
  refusal.value = undefined;
  typed.value = {};
  await load();
};

const close = (): void => {
  isOpen.value = false;
  clearTimeout(savedTimer);
  saved.value = undefined;
  prompt.focus();
};

watchEffect(() => {
  if (forms.configAsked !== sc.sessionKey.value || !forms.configAsked) return;
  forms.configAsked = undefined;
  void open();
});

watch(
  () => presence.isOffline,
  () => {
    if (isOpen.value) void load();
  },
);

const change = async (row: ConfigRow, value: ConfigValue): Promise<void> => {
  refusal.value = undefined;
  saved.value = undefined;
  asking.value = OwnerAsks.config({ key: row.key, value }) ? row.key : undefined;
  const reply = await $fetch<ConfigChange>(`/api/sessions/${encodeURIComponent(key.value)}/config`, {
    body: { key: row.key, value },
    method: "POST",
  }).catch((error: unknown): ConfigChange => ({ deny: failReason(error) ?? "This conversation did not answer" }));
  asking.value = undefined;
  if ("deny" in reply) {
    refusal.value = { key: row.key, deny: reply.deny };
    return;
  }
  row.value = reply.value;
  saved.value = row.key;
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => (saved.value = undefined), SAVED_STANDS_MS);
};

const textOf = (row: ConfigRow): string => typed.value[row.key] ?? String(row.value);

const forget = ({ key: name }: ConfigRow): void => {
  const { [name]: _gone, ...rest } = typed.value;
  typed.value = rest;
};

const saveTyped = async (row: ConfigRow): Promise<void> => {
  const text = textOf(row);
  if (text === String(row.value)) return forget(row);
  await change(row, row.kind === "number" ? Number(text) : text);
  forget(row);
};

const openTerminal = (): void => {
  close();
  dock.attach(key.value, "/config").catch(() => chrome.toast("/config did not open in the terminal", "destructive"));
};

onBeforeUnmount(() => clearTimeout(savedTimer));
</script>

<template>
  <ConversationSheetFrame :is-open="isOpen" meta="every new session" title="Config" @close="close">
    <template #head>
      <span class="line">These change your defaults. The pills in the prompt change only this session.</span>
      <ConversationSheetSearch v-model="query" placeholder="Search settings">
        <template v-if="isSearching">{{ found.length }} of {{ rows.length }}</template>
      </ConversationSheetSearch>
      <ConversationSheetTabs v-if="rows.length && !isSearching" v-model="tab" label="Which settings" :tabs="tabs" />
    </template>

    <ConversationOffline
      v-if="list?.state === 'offline'"
      class="fill"
      is-stacked
      reason="Offline, so it can't read your config"
    />
    <ConversationSheetNote v-else-if="list?.state === 'older'">
      <span>This conversation started before this screen, so its config opens in the terminal.</span>
      <UiButton size="xs" variant="primary" @click="openTerminal">Open /config</UiButton>
    </ConversationSheetNote>
    <ConversationSheetNote v-else-if="!list">Reading your config</ConversationSheetNote>
    <ConversationSheetNote v-else-if="isEmpty">
      {{ isSearching ? `No setting matches ${query.trim()}` : "Every setting is at its default" }}
    </ConversationSheetNote>
    <ConversationSheetBody v-else>
      <template v-if="claude.state.installed && !isSearching && tab === 'all'">
        <ConversationSheetGroup title="Claude Code" />
        <div class="row">
          <div class="row-main">
            <span class="label">Version</span>
            <span class="saved">
              {{ claude.state.installed.version }}
              <template v-if="claude.installedOn">, installed {{ claude.installedOn }}</template>
            </span>
          </div>
          <span v-if="claude.state.isNew" class="saved note" role="status">
            The sidecar has not run this version before. This note leaves when the first conversation starts on it
            clean.
          </span>
        </div>
      </template>
      <template v-for="group in groups" :key="group.title">
        <ConversationSheetGroup v-if="group.title" :title="group.title" />
        <div v-for="row in group.rows" :key="row.key" class="row">
          <div class="row-main">
            <UiIcon v-if="row.isLocked" aria-label="Locked" class="lock" :icon="Lock" size="xs" />
            <span class="label" :data-locked="row.isLocked" :data-tip="row.description ?? row.key">{{
              row.label
            }}</span>
            <span v-if="asking === row.key" class="saved" role="status">Waiting for your fingerprint</span>
            <span v-else-if="saved === row.key" class="saved" role="status">Saved</span>
            <ConversationSheetSwitch
              v-if="row.kind === 'boolean'"
              :is-locked="row.isLocked"
              :is-on="!!row.value"
              :label="row.label"
              :tip="row.isLocked ? 'This one is set for you, so it stays' : undefined"
              @flip="change(row, !row.value)"
            />
            <UiPopover
              v-else-if="row.kind === 'choice' && !row.isLocked"
              :estimated-height="240"
              placement="bottom"
              width="w-52"
            >
              <template #trigger="{ open: isPicking }">
                <button
                  class="choice plain-button focusable"
                  aria-haspopup="menu"
                  :aria-expanded="isPicking"
                  type="button"
                >
                  <span class="choice-value">{{ row.value }}</span>
                  <UiIcon class="chevron" :icon="ChevronDown" size="xs" />
                </button>
              </template>
              <template #default="{ close: done }">
                <div class="menu" role="menu" :aria-label="row.label">
                  <button
                    v-for="option in row.options"
                    :key="option"
                    class="option plain-button focusable"
                    :aria-checked="option === row.value"
                    role="menuitemradio"
                    type="button"
                    @click="
                      done();
                      option === row.value || change(row, option);
                    "
                  >
                    <span class="option-name">{{ option }}</span>
                    <UiIcon v-if="option === row.value" :icon="Check" size="xs" />
                  </button>
                </div>
              </template>
            </UiPopover>
            <UiTextInput
              v-else
              :aria-label="row.label"
              class="field"
              :data-tip="row.isLocked ? 'This one is set for you, so it stays' : undefined"
              :model-value="textOf(row)"
              :readonly="row.isLocked"
              spellcheck="false"
              @blur="forget(row)"
              @keydown.enter.prevent="saveTyped(row)"
              @update:model-value="typed[row.key] = $event ?? ''"
            />
            <button
              v-if="tab === 'changed' && !isSearching && !row.isLocked"
              class="reset plain-button focusable"
              aria-label="Back to its default"
              data-tip="Back to its default"
              type="button"
              @click="change(row, SessionConfig.resetOf(row))"
            >
              <UiIcon :icon="X" size="xs" />
            </button>
          </div>
          <span v-if="refusal?.key === row.key" class="refused" role="status">
            <template v-if="SessionConfig.needsPanel(refusal.deny)">
              Claude Code changes this one only in its own panel.
              <button class="refused-open plain-button focusable" type="button" @click="openTerminal">
                Open /config
              </button>
            </template>
            <template v-else>{{ SessionConfig.saying(refusal.deny) }}</template>
          </span>
        </div>
      </template>
    </ConversationSheetBody>
  </ConversationSheetFrame>
</template>

<style scoped>
.line {
  @apply ink-text-caption text-ink-secondary;
}

.fill {
  @apply flex-1;
}

.row {
  @apply flex flex-col rounded-md;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-surface-raised;
  }
}

.row-main {
  @apply flex min-h-9.5 items-center gap-2.5 px-2;
}

.lock {
  @apply flex-none text-ink-secondary;
}

.label {
  @apply min-w-0 flex-1 truncate ink-text-small font-medium text-ink;
}

.label[data-locked="true"] {
  @apply text-ink-secondary;
}

.saved {
  @apply flex-none ink-text-caption text-ink-secondary;
}

.note {
  @apply px-2 pb-2;
}

.choice {
  @apply inline-flex h-6.5 max-w-55 flex-none items-center gap-1 rounded-md border border-line bg-surface pr-1.75 pl-2.25 ink-text-caption font-medium text-ink;
}

.choice:hover,
.choice[aria-expanded="true"] {
  @apply bg-surface-raised;
}

.choice-value {
  @apply min-w-0 truncate;
}

.chevron {
  @apply flex-none text-ink-secondary;
}

.menu {
  @apply flex max-h-72 flex-col gap-px overflow-y-auto p-1;
}

.option {
  @apply flex min-h-7.5 items-center gap-2 rounded-md border-0 bg-transparent px-2 text-left ink-text-small font-medium text-ink;
}

.option[aria-checked="true"] {
  @apply bg-surface-raised;
}

.option:hover {
  @apply bg-surface-raised;
}

.option-name {
  @apply min-w-0 flex-1;
}

.field[data-variant="field"] {
  @apply h-6.5 w-50 flex-none rounded-md border-line bg-surface px-2.25 py-0 ink-text-caption;
}

.reset {
  @apply inline-flex size-5.5 flex-none items-center justify-center rounded-sm border-0 bg-transparent text-ink-secondary;
}

.reset:hover {
  @apply bg-surface text-ink;
}

.refused {
  @apply px-2 pb-2 ink-text-caption text-danger;
}

.refused-open {
  @apply border-0 bg-transparent p-0 ink-text-caption font-medium text-ink;
}

.refused-open:hover {
  @apply text-ink;
}
</style>
