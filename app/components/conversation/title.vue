<script lang="ts" setup>
import type { LiveSession } from "~~/shared/types/session";
import type { AgentCardInfo } from "~/utils/agent-icons";

const { session } = defineProps<{ session: LiveSession }>();

const tree = useOrgTree();
const claude = $claude();
const restartsOn = computed(() => claude.restartsOn(session.key));

const row = computed(() => Org.placeOf(tree.value, session.key)?.row);
const agent = computed(() => row.value?.agent ?? session.agent);
const subject = computed(() => row.value?.name ?? nameOf(session));
const card = computed((): AgentCardInfo =>
  Org.cardFor(tree.value, {
    key: session.key,
    name: agent.value?.name ?? subject.value,
    work: subject.value,
    presence: session.presence,
    role: session.name ? Titles.parse(session.name)?.role : undefined,
  }),
);
const seat = computed(() =>
  agent.value ? [agent.value.name, card.value.team ?? card.value.domain].filter(Boolean).join(" · ") : undefined,
);
</script>

<template>
  <div class="conversation-title">
    <OrgCardPeek class="who" :card="card" :icon="agent?.icon">
      <OrgAgentIcon
        v-if="agent"
        :icon="agent.icon"
        :is-faded="session.presence === 'offline'"
        :name="agent.name"
        :size="20"
      />
      <span class="subject" :data-tip="agent ? undefined : subject">{{ subject }}</span>
      <OrgRoleTag :role="card.role" />
    </OrgCardPeek>
    <span v-if="seat" class="seat">{{ seat }}</span>
    <span v-if="restartsOn" class="restarts">
      Restarts on {{ restartsOn }}
      <UiButton
        data-tip="Restarts it now on the new Claude Code, and stops a turn that is running"
        :disabled="claude.isRestarting(session.key)"
        size="xs"
        variant="outline"
        @click="claude.restart(session.key)"
        >Restart</UiButton
      >
    </span>
  </div>
</template>

<style scoped>
.conversation-title {
  @apply flex min-w-0 flex-1 items-center gap-2.5 pr-1 pl-3;
}

.who {
  @apply gap-2.5;
}

.subject {
  @apply min-w-0 truncate ink-text-subheading font-medium tracking-tight;
}

.seat {
  @apply min-w-0 flex-none truncate ink-text-small text-ink-secondary;
}

.restarts {
  @apply flex flex-none items-center gap-1.5 ink-text-caption text-ink-secondary;
}
</style>
