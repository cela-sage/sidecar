<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { ChatMedia } from "~/components/conversation/media.vue";

const { sounds } = defineProps<{ sounds: ChatMedia[] }>();

const AT_FIRST = 3;

const isOpen = ref(false);

// A line that says "1 more" is as tall as the sound it stands for.
const shown = computed(() => (isOpen.value || sounds.length <= AT_FIRST + 1 ? sounds : sounds.slice(0, AT_FIRST)));
const rest = computed(() => sounds.length - shown.value.length);
</script>

<template>
  <div class="sounds">
    <MarkdownMediaSound v-for="one in shown" :key="one.path" :media="one" />
    <button v-if="rest" class="rest plain-button focusable" type="button" @click="isOpen = true">
      {{ rest }} more sounds
      <Icon name="chevronDown" :size="12" />
    </button>
  </div>
</template>

<style scoped>
.sounds {
  @apply flex w-full flex-col overflow-hidden rounded-lg border border-line bg-surface py-1;
}

.rest {
  @apply flex h-9 items-center gap-1.5 border-0 bg-transparent px-4 text-left ink-text-small text-ink-secondary -outline-offset-2 transition-colors duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .rest:hover {
    @apply text-ink;
  }
}
</style>
