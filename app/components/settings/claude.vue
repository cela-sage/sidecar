<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import { useTimeoutFn } from "@vueuse/core";

const FRESH_MS = 4000;

const claude = $claude();
const isChecking = ref(false);
const isFresh = ref(false);
const failure = ref<string>();
const settle = useTimeoutFn(() => (isFresh.value = false), FRESH_MS, { immediate: false });

const shown = computed(() => claude.state.output.slice(-8));
const detail = computed(() => {
  const version = claude.state.installed?.version;
  return claude.pending && version ? `${version}, and ${claude.pending} is out` : version;
});
const label = computed(() => {
  if (isChecking.value) return "Checking";
  return isFresh.value ? "Up to date" : "Check for an update";
});

const check = async (): Promise<void> => {
  isChecking.value = true;
  failure.value = await claude.check();
  isChecking.value = false;
  if (failure.value || claude.pending) return;
  isFresh.value = true;
  settle.start();
};

const update = async (): Promise<void> => {
  failure.value = await claude.update();
};
</script>

<template>
  <SettingsRow :detail="detail" name="Claude Code">
    <Button v-if="claude.pending" :disabled="claude.state.isUpdating" @click="update">
      {{ claude.state.isUpdating ? "Updating" : "Update" }}
    </Button>
    <Button v-else aria-live="polite" :disabled="isChecking || isFresh" @click="check">{{ label }}</Button>
  </SettingsRow>
  <ErrorLine v-if="failure" :text="failure" />
  <pre v-if="shown.length" class="output" aria-live="polite">{{ shown.join("\n") }}</pre>
</template>

<style scoped>
.output {
  @apply m-0 max-h-40 overflow-auto rounded-md bg-surface-raised px-3 py-2 ink-text-meta whitespace-pre-wrap text-ink-secondary;
}
</style>
