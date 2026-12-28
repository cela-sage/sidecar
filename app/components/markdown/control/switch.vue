<script lang="ts" setup>
import { Switch } from "@cela/design";
import { PressControls } from "~~/shared/utils/press/index.ts";

const { label, name, on = false } = defineProps<{ label: string; name: string; on?: boolean }>();

const { OFF, ON } = PressControls;
const id = useId();
const { isHeld, value } = usePartControl(() => ({ kind: "switch", label, name, value: on ? ON : OFF }));
const isOn = computed({ get: () => value.value === ON, set: (is) => (value.value = is ? ON : OFF) });
</script>

<template>
  <div class="part">
    <label class="label" :for="id">{{ label }}</label>
    <Switch :id="id" v-model="isOn" :disabled="isHeld" />
  </div>
</template>

<style scoped>
.part {
  @apply flex w-102 max-w-full items-center justify-between gap-4;
}

.label {
  @apply cursor-pointer ink-text-small-strong;
}
</style>
