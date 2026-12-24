<script lang="ts" setup>
const { label } = defineProps<{ label: string }>();
const emit = defineEmits<{ done: [] }>();

const chart = $projectChart();
const input = useTemplateRef<HTMLInputElement>("input");

const typed = computed({ get: () => chart.typed, set: (text: string) => chart.type(text) });

const commit = (): void => {
  chart.commit();
  if (!chart.naming) emit("done");
};

const drop = (): void => {
  chart.drop();
  emit("done");
};

// Leaving the field keeps a name that fits and lets go of one that is taken.
const leave = (): void => {
  chart.commit();
  chart.drop();
};

onMounted(() => {
  input.value?.focus({ preventScroll: true });
  input.value?.select();
});
</script>

<template>
  <input
    ref="input"
    v-model="typed"
    class="field"
    :aria-label="label"
    placeholder="Name it"
    @blur="leave"
    @click.stop
    @keydown.enter.prevent.stop="commit"
    @keydown.esc.prevent.stop="drop"
  />
  <span class="note" role="status">{{ chart.note }}</span>
</template>

<style scoped>
.field {
  @apply m-0 min-w-0 border-0 bg-transparent p-0 text-ink caret-ink outline-none placeholder:text-ink-tertiary;
  font: inherit;
  letter-spacing: inherit;
}

.note {
  @apply ink-text-caption whitespace-nowrap text-ink-secondary;
}
</style>
