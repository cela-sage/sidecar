<script lang="ts" setup>
const update = $update();
const failure = ref<string>();
const { data: running } = useApi(api.build.running);
const version = computed(() => update.version ?? running.value?.version);
const detail = computed(() => {
  if (update.next) {
    const { ask, state, version: next } = update.next;
    return `${version.value}, and ${next} ${state}${ask ? `. ${ask}` : ""}`;
  }
  return !update.version && running.value?.isCheckout ? `${version.value}, runs from your checkout` : version.value;
});
</script>

<template>
  <SettingsVersion
    v-if="version"
    :detail="detail"
    :download="update.next?.download"
    :failure="failure"
    :is-arriving="!!update.next?.download"
    name="Sidecar"
  >
    <UpdatePress v-if="update.next?.press" />
    <SettingsLook v-else-if="update.version && !update.next" v-model:failure="failure" :look="update.look" />
  </SettingsVersion>
</template>
