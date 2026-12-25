<script lang="ts" setup>
import { AgentAvatar, type Agent } from "@cela/design";

const {
  isAsleep = false,
  size,
  state = "idle",
} = defineProps<{ isAsleep?: boolean; size: number; state?: Agent.State }>();
</script>

<template>
  <AgentAvatar :asleep="isAsleep" :size="size" v-bind="faceOf({ name: ROLE_NAME.OA, role: 'OA', state })" />
</template>
