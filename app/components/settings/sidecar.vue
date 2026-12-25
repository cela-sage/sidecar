<script lang="ts" setup>
import { ErrorLine } from "@cela/design";

const update = $update();
const failure = ref<string>();
const detail = computed(() => {
  if (!update.next) return update.version;
  const { ask, state, version } = update.next;
  return `${update.version}, and ${version} ${state}${ask ? `. ${ask}` : ""}`;
});
</script>

<template>
  <template v-if="update.version">
    <SettingsRow :detail="detail" name="Sidecar">
      <UpdatePress v-if="update.next" />
      <SettingsLook v-else v-model:failure="failure" :look="update.look" />
    </SettingsRow>
    <ErrorLine v-if="failure" :text="failure" />
  </template>
</template>
