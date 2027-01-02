<script lang="ts" setup>
const place = useAfterBubble()?.place;
leaveBubble();
</script>

<template>
  <Teleport v-if="place" :to="place"><slot /></Teleport>
</template>
