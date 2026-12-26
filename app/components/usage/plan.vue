<script lang="ts" setup>
import { LineChart, MenuList } from "@cela/design";
import { isLimitKind } from "~~/shared/utils/plan";
import type { PlanView } from "~/utils/plan";

const { plan } = defineProps<{ plan: PlanView }>();
const emit = defineEmits<{ leave: [] }>();

const account = $account();
const rows = computed(() => Plan.rows(plan));
const taken = computed(() => {
  const { id = "", share = 0 } = Plan.fullest(plan) ?? {};
  return isLimitKind(id) && Plan.useOf(share) !== "calm" ? { limit: id, share } : undefined;
});

void account.load();
</script>

<template>
  <MenuList data-region="plan" label="Your Claude plan">
    <p v-if="account.held?.isSignedIn" class="account">
      <span class="kind">{{ account.held.plan ? `Claude ${account.held.plan}` : "Claude" }}</span>
      <span class="email">{{ account.held.email }}</span>
    </p>
    <div
      v-for="row in rows"
      :key="row.id"
      aria-disabled="true"
      class="ink-menu__item row"
      role="menuitem"
      :class="{ 'ink-menu__item--detail': row.detail && !row.chart, 'row--drawn': row.chart }"
    >
      <span class="ink-menu__label">
        {{ row.name }}
        <span v-if="row.detail && !row.chart" class="ink-menu__detail">{{ row.detail }}</span>
      </span>
      <UsageShare v-if="row.share !== undefined" class="value" :label="row.name" :part="row.part" :share="row.share" />
      <span v-else class="value" :data-tight="row.isTight">{{ row.value }}</span>
      <LineChart
        v-if="row.chart"
        v-bind="row.chart"
        class="chart"
        :data-use="Plan.useOf(row.chart.points.at(-1)?.y)"
        :label="`${row.name}, ${row.value}`"
      />
      <span v-if="row.chart && row.detail" class="back">{{ row.detail }}</span>
    </div>
    <p v-if="plan.advice" class="note" :data-loud="true">{{ plan.advice }}</p>
    <p v-if="plan.isEstimate" class="note">Sidecar's estimate at list prices, from the chats on this Mac.</p>
    <UsageTakers v-if="taken" v-bind="taken" @leave="emit('leave')" />
  </MenuList>
</template>

<style scoped>
.account {
  @apply m-0 flex justify-between gap-3 px-2.5 pt-1.5 pb-1 ink-text-small text-ink-tertiary;
}

.kind {
  @apply flex-none;
}

.email {
  @apply truncate;
}

.row {
  @apply cursor-default;
}

.row--drawn {
  @apply flex-wrap gap-y-1.5 pb-2.5;
}

.chart {
  @apply basis-full text-(--heat) usage-heat;
}

.back {
  @apply basis-full text-right ink-text-small text-ink-tertiary;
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
