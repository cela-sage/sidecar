<script lang="ts" setup>
import { Check, CircleAlert } from "@lucide/vue";
import type { LeadStart } from "~/stores/new-project";

const np = $newProject();
const usage = $usage();
const sc = useSidecar();

const made = computed(() => np.creation);
const draft = computed(() => np.draft);
const isDraftLeft = computed(() => draft.value.ruleChoice === "left");
const fiveHour = computed(() => usage.limits.find((one) => one.kind === "five_hour")?.percentUsed);
const cost = computed(() => ProjectDrafts.costOf(draft.value));

const channelsOf = computed(() =>
  new Intl.ListFormat("en").format(
    draft.value.domains.map((one) => `#${draft.value.name.toLowerCase()}-${one.name.toLowerCase()}`),
  ),
);

const rows = computed(() => [
  { key: "p", title: draft.value.name, right: plural(draft.value.folders.length, "folder") },
  {
    key: "d",
    title: `${plural(draft.value.domains.length, "domain")}, each with a channel`,
    meta: channelsOf.value,
  },
  {
    key: "r",
    title: isDraftLeft.value
      ? "The project rule, as a draft"
      : `The project rule and ${plural(draft.value.domains.length, "domain rule")}`,
  },
]);

const leadName = (key?: string) => sc.sessions.value.find((one) => one.key === key)?.agent?.name;

interface LeadRow {
  key: string;
  state: "wait" | "run" | "done" | "fail";
  title: string;
  meta?: string;
  right?: string;
  retry?: LeadStart;
}

const leadRow = (one: LeadStart): LeadRow => {
  if (one.state === "started")
    return {
      key: one.slug,
      state: "done",
      title: leadName(one.key) ?? `Domain Lead for ${one.title}`,
      meta: `Domain Lead for ${one.title}, online`,
    };
  if (one.state === "failed")
    return {
      key: one.slug,
      state: "fail",
      title: `The lead for ${one.title} did not start`,
      meta: one.failure,
      retry: one,
    };
  return {
    key: one.slug,
    state: one.state === "starting" ? "run" : "wait",
    title: `Starting the lead for ${one.title}`,
  };
};

const leads = computed((): LeadRow[] => {
  if (!made.value)
    return draft.value.domains.map((one) => ({
      key: one.id,
      state: "wait",
      title: `A Domain Lead for ${one.name}`,
      right: "Opus 5.5 · xhigh",
    }));
  return made.value.leads.map(leadRow);
});

const hasCreation = computed(() => !!made.value);
</script>

<template>
  <div class="review">
    <div class="group">
      <span class="eye mono-meta">{{ hasCreation ? "Making it" : "Create makes" }}</span>
      <div class="list">
        <div v-for="row in rows" :key="row.key" class="row">
          <span class="dot" aria-hidden="true">
            <UiIcon v-if="hasCreation" :icon="Check" size="xs" />
            <span v-else class="circle" />
          </span>
          <span class="what">
            <span class="title">{{ row.title }}</span>
            <span v-if="row.meta" class="meta">{{ row.meta }}</span>
          </span>
          <span v-if="row.right" class="right">{{ row.right }}</span>
        </div>
      </div>
    </div>

    <div class="group">
      <span class="eye mono-meta">{{ hasCreation ? "Starting" : "And starts" }}</span>
      <div class="list">
        <div v-for="lead in leads" :key="lead.key" class="row">
          <span class="dot" aria-hidden="true">
            <UiIcon v-if="lead.state === 'done'" :icon="Check" size="xs" />
            <UiIcon v-else-if="lead.state === 'fail'" class="alert" :icon="CircleAlert" size="xs" />
            <svg v-else-if="lead.state === 'run'" class="spin spinner" viewBox="0 0 12 12">
              <circle
                cx="6"
                cy="6"
                r="4.5"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-dasharray="14 28"
              />
            </svg>
            <span v-else class="circle" />
          </span>
          <span class="tile" aria-hidden="true" />
          <span class="what">
            <span class="title" :data-fail="lead.state === 'fail'">{{ lead.title }}</span>
            <span v-if="lead.meta" class="meta">{{ lead.meta }}</span>
          </span>
          <span v-if="lead.right" class="right">{{ lead.right }}</span>
          <UiButton v-if="lead.retry" size="xs" variant="outline" @click="lead.retry && np.retryLead(lead.retry)"
            >Retry</UiButton
          >
        </div>
      </div>
    </div>

    <div v-if="!hasCreation" class="cost">
      <span class="cost-text"
        >They read their rules and wait, {{ cost }} tokens in all, then only what you ask them.</span
      >
      <span v-if="fiveHour !== undefined" class="plan">
        <span class="plan-head"
          >5h<span class="grow" /><span class="plan-value">{{ Math.round(fiveHour) }}%</span></span
        >
        <span class="plan-track" aria-hidden="true"
          ><span class="plan-fill" :style="{ width: `${Math.min(100, fiveHour)}%` }"
        /></span>
      </span>
    </div>

    <div v-if="isDraftLeft && !hasCreation" class="draft-note">
      <span class="draft-text">The project rule is still a draft, so these Domain Leads start without it.</span>
      <UiButton size="xs" variant="outline" @click="draft.ruleChoice = 'used'">Use the rule</UiButton>
    </div>

    <UiFieldMessage v-if="np.refusal">{{ np.refusal }}</UiFieldMessage>
  </div>
</template>

<style scoped>
.review {
  @apply flex flex-col gap-3.5;
}

.group {
  @apply flex flex-col gap-1.5;
}

.eye {
  @apply text-subtle;
}

.list {
  @apply flex flex-col overflow-hidden rounded-box border border-border;
}

.row {
  @apply flex min-h-11 items-center gap-2.5 border-t border-border px-3.5 py-1.5 first:border-t-0;
}

.dot {
  @apply inline-flex size-3 flex-none items-center justify-center text-subtle;
}

.circle {
  @apply size-1.75 rounded-full border border-border-strong;
}

.spin {
  @apply size-2.75 text-primary;
}

.alert {
  @apply text-error;
}

.tile {
  @apply size-6 flex-none rounded-md border-2 border-dashed border-border-strong;
}

.what {
  @apply flex min-w-0 flex-1 flex-col gap-px;
}

.title {
  @apply truncate typo-body font-semibold text-fg;
}

.title[data-fail="true"] {
  @apply text-error;
}

.meta {
  @apply typo-micro text-pretty text-muted;
}

.right {
  @apply flex-none typo-mono-micro text-muted;
}

.cost {
  @apply flex items-center gap-3 rounded-box bg-sunken px-3.5 py-3;
}

.cost-text {
  @apply min-w-0 flex-1 typo-body text-pretty text-fg;
}

.plan {
  @apply flex w-30 flex-none flex-col gap-1.25;
}

.plan-head {
  @apply flex items-baseline gap-1.5 typo-mono-micro font-semibold text-muted;
}

.plan-value {
  @apply text-fg;
}

.grow {
  @apply flex-1;
}

.plan-track {
  @apply relative block h-1.25 rounded-full bg-raised ring-1 ring-border ring-inset;
}

.plan-fill {
  @apply absolute inset-y-0 left-0 rounded-full bg-fg;
}

.draft-note {
  @apply flex items-center gap-2.5;
}

.draft-text {
  @apply min-w-0 flex-1 typo-caption text-pretty text-muted;
}
</style>
