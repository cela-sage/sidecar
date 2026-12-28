<script lang="ts" setup>
import { ListRow, Tooltip } from "@cela/design";
import { useContextFill } from "~/composables/conversation/context";

const { conversation, name } = defineProps<{ conversation: string; name: string }>();
const emit = defineEmits<{ close: []; context: [] }>();

const usage = $usage();
const plan = usePlan();
const fill = useContextFill(() => conversation);
const usd = computed(() => usage.of(conversation)?.usd);

onMounted(() => {
  usage.looked();
  void usage.load(conversation);
});
</script>

<template>
  <ComposerPanel data-region="usage" title="Usage" @close="emit('close')">
    <div class="rows">
      <div v-for="line in plan.lines" :key="line.id" class="row used" :data-use="Plan.useOf(line.share)">
        <UsageMeter
          :about="[line.about, line.aside].filter(Boolean).join(' · ')"
          :label="line.name"
          :share="line.share"
          :value="line.value"
        />
      </div>
      <Tooltip v-if="fill" label="See what fills it">
        <ListRow class="row" data-region="usage-context" @click="emit('context')">
          <UsageMeter
            :about="`what ${name} keeps in mind`"
            label="Context"
            :share="fill.percent / 100"
            :value="`${fill.percent}%`"
          />
        </ListRow>
      </Tooltip>
      <p v-if="usd" class="cost">
        <span>This chat so far</span>
        <span class="money">{{ Count.money(usd) }}</span>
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

.used {
  @apply usage-heat;
}

.cost {
  @apply m-0 flex flex-none px-2 py-2 ink-text-small;
}

.cost {
  @apply justify-between gap-3 text-ink;
}

.money {
  @apply text-ink-secondary tabular-nums;
}
</style>
