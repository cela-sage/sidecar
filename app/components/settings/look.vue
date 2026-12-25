<script lang="ts" setup>
import { Button } from "@cela/design";
import { useTimeoutFn } from "@vueuse/core";

const FRESH_MS = 4000;

const { look } = defineProps<{ look: () => Promise<string | undefined> }>();
const failure = defineModel<string>("failure");

const isLooking = ref(false);
const isFresh = ref(false);
const settle = useTimeoutFn(() => (isFresh.value = false), FRESH_MS, { immediate: false });

const label = computed(() => {
  if (isLooking.value) return "Checking";
  return isFresh.value ? "Up to date" : "Check for an update";
});

const press = async (): Promise<void> => {
  isLooking.value = true;
  failure.value = await look();
  isLooking.value = false;
  if (failure.value) return;
  isFresh.value = true;
  settle.start();
};
</script>

<template>
  <Button aria-live="polite" :disabled="isLooking || isFresh" @click="press">{{ label }}</Button>
</template>
