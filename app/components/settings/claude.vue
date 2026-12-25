<script lang="ts" setup>
import { Button } from "@cela/design";
import { useIntervalFn } from "@vueuse/core";

const READ_MS = 500;

const claude = $claude();
const refused = ref<string>();
const { clear, data: download, refresh: read } = useApi(api.claude.download, { immediate: false });
const reading = useIntervalFn(read, READ_MS, { immediate: false, immediateCallback: true });

const isUpdating = computed(() => claude.state.isUpdating);
const detail = computed(() => ClaudeWords.detailOf(claude.state, { download: download.value, offer: claude.offer }));
const failure = computed(() => {
  if (refused.value) return refused.value;
  const why = !isUpdating.value && claude.asked && claude.state.failure;
  return why ? withNextStep(why, "Press Update to try again.") : undefined;
});

const update = async (): Promise<void> => {
  refused.value = await claude.update();
};

// No event tells how far a download is, so it is read again until the update is over.
watch(
  isUpdating,
  (isNow) => {
    clear();
    if (isNow) reading.resume();
    else reading.pause();
  },
  { immediate: true },
);
</script>

<template>
  <SettingsVersion
    :detail="detail"
    :download="download"
    :failure="failure"
    :is-arriving="isUpdating"
    name="Claude Code"
  >
    <template v-if="!isUpdating" #default>
      <Button v-if="claude.asked" @click="update">Update</Button>
      <UpdateRestart v-else-if="claude.offer" />
      <SettingsLook v-else v-model:failure="refused" :look="claude.check" />
    </template>
  </SettingsVersion>
</template>
