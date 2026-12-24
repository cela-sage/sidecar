<script lang="ts" setup>
import { AgentAvatar, Icon, type Agent } from "@cela/design";

const {
  face,
  isOpenable = true,
  text,
  verb,
  who,
} = defineProps<{
  face?: Agent;
  isOpenable?: boolean;
  text: string;
  verb: string;
  who: string;
}>();
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <li class="person">
    <component
      :is="isOpenable ? 'button' : 'div'"
      class="head"
      :class="{ 'plain-button focusable': isOpenable }"
      :type="isOpenable ? 'button' : undefined"
      @click="isOpenable && emit('open')"
    >
      <AgentAvatar v-if="face" v-bind="face" :size="28" />
      <span v-else class="glyph"><Icon name="key" /></span>
      <span class="words">
        <span class="wants"
          ><b class="who">{{ who }}</b> {{ verb }}</span
        >
        <span class="text">{{ text }}</span>
      </span>
      <Icon v-if="isOpenable" class="go" name="chevronRight" />
    </component>
    <div v-if="$slots.default" class="acts"><slot /></div>
  </li>
</template>

<style scoped>
.person {
  @apply flex flex-col not-first:border-t not-first:border-t-line;
}

.head {
  @apply flex w-full items-center gap-3 border-0 bg-transparent px-3 py-2.5 text-left text-ink;
}

button.head {
  @apply transition-colors duration-quick ease-out hover:bg-surface-raised;
}

.glyph {
  @apply grid size-7 flex-none place-items-center text-ink-secondary;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.wants {
  @apply ink-text-body;
}

.who {
  @apply font-medium;
}

.text {
  @apply line-clamp-2 ink-text-small wrap-anywhere text-ink-secondary;
}

.go {
  @apply flex-none text-ink-tertiary;
}

.acts {
  @apply flex flex-col items-start gap-2 pr-3 pb-3 pl-13;
}
</style>
