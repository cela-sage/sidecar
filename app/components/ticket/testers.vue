<script lang="ts" setup>
import { Button, Checkbox } from "@cela/design";
import { Tester } from "~~/shared/types/workstream/state";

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
    <span class="ink-text-body font-medium">Who tests it?</span>
    <label v-for="one in Tester" :key="one" class="tester" :data-off="isOff(one)">
      <Checkbox
        :checked="picked.includes(one) && !isOff(one)"
        class="box"
        :disabled="isOff(one)"
        :label="TESTER_SAYS[one].name"
        @update:checked="toggle(one)"
      />
      <span class="says">
        <span class="ink-text-body font-medium">{{ TESTER_SAYS[one].name }}</span>
        <span v-if="TESTER_SAYS[one].says" class="ink-text-caption">{{ TESTER_SAYS[one].says }}</span>
      </span>
    </label>
    <span class="row">
      <Button size="sm" variant="ghost" @click="emit('cancel')">Cancel</Button>
      <Button size="sm" type="submit" variant="secondary">Move to todo</Button>
    </span>
  </form>
</template>

<style scoped>
.testers {
  @apply flex flex-col gap-1 p-3;
}

.tester {
  @apply flex cursor-pointer items-start gap-3 rounded-lg px-1 py-2 hover:bg-surface-raised;
}

.tester[data-off="true"] {
  @apply cursor-default text-ink-tertiary hover:bg-transparent;
}

.box {
  @apply mt-0.5;
}

.says {
  @apply flex min-w-0 flex-col text-ink-secondary;
}

.says > :first-child {
  @apply text-ink;
}

.tester[data-off="true"] .says > :first-child {
  @apply text-ink-tertiary;
}

.row {
  @apply flex justify-end gap-2 pt-2;
}
</style>
