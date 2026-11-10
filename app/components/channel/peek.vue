<script lang="ts" setup>
import type { AgentCardInfo } from "~/utils/agent-icons";
import type { Speaker } from "~/utils/channel-cast";

const { isBare = false, speaker } = defineProps<{ isBare?: boolean; speaker: Speaker }>();

const nav = $nav();
const task = $task();
const tree = useOrgTree();

const card = computed((): AgentCardInfo | undefined => {
  if (isBare || !speaker.face || speaker.presence === "removed") return undefined;
  const { key, name, work, presence, role, token } = speaker;
  const project = task.projects.find((one) => one.token === token)?.name ?? token;
  return Org.cardFor(tree.value, { key, name, work, presence, role, project });
});
</script>

<template>
  <OrgCardPeek :card="card" :icon="speaker.face?.icon" @open="nav.go({ kind: 'conversation', key: speaker.key })">
    <slot />
  </OrgCardPeek>
</template>
