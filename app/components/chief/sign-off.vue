<script lang="ts" setup>
import type { TaskMeta } from "~/utils/workstream/look";

const { meta } = defineProps<{ meta: TaskMeta }>();

const sc = useSidecar();
const nav = $nav();

const lead = computed(() => {
  const { team } = meta.task;
  if (!team) return undefined;
  return sc.sessions.value
    .filter(({ seat }) => seat?.role === "AL" && seat.team === team)
    .sort(Tasks.agentOrder)
    .map((one) => one.agent?.name ?? nameOf(one))[0];
});
</script>

<template>
  <ChiefPerson
    :face="faceOf(lead ? { name: lead, role: 'AL' } : { name: ROLE_NAME.EA, role: 'EA' })"
    :text="meta.title"
    verb="wants your sign-off"
    :who="lead ?? ROLE_NAME.EA"
    @open="nav.go({ kind: 'ticket', slug: meta.slug })"
  />
</template>
