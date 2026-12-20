<script lang="ts" setup>
import { AgentAvatar, Button, Cue, ErrorLine } from "@cela/design";
import type { LeadStart } from "~/stores/project/new";

const np = $newProject();
const sc = useSidecar();

const STATES: Record<LeadStart["state"], "idle" | "working" | "blocked"> = {
  waiting: "idle",
  starting: "working",
  started: "working",
  failed: "blocked",
};

const leads = computed((): LeadStart[] =>
  np.creation
    ? np.creation.leads
    : np.draft.domains.map((one) => ({ slug: one.id, title: one.name, note: one.note, state: "waiting" })),
);
const chiefState = computed(() => (leads.value.some((one) => one.state === "starting") ? "working" : "idle"));
const nameOf = ({ key, title }: LeadStart): string =>
  sc.sessions.value.find((one) => one.key === key)?.agent?.name ?? title;

const stateOf = (lead: LeadStart): string => {
  if (lead.state === "failed") return lead.failure ?? "Did not start";
  const name = nameOf(lead);
  return name === lead.title ? "Its lead" : `${name} leads`;
};
</script>

<template>
  <div class="create">
    <Cue class="chief" enter="swell" :for="0.6">
      <AgentAvatar :size="80" v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state: chiefState })" />
    </Cue>
    <div class="leads" role="list">
      <Cue v-for="(lead, at) in leads" :key="lead.slug" :at="0.3 + at * 0.08" class="lead" role="listitem">
        <AgentAvatar :size="40" v-bind="faceOf({ name: nameOf(lead), role: 'DL', state: STATES[lead.state] })" />
        <span class="lead-name">{{ lead.title }}</span>
        <span class="lead-state" :data-fail="lead.state === 'failed'">
          {{ stateOf(lead) }}
        </span>
        <Button v-if="lead.state === 'failed'" size="sm" @click="np.retryLead(lead)">Retry</Button>
      </Cue>
    </div>
    <ErrorLine v-if="np.refusal" :text="np.refusal" />
  </div>
</template>

<style scoped>
.create {
  @apply flex flex-col items-center gap-8 pt-4;
}

.chief {
  @apply flex justify-center;
}

.leads {
  @apply flex flex-wrap justify-center gap-6;
}

.lead {
  @apply flex w-36 flex-col items-center gap-1.5 text-center;
}

.lead-name {
  @apply ink-text-body font-medium text-ink;
}

.lead-state {
  @apply ink-text-caption text-pretty text-ink-secondary;
}

.lead-state[data-fail="true"] {
  @apply text-danger;
}
</style>
