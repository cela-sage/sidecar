<script lang="ts" setup>
const update = $update();
const failure = ref<string>();
const detail = computed(() => {
  if (!update.next) return update.version;
  const { ask, state, version } = update.next;
  return `${update.version}, and ${version} ${state}${ask ? `. ${ask}` : ""}`;
});
</script>

<template>
  <SettingsVersion
    v-if="update.version"
    :detail="detail"
    :download="update.next?.download"
    :failure="failure"
    :is-arriving="!!update.next?.download"
    name="Sidecar"
  >
    <UpdatePress v-if="update.next?.press" />
    <SettingsLook v-else-if="!update.next" v-model:failure="failure" :look="update.look" />
  </SettingsVersion>
</template>
