<script lang="ts" setup>
import type { AgentCardInfo } from "~/utils/org/agent-icons";
import type { Speaker } from "~/utils/channel/cast";

const { isBare = false, speaker } = defineProps<{ isBare?: boolean; speaker: Speaker }>();

const nav = $nav();
const task = $task();
const tree = useOrgTree();

const card = computed((): AgentCardInfo | undefined => {
  if (isBare || !speaker.face || speaker.presence === "removed") return undefined;
  const { key, name, work, presence, role } = speaker;
  const project = task.projects.find((one) => one.key === speaker.project)?.name ?? speaker.project;
  return Org.cardFor(tree.value, { key, name, work, presence, role, project });
});
</script>

<template>
  <OrgPeekCard :card="card" :icon="speaker.face?.icon" @open="nav.go({ kind: 'conversation', key: speaker.key })">
    <slot />
  </OrgPeekCard>
</template>
