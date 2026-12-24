<script lang="ts" setup>
import { Button } from "@cela/design";

const claude = $claude();
const shown = computed(() => claude.state.output.slice(-8));
const detail = computed(() => {
  const version = claude.state.installed?.version;
  return claude.pending && version ? `${version}, and ${claude.pending} is out` : version;
});
</script>

<template>
  <SettingsRow :detail="detail" name="Claude Code">
    <Button v-if="claude.pending" :disabled="claude.state.isUpdating" @click="claude.update()">
      {{ claude.state.isUpdating ? "Updating" : "Update" }}
    </Button>
    <Button v-else @click="claude.check()">Check for an update</Button>
  </SettingsRow>
  <pre v-if="shown.length" class="output" aria-live="polite">{{ shown.join("\n") }}</pre>
</template>

<style scoped>
.output {
  @apply m-0 max-h-40 overflow-auto rounded-md bg-surface-raised px-3 py-2 ink-text-meta whitespace-pre-wrap text-ink-secondary;
}
</style>
