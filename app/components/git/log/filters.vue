<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import { uniq } from "es-toolkit";

const { branches, log, tab } = $git();
const field = useTemplateRef<HTMLInputElement>("field");
const path = ref("");

const authors = computed(() => uniq(log.rows.map((one) => one.author)).toSorted());
const bases = computed(() => uniq([tab.repo?.label ?? "HEAD", tab.repo?.mainName].filter(Boolean)).join(", "));

const applyPath = (close: () => void): void => {
  log.path = path.value.trim() || undefined;
  close();
};

defineExpose({ focus: () => field.value?.focus() });
</script>

<template>
  <div class="filters">
    <label class="search">
      <Icon class="glass" name="search" :size="12" />
      <Tooltip class="fill" label="Filter by text or hash · /">
        <input
          ref="field"
          v-model="log.text"
          class="search-field"
          placeholder="Text or hash"
          aria-label="Filter by text or hash"
          @keydown.esc.stop="field?.blur()"
        />
      </Tooltip>
    </label>

    <GitLogFilter
      v-model="log.branch"
      any="This branch and its base"
      :idle="`Branch: ${bases}`"
      name="Branch"
      :options="branches.list.local.map((one) => one.name)"
      @open="branches.load()"
    />
    <GitLogFilter v-model="log.author" any="Anyone" name="Author" :options="authors" />
    <GitLogFilter v-slot="{ close }" v-model="log.path" name="Path" width="w-72">
      <input
        v-model="path"
        class="path-field"
        placeholder="A file or a folder, then ↵"
        aria-label="Filter by path"
        @keydown.enter="applyPath(close)"
      />
    </GitLogFilter>

    <span class="spacer" />
    <span v-if="tab.repo?.hasRemote" class="legend mono-meta">
      <span class="key">
        <span class="dot" data-hollow="true" />
        only here
      </span>
      <span class="key">
        <span class="dot" />
        on origin
      </span>
    </span>
  </div>
</template>

<style scoped>
.filters {
  @apply flex h-10 flex-none items-center gap-1.5 border-b border-b-line px-3.5;
}

.search {
  @apply flex h-6.5 w-50 flex-none items-center gap-1.5 rounded-full border border-line bg-surface px-2.25;
}

.search:focus-within {
  @apply border-line-strong outline-2 outline-offset-2 outline-focus-ring;
}

.fill {
  @apply flex min-w-0 flex-1;
}

.glass {
  @apply flex-none text-ink-secondary;
}

.search-field {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-caption text-ink outline-none;
}

.path-field {
  @apply w-full rounded-md border border-line bg-surface px-2 py-1 ink-text-caption font-mono text-ink outline-none;
}

.spacer {
  @apply flex-1;
}

.legend {
  @apply inline-flex flex-none items-center gap-2.5 text-ink-secondary normal-case;
}

.key {
  @apply inline-flex items-center gap-1;
}

.dot {
  @apply block size-2.25 rounded-full bg-ink-secondary;
}

.dot[data-hollow="true"] {
  @apply border border-ink bg-transparent;
}
</style>
