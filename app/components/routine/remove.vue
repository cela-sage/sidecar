<script lang="ts" setup>
import { Button } from "@cela/design";

const emit = defineEmits<{ remove: [] }>();
const isAsking = ref(false);
</script>

<template>
  <span class="remove">
    <template v-if="isAsking">
      <Button size="sm" variant="danger" @click="emit('remove')">Remove it for good</Button>
      <Button size="sm" variant="ghost" @click="isAsking = false">Keep it</Button>
    </template>
    <Button v-else size="sm" @click="isAsking = true">Remove</Button>
  </span>
</template>

<style scoped>
.remove {
  @apply flex gap-1.5;
}
</style>
