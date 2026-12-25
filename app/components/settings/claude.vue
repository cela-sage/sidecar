<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";

const claude = $claude();
const failure = ref<string>();

const detail = computed(() => ClaudeWords.detailOf(claude.state, claude.offer));
const isUpdating = computed(() => claude.state.isUpdating);
const shown = computed(() => (isUpdating.value || claude.asked ? claude.state.output.slice(-8) : []));

const update = async (): Promise<void> => {
  failure.value = await claude.update();
};
</script>

<template>
  <SettingsRow :detail="detail" name="Claude Code">
    <Button v-if="isUpdating" disabled>Updating</Button>
    <Button v-else-if="claude.asked" @click="update">Update</Button>
    <UpdateRestart v-else-if="claude.offer" />
    <SettingsLook v-else v-model:failure="failure" :look="claude.check" />
  </SettingsRow>
  <ErrorLine v-if="failure" :text="failure" />
  <pre v-if="shown.length" class="output" aria-live="polite">{{ shown.join("\n") }}</pre>
</template>

<style scoped>
.output {
  @apply m-0 max-h-40 overflow-auto rounded-md bg-surface-raised px-3 py-2 ink-text-meta whitespace-pre-wrap text-ink-secondary;
}
</style>
