<script lang="ts" setup>
const shown = useFaceShown();
const target = useFaceActions();
</script>

<template>
  <Teleport v-if="shown && target" :to="target"><slot /></Teleport>
</template>
