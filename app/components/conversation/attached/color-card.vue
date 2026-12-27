<script lang="ts" setup>
import { ErrorLine } from "@cela/design";

interface Wearer {
  key: string;
  name: string;
}

defineProps<{
  failure?: string;
  label: string;
  line: string;
  wearers: Wearer[];
}>();

defineSlots<{
  default: () => VNode[];
  wearer: (props: { at: number }) => VNode[];
}>();
</script>

<template>
  <ConversationBubble :aria-label="label" class="card" role="group">
    <div class="wearers">
      <div v-for="(one, at) in wearers" :key="one.key" class="wearer">
        <slot :at="at" name="wearer" />
        <span class="name">{{ one.name }}</span>
      </div>
    </div>
    <slot />
    <ErrorLine v-if="failure" :text="failure" />
    <p v-else class="line" aria-live="polite">{{ line }}</p>
  </ConversationBubble>
</template>

<style scoped>
.card {
  @apply w-110 gap-4 py-3;
}

.wearers {
  @apply flex min-h-24 items-end gap-4 pt-3;
}

.wearer {
  @apply flex min-w-0 flex-col items-center gap-2;
}

.name {
  @apply max-w-full truncate ink-text-small text-ink-secondary;
}

.wearer:first-child .name {
  @apply text-ink;
}

.line {
  @apply m-0 pr-(--stamp-width,0px) ink-text-small text-ink-secondary;
}
</style>
