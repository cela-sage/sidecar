<script lang="ts" setup>
import { Icon } from "@cela/design";

const nav = $nav();
const search = $search();
const cover = $cover();
const settings = $settings();
const chief = $chief();

watch(
  () => nav.here,
  () => {
    cover.close();
    settings.close();
  },
);
</script>

<template>
  <div class="side" data-region="side-rows" :data-space="chief.isCrossing && chief.isInFront ? 'projects' : undefined">
    <ChromeSideTop />
    <button class="find plain-button focusable" data-region="side-find" type="button" @click="search.open()">
      <Icon name="search" />
      <span class="words">Search</span>
      <kbd class="ink-kbd">⌘⇧F</kbd>
    </button>
    <ChiefProjects v-if="chief.isInFront" />
    <OrgTree v-else />
    <OrgRises />
    <UpdateRow />
  </div>
</template>

<style scoped>
.side {
  @apply @container/side flex min-h-0 flex-1 flex-col;
}

.find {
  @apply mx-2 mb-2 flex h-9 flex-none items-center gap-2 rounded-full border-0 bg-surface-raised px-3 text-left ink-text-body text-ink-tertiary;
}

.find > svg {
  @apply transition-[scale] duration-base ease-out;
}

.words {
  @apply min-w-0 flex-1 truncate;
}

.find .ink-kbd {
  @apply opacity-0 transition-opacity duration-quick ease-out;
}

.find:is(:hover, :focus-visible) .ink-kbd {
  @apply opacity-100;
}

@container side (max-width: 9rem) {
  .find {
    @apply px-6.5;
  }

  .find > svg {
    scale: calc(36 / 28);
  }

  .find :is(.words, .ink-kbd) {
    @apply hidden;
  }
}
</style>
