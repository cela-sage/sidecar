<script lang="ts" setup>
import { Tooltip } from "@cela/design";
</script>

<template>
  <Tooltip label="None of your words are here. It matched on what it means">
    <span class="meaning">by meaning</span>
  </Tooltip>
</template>

<style scoped>
.meaning {
  @apply flex-none ink-text-caption text-ink-tertiary;
}
</style>
