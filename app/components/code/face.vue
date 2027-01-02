<script lang="ts" setup>
import type { Agent } from "@cela/design";
import type { CodeAgent } from "~~/shared/types/code";

const { agent, size = 16, state } = defineProps<{ agent: CodeAgent; size?: number; state?: Agent.State }>();

const sidecar = $sidecar();
</script>

<template>
  <OrgAgentIcon
    :face="agent.face"
    :name="agent.face.name"
    :presence="sidecar.sessionOf(agent.key)?.presence ?? 'removed'"
    :role="agent.role"
    :size="size"
    :state="state"
  />
</template>
