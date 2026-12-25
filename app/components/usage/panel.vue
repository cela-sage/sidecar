<script lang="ts" setup>
import { ListRow, Tooltip } from "@cela/design";
import { useNow } from "@vueuse/core";
import { useContextFill } from "~/composables/conversation/context";

const { conversation, name } = defineProps<{ conversation: string; name: string }>();
const emit = defineEmits<{ close: []; context: [] }>();

const usage = $usage();
const now = useNow({ interval: 30_000 });
const fill = useContextFill(() => conversation);
const limits = computed(() =>
  Usage.rows(usage.limits, now.value.getTime()).map((row) => ({
    ...row,
    about: Usage.about(row, now.value.getTime()),
  })),
);
const usd = computed(() => usage.of(conversation)?.usd);

onMounted(() => void usage.load(conversation));
</script>

<template>
  <ComposerPanel data-region="usage" title="Usage" @close="emit('close')">
    <div class="rows">
      <div v-for="row in limits" :key="row.kind" class="row">
        <UsageMeter :about="row.about" :label="row.name" :percent="row.percent" />
      </div>
      <p v-if="!limits.length" class="none">No plan limits to show. They come with a Claude subscription.</p>
      <Tooltip v-if="fill" label="See what fills it">
        <ListRow class="row" data-region="usage-context" @click="emit('context')">
          <UsageMeter :about="`what ${name} keeps in mind`" label="Context" :percent="fill.percent" />
        </ListRow>
      </Tooltip>
      <p v-if="usd" class="cost">
        <span>This chat so far</span>
        <span class="money">{{ TurnFigures.money(usd) }}</span>
      </p>
    </div>
  </ComposerPanel>
</template>

<style scoped>
.rows {
  @apply flex min-h-0 scrollbar-thin flex-col overflow-y-auto pb-1 [--surface-raised:var(--surface)];
}

.row {
  @apply min-h-0 flex-none px-2 py-2;
}

.none,
.cost {
  @apply m-0 flex flex-none px-2 py-2 ink-text-small;
}

.none {
  @apply text-ink-tertiary;
}

.cost {
  @apply justify-between gap-3 text-ink;
}

.money {
  @apply text-ink-secondary tabular-nums;
}
</style>
