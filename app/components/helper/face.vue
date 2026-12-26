<script lang="ts" setup>
import { AgentAvatar, type Agent } from "@cela/design";

const {
  isAsleep = false,
  isOfChief = false,
  size,
  state = "idle",
} = defineProps<{
  isAsleep?: boolean;
  /** Chief of Staff split it off, so it is pale like them. */
  isOfChief?: boolean;
  size: number;
  state?: Agent.State;
}>();

const { lead: projectLead } = $project();
const color = computed(() => (isOfChief ? undefined : projectLead.look.color));
const face = computed(() => faceOf({ name: ROLE_NAME.OA, role: "OA", state, ...filled({ color: color.value }) }));
</script>

<template>
  <AgentAvatar :asleep="isAsleep" :size="size" v-bind="face" />
</template>
