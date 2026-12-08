<script lang="ts">
import { Button, Tooltip } from "@cela/design";
import { MARK_LABEL } from "~/components/org/mark.vue";
import type { AgentCardInfo } from "~/utils/agent-icons";
import type { Role } from "~~/shared/types/task";

const ROLE_NAME: Record<Role, string> = {
  EA: "Chief of Staff",
  DL: "Domain Lead",
  SL: "Solution Lead",
  AL: "Accountable Lead",
  IC: "Individual Contributor",
};
</script>

<script lang="ts" setup>
const { card, icon } = defineProps<{ card: AgentCardInfo; icon: number }>();
const emit = defineEmits<{ open: [] }>();

const claude = $claude();

const line = computed(() => card.project ?? (card.role ? ROLE_NAME[card.role] : "Conversation"));
const isLive = computed(() => card.mark === "working" || card.mark === "thinking");
const status = computed(() => (isLive.value && card.step ? card.step : MARK_LABEL[card.mark]));
const restartsOn = computed(() => (card.key ? claude.restartsOn(card.key) : undefined));
const roleTip = computed(() => (card.role ? ROLE_NAME[card.role] : undefined));
</script>

<template>
  <div class="card" role="dialog" :aria-label="card.name">
    <div class="who">
      <OrgAgentIcon :icon="icon" :name="card.name" :presence="Org.presenceOf(card)" :role="card.role" :size="44" />
      <div class="names">
        <span class="top">
          <span class="name">{{ card.name }}</span>
          <Tooltip :label="roleTip ?? ''" :open="roleTip ? undefined : false">
            <OrgRoleTag :role="card.role" />
          </Tooltip>
        </span>
        <span class="line">{{ line }}</span>
      </div>
    </div>
    <dl class="facts">
      <div v-if="card.domain" class="fact">
        <dt class="mono-meta">Domain</dt>
        <dd class="work">{{ card.domain }}</dd>
      </div>
      <div v-if="card.team" class="fact">
        <dt class="mono-meta">Team</dt>
        <dd class="work">{{ card.team }}</dd>
      </div>
      <div class="fact">
        <dt class="mono-meta">Works on</dt>
        <dd class="work">{{ card.work }}</dd>
      </div>
      <div class="fact">
        <dt class="mono-meta">Status</dt>
        <dd class="status">
          <OrgMark :mark="card.mark" />
          <span class="state" :data-live="isLive">{{ status }}</span>
        </dd>
      </div>
      <Tooltip v-if="restartsOn" label="Runs the old Claude Code until it restarts, which it does when idle">
        <div class="fact">
          <dt class="mono-meta">Restarts</dt>
          <dd class="joined">on {{ restartsOn }}</dd>
        </div>
      </Tooltip>
      <div v-if="card.joined" class="fact">
        <dt class="mono-meta">Joined</dt>
        <dd class="joined">{{ card.joined }}</dd>
      </div>
    </dl>
    <Tooltip label="Its conversation, with Artifacts, Review, Files and History">
      <Button class="open" size="sm" @click="emit('open')">Open conversation</Button>
    </Tooltip>
  </div>
</template>

<style scoped>
.card {
  @apply flex w-72 flex-col gap-3 rounded-xl border border-line bg-surface p-3.5 text-left shadow-float;
}

.who {
  @apply flex items-center gap-3;
}

.names {
  @apply flex min-w-0 flex-1 flex-col gap-0.75;
}

.top {
  @apply flex min-w-0 items-center gap-1.5;
}

.name {
  @apply truncate ink-text-body-strong font-medium text-ink;
}

.line {
  @apply truncate ink-text-caption text-ink-secondary;
}

.facts {
  @apply m-0 flex flex-col gap-1.75;
}

.fact {
  @apply flex items-baseline gap-2.5;
}

.fact dt {
  @apply w-15.5 flex-none text-ink-tertiary;
}

.fact dd {
  @apply m-0 min-w-0 flex-1;
}

.work {
  @apply ink-text-caption font-medium text-ink;
}

.status {
  @apply flex items-center gap-1.75;
}

.state {
  @apply min-w-0 truncate ink-text-caption font-medium text-ink;
}

.state[data-live="true"] {
  @apply breathe text-ink-secondary;
}

.joined {
  @apply ink-text-caption text-ink-secondary;
}

.open {
  @apply self-start;
}
</style>
