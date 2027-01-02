<script lang="ts" setup>
const sidecar = $sidecar();
</script>

<template>
  <PersonMemory v-if="sidecar.sessionKey" :key="sidecar.sessionKey" :conversation="sidecar.sessionKey" />
</template>
