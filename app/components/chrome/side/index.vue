<script lang="ts" setup>
import { Icon } from "@cela/design";

const nav = $nav();
const search = $search();
const settings = $settings();

watch(() => nav.here, settings.close);
</script>

<template>
  <div class="side">
    <ChromeSideTop />
    <button class="find plain-button focusable" data-region="side-find" type="button" @click="search.open()">
      <Icon name="search" />
      <span class="words">Search</span>
      <kbd class="ink-kbd">⌘⇧F</kbd>
    </button>
    <OrgTree @click="settings.close()" />
  </div>
</template>

<style scoped>
.side {
  @apply @container/side flex min-h-0 flex-1 flex-col;
}

.find {
  @apply mx-2 mb-2 flex h-9 flex-none items-center gap-2 rounded-full border-0 bg-surface-raised px-3 text-left ink-text-body text-ink-tertiary;
}

.words {
  @apply min-w-0 flex-1 truncate;
}

.find .ink-kbd {
  @apply border-0 opacity-0 transition-opacity duration-quick ease-out;
}

.find:is(:hover, :focus-visible) .ink-kbd {
  @apply opacity-100;
}

@container side (max-width: 9rem) {
  .find {
    @apply px-5.5;
  }

  .find :is(.words, .ink-kbd) {
    @apply hidden;
  }
}
</style>
