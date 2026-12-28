<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import { useNow } from "@vueuse/core";

const { copy, failure, held, isBlocked, isCopying, openSettings } = useChromeCookies();
const now = useNow({ interval: 30_000 });

const detail = computed(() => {
  const at = held.value?.copiedAt;
  return at ? `Copied ${When.age(at, now.value)}` : "A copy on this Mac, so web pages open signed in";
});
const label = computed(() => {
  if (isCopying.value) return "Waiting for macOS…";
  return held.value?.copiedAt ? "Import again" : "Import";
});
</script>

<template>
  <template v-if="held?.isChromeHere">
    <SettingsRow :detail="detail" name="Chrome cookies">
      <div class="answers">
        <Button aria-live="polite" :disabled="isCopying" @click="copy">{{ label }}</Button>
        <Button v-if="isBlocked" variant="primary" @click="openSettings">Open Full Disk Access</Button>
      </div>
    </SettingsRow>
    <ErrorLine v-if="failure" class="failure" :text="failure" />
  </template>
</template>

<style scoped>
.answers {
  @apply flex flex-none items-center gap-1;
}

.failure {
  @apply pb-3;
}
</style>
