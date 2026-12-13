<script lang="ts" setup>
import { type Agent, StatePill } from "@cela/design";

const { agent, state } = defineProps<{ agent?: string; state: Agent.State }>();

const tree = useOrgTree();

const color = computed(() => {
  const key = agent ? Org.keyOf(tree.value, agent) : undefined;
  const row = key ? Org.placeOf(tree.value, key)?.row : undefined;
  return row ? faceColorOf({ name: row.agent?.name ?? row.name, role: row.role }) : undefined;
});
</script>

<template>
  <StatePill class="state" :color="color" :state="state" />
</template>

<style scoped>
.state {
  @apply align-middle;
}
</style>
