<script lang="ts" setup>
import { Button } from "@cela/design";

const { size = "md" } = defineProps<{ size?: "md" | "sm" }>();
const claude = $claude();
</script>

<template>
  <Button v-if="claude.offer?.label" :size="size" @click="claude.restartAll">{{ claude.offer.label }}</Button>
</template>
