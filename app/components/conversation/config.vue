<script lang="ts" setup>
import { Layer, useShortcuts } from "@cela/design";
import { Check, ChevronDown, Lock, Search, X } from "@lucide/vue";
import { OwnerAsks } from "~~/shared/utils/owner-asks";
import type { ConfigChange, ConfigList, ConfigRow, ConfigValue } from "~~/shared/types/config";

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

const isOpen = ref(false);
const list = ref<ConfigList>();
const query = ref("");
const tab = ref<Tab>("all");
const saved = ref<string>();
const refusal = ref<Refusal>();
const asking = ref<string>();
const typed = ref<Partial<Record<string, string>>>({});
const searchBox = useTemplateRef<HTMLElement>("searchBox");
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
  await nextTick();
  searchBox.value?.querySelector("input")?.focus();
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

useShortcuts({}, { dismiss: close, layer: Layer.Overlay, when: isOpen });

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
  <Teleport to="body">
    <div v-if="isOpen" class="scrim" @click.self="close">
      <section class="screen" aria-label="Config" aria-modal="true" role="dialog">
        <header class="top">
          <div class="head">
            <span class="title">Config</span>
            <span class="mono-meta">every new session</span>
            <span class="spacer" />
            <button
              class="close plain-button focusable"
              aria-label="Close"
              data-tip="Close · esc"
              type="button"
              @click="close"
            >
              <UiIcon :icon="X" size="sm" />
            </button>
          </div>
          <span class="line">These change your defaults. The pills in the prompt change only this session.</span>
          <div ref="searchBox" class="search">
            <UiTextInput
              v-model="query"
              aria-label="Search settings"
              placeholder="Search settings"
              spellcheck="false"
              type="search"
            >
              <template #leading><UiIcon class="search-icon" :icon="Search" size="xs" /></template>
            </UiTextInput>
            <span v-if="isSearching" class="count">{{ found.length }} of {{ rows.length }}</span>
          </div>
          <div v-if="rows.length && !isSearching" class="tabs" role="tablist" aria-label="Which settings">
            <button
              class="tab plain-button focusable"
              :aria-selected="tab === 'all'"
              role="tab"
              type="button"
              @click="tab = 'all'"
            >
              All <span class="tab-count">{{ rows.length }}</span>
            </button>
            <button
              class="tab plain-button focusable"
              :aria-selected="tab === 'changed'"
              role="tab"
              type="button"
              @click="tab = 'changed'"
            >
              Changed <span class="tab-count">{{ changed.length }}</span>
            </button>
          </div>
        </header>

        <ConversationOffline
          v-if="list?.state === 'offline'"
          class="fill"
          is-stacked
          reason="Offline, so it can't read your config"
        />
        <div v-else-if="list?.state === 'older'" class="fill note" role="status">
          <span>This conversation started before this screen, so its config opens in the terminal.</span>
          <UiButton size="xs" variant="primary" @click="openTerminal">Open /config</UiButton>
        </div>
        <div v-else-if="!list" class="fill note" role="status">Reading your config</div>
        <div v-else-if="isEmpty" class="fill note" role="status">
          {{ isSearching ? `No setting matches ${query.trim()}` : "Every setting is at its default" }}
        </div>
        <div v-else class="body">
          <template v-for="group in groups" :key="group.title">
            <div v-if="group.title" class="group">{{ group.title }}</div>
            <div v-for="row in group.rows" :key="row.key" class="row">
              <div class="row-main">
                <UiIcon v-if="row.isLocked" aria-label="Locked" class="lock" :icon="Lock" size="xs" />
                <span class="label" :data-locked="row.isLocked" :data-tip="row.description ?? row.key">{{
                  row.label
                }}</span>
                <span v-if="asking === row.key" class="saved" role="status">Waiting for your fingerprint</span>
                <span v-else-if="saved === row.key" class="saved" role="status">Saved</span>
                <button
                  v-if="row.kind === 'boolean'"
                  class="switch plain-button focusable"
                  :aria-checked="!!row.value"
                  :aria-disabled="row.isLocked"
                  :aria-label="row.label"
                  :data-tip="row.isLocked ? 'This one is set for you, so it stays' : undefined"
                  role="switch"
                  type="button"
                  @click="row.isLocked || change(row, !row.value)"
                >
                  <span class="knob" aria-hidden="true" />
                </button>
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
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.scrim {
  @apply fixed inset-0 z-40 flex items-center justify-center bg-scrim;
}

.screen {
  @apply flex h-180 max-h-[calc(100%_-_--spacing(12))] w-160 max-w-[calc(100%_-_--spacing(8))] flex-col overflow-hidden rounded-2xl border border-border bg-raised shadow-lg;
}

.top {
  @apply flex flex-none flex-col gap-2.5 border-b border-border px-4 pt-3.5 pb-3;
}

.head {
  @apply flex items-center gap-2;
}

.title {
  @apply typo-body-lg font-extrabold tracking-tight;
}

.spacer {
  @apply flex-1;
}

.close {
  @apply inline-flex size-7 flex-none items-center justify-center rounded-lg border-0 bg-transparent text-muted;
}

.close:hover {
  @apply bg-sunken text-fg;
}

.line {
  @apply typo-caption text-muted;
}

.search {
  @apply relative;
}

.search :deep(.text-input-shell[data-variant="field"]) {
  @apply h-8 rounded-lg border-border-strong bg-raised py-0 pr-16 pl-2.5;
}

.search-icon {
  @apply flex-none text-muted;
}

.count {
  @apply absolute top-1/2 right-2.5 -translate-y-1/2 font-mono typo-meta text-subtle;
}

.tabs {
  @apply grid grid-cols-2 gap-0.5 rounded-lg bg-sunken p-0.5;
}

.tab {
  @apply h-6.5 rounded-md border-0 bg-transparent typo-caption font-semibold text-muted;
}

.tab[aria-selected="true"] {
  @apply bg-raised text-fg shadow-sm;
}

.tab-count {
  @apply typo-mono-micro font-mono font-medium;
}

.fill {
  @apply flex-1;
}

.note {
  @apply flex flex-col items-center justify-center gap-3 p-6 text-center typo-body text-pretty text-muted;
}

.body {
  @apply min-h-0 flex-1 overflow-y-auto px-2 pt-1 pb-2;
}

.group {
  @apply px-2 pt-3 pb-1 typo-mono-pico font-mono font-medium tracking-widest text-subtle uppercase;
}

.row {
  @apply flex flex-col rounded-lg;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-sunken;
  }
}

.row-main {
  @apply flex min-h-9.5 items-center gap-2.5 px-2;
}

.lock {
  @apply flex-none text-muted;
}

.label {
  @apply min-w-0 flex-1 truncate typo-body font-medium text-fg;
}

.label[data-locked="true"] {
  @apply text-muted;
}

.saved {
  @apply flex-none typo-caption text-muted;
}

.switch {
  @apply inline-flex h-4.5 w-7.5 flex-none items-center justify-start rounded-full border-0 bg-border-strong p-0.5;
}

.switch[aria-checked="true"] {
  @apply justify-end bg-primary;
}

.switch[aria-disabled="true"] {
  @apply opacity-50;
}

.knob {
  @apply size-3.5 rounded-full bg-raised shadow-sm;
}

.choice {
  @apply inline-flex h-6.5 max-w-55 flex-none items-center gap-1 rounded-lg border border-border bg-raised pr-1.75 pl-2.25 typo-caption font-semibold text-fg;
}

.choice:hover,
.choice[aria-expanded="true"] {
  @apply bg-sunken;
}

.choice-value {
  @apply min-w-0 truncate;
}

.chevron {
  @apply flex-none text-muted;
}

.menu {
  @apply flex max-h-72 flex-col gap-px overflow-y-auto p-1;
}

.option {
  @apply flex min-h-7.5 items-center gap-2 rounded-lg border-0 bg-transparent px-2 text-left typo-body font-medium text-fg;
}

.option[aria-checked="true"] {
  @apply bg-sunken;
}

.option:hover {
  @apply bg-primary-soft;
}

.option-name {
  @apply min-w-0 flex-1;
}

.screen .field[data-variant="field"] {
  @apply h-6.5 w-50 flex-none rounded-lg border-border bg-raised px-2.25 py-0 typo-caption;
}

.reset {
  @apply inline-flex size-5.5 flex-none items-center justify-center rounded-md border-0 bg-transparent text-muted;
}

.reset:hover {
  @apply bg-raised text-fg;
}

.refused {
  @apply px-2 pb-2 typo-caption text-error;
}

.refused-open {
  @apply border-0 bg-transparent p-0 typo-caption font-semibold text-primary-deep;
}

.refused-open:hover {
  @apply text-primary;
}
</style>
