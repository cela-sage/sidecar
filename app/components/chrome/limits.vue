<script lang="ts" setup>
import { Icon } from "@cela/design";

const plan = usePlan();
</script>

<template>
  <div v-if="plan.lines.length" class="limits" data-region="limits">
    <Popover align="start" label="Your Claude plan" placement="top" width="w-72">
      <template #trigger="{ open }">
        <button
          aria-haspopup="menu"
          aria-label="Your Claude plan"
          class="trigger plain-button focusable"
          type="button"
          :aria-expanded="open"
        >
          <span v-if="plan.says">{{ plan.says }}</span>
          <span v-if="plan.bars.length" class="bars">
            <span v-for="bar in plan.bars" :key="bar.id" class="bar">
              {{ bar.label }}
              <UsageShare :label="bar.label" :share="bar.share" />
            </span>
          </span>
          <Icon name="chevronDown" :size="14" />
        </button>
      </template>
      <template #default="{ close }">
        <UsagePlan :plan="plan" @leave="close()" />
      </template>
    </Popover>
  </div>
</template>

<style scoped>
.limits {
  @apply flex items-center px-2;
}

.trigger {
  @apply inline-flex h-7 items-center gap-2 rounded-lg px-2.5 ink-text-caption whitespace-nowrap text-ink-secondary tabular-nums transition-colors duration-instant ease-out hover:bg-ink/5;
}

.trigger[aria-expanded="true"] {
  @apply bg-ink/10;
}

.bars {
  @apply inline-flex items-center gap-4;
}

.bar {
  @apply inline-flex items-center gap-2;
}
</style>
