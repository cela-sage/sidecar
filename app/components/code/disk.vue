<script lang="ts" setup>
const { path } = defineProps<{ path: string }>();

const { place } = $code();
const turn = useCodeTurn();
</script>

<template>
  <FileEditor :conversation="place.key" is-plain :path="path" :turn="turn" />
</template>
