<script lang="ts" setup>
import { Button } from "@cela/design";

const { size = "md" } = defineProps<{ size?: "md" | "sm" }>();
const update = $update();
</script>

<template>
  <Button v-if="update.next?.press" :size="size" @click="update.press">{{ update.next.press.label }}</Button>
</template>
