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
const card = computed(
  (): AgentCardInfo =>
    Org.cardOf(tree.value, session.key) ?? {
      key: session.key,
      name: agent.value?.name ?? subject.value,
      work: subject.value,
      mark: session.presence === "offline" ? "offline" : "idle",
    },
);
</script>

<template>
  <div class="conversation-title">
    <OrgAgentIcon
      v-if="agent"
      :card="card"
      :icon="agent.icon"
      :is-faded="session.presence === 'offline'"
      :size="20"
    />
    <span class="subject" :data-tip="subject">{{ subject }}</span>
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

.subject {
  @apply min-w-0 truncate typo-heading font-extrabold tracking-tight;
}

.restarts {
  @apply flex flex-none items-center gap-1.5 typo-caption text-muted;
}
</style>
