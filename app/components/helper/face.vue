<script lang="ts" setup>
import { AgentAvatar, type Agent } from "@cela/design";

const {
  isAsleep = false,
  size,
  state = "idle",
} = defineProps<{ isAsleep?: boolean; size: number; state?: Agent.State }>();

const { lead: projectLead } = $project();
const face = computed(() => faceOf({ color: projectLead.look.color, name: ROLE_NAME.OA, role: "OA", state }));
</script>

<template>
  <AgentAvatar :asleep="isAsleep" :size="size" v-bind="face" />
</template>
