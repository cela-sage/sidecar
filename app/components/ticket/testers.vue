<script lang="ts" setup>
import { Tester } from "~~/shared/types/task";

const { needsPr = false } = defineProps<{ needsPr?: boolean }>();
const emit = defineEmits<{ cancel: []; move: [testing: Tester[]] }>();

const TESTER_SAYS: Record<Tester, { name: string; says: string }> = {
  qa: { name: "QA", says: "Tests it against the spec" },
  you: { name: "You", says: "You read the handoff before it closes" },
  pr: { name: "PR Approval", says: "" },
};

const picked = ref<Tester[]>(["qa", "you"]);

const isOff = (tester: Tester): boolean => tester === "pr" && !needsPr;

const toggle = (tester: Tester): void => {
  picked.value = Tester.filter((one) => (one === tester ? !picked.value.includes(one) : picked.value.includes(one)));
};

const move = (): void =>
  emit(
    "move",
    picked.value.filter((one) => !isOff(one)),
  );
</script>

<template>
  <form class="testers" @submit.prevent="move">
    <span class="typo-body font-semibold">Who tests it?</span>
    <label v-for="one in Tester" :key="one" class="tester" :data-off="isOff(one)">
      <input
        class="box"
        type="checkbox"
        :checked="picked.includes(one) && !isOff(one)"
        :disabled="isOff(one)"
        @change="toggle(one)"
      />
      <span class="says">
        <span class="typo-body font-medium">{{ TESTER_SAYS[one].name }}</span>
        <span v-if="TESTER_SAYS[one].says" class="typo-caption">{{ TESTER_SAYS[one].says }}</span>
      </span>
    </label>
    <span class="row">
      <UiButton size="sm" variant="ghost" @click="emit('cancel')">Cancel</UiButton>
      <UiButton size="sm" type="submit" variant="secondary">Move to todo</UiButton>
    </span>
  </form>
</template>

<style scoped>
.testers {
  @apply flex flex-col gap-1 p-3;
}

.tester {
  @apply flex cursor-pointer items-start gap-3 rounded-lg px-1 py-2 hover:bg-sunken;
}

.tester[data-off="true"] {
  @apply cursor-default text-subtle hover:bg-transparent;
}

.box {
  @apply mt-0.5 size-4 flex-none accent-secondary;
}

.says {
  @apply flex min-w-0 flex-col text-muted;
}

.says > :first-child {
  @apply text-fg;
}

.tester[data-off="true"] .says > :first-child {
  @apply text-subtle;
}

.row {
  @apply flex justify-end gap-2 pt-2;
}
</style>
