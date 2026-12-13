<script lang="ts" setup>
import { Badge } from "@cela/design";

defineProps<{ text: string }>();
</script>

<template>
  <Badge><slot /></Badge>
</template>
