<script lang="ts" setup>
import { Icon } from "@cela/design";

const {
  ariaPressed,
  danger = false,
  disabled = false,
  kbd,
  to,
} = defineProps<{
  ariaPressed?: boolean;
  danger?: boolean;
  disabled?: boolean;
  kbd?: string;
  to?: string;
}>();
</script>

<template>
  <NuxtLink v-if="to" class="ink-menu__item" :class="{ 'ink-menu__item--danger': danger }" role="menuitem" :to="to">
    <slot />
  </NuxtLink>
  <button
    v-else
    class="ink-menu__item"
    :class="{ 'ink-menu__item--danger': danger }"
    :aria-checked="ariaPressed"
    :disabled="disabled"
    :role="ariaPressed === undefined ? 'menuitem' : 'menuitemcheckbox'"
    type="button"
  >
    <slot />
    <kbd v-if="kbd" class="ink-kbd end">{{ kbd }}</kbd>
    <Icon v-if="ariaPressed" class="end" name="check" />
  </button>
</template>

<style scoped>
.end {
  @apply ml-auto;
}
</style>
