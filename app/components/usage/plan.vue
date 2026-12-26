<script lang="ts" setup>
import { MenuList } from "@cela/design";
import type { PlanView } from "~/utils/plan";

const { plan } = defineProps<{ plan: PlanView }>();

const rows = computed(() => Plan.rows(plan));
</script>

<template>
  <MenuList data-region="plan" label="Your Claude plan">
    <div
      v-for="row in rows"
      :key="row.id"
      aria-disabled="true"
      class="ink-menu__item row"
      role="menuitem"
      :class="{ 'ink-menu__item--detail': row.detail }"
    >
      <span class="ink-menu__label">
        {{ row.name }}
        <span v-if="row.detail" class="ink-menu__detail">{{ row.detail }}</span>
      </span>
      <UsageShare v-if="row.share !== undefined" class="value" :label="row.name" :part="row.part" :share="row.share" />
      <span v-else class="value" :data-tight="row.isTight">{{ row.value }}</span>
    </div>
    <p v-if="plan.advice" class="note" :data-loud="true">{{ plan.advice }}</p>
    <p v-if="plan.isEstimate" class="note">Sidecar's estimate at list prices, from the chats on this Mac.</p>
  </MenuList>
</template>

<style scoped>
.row {
  @apply cursor-default;
}

.value {
  @apply flex-none ink-text-small text-ink-secondary tabular-nums;
}

.value[data-tight="true"] {
  @apply text-ink;
}

.note {
  @apply m-0 px-2.5 py-1.5 ink-text-small text-ink-tertiary;
}

.note[data-loud="true"] {
  @apply text-ink-secondary;
}
</style>
