<script lang="ts" setup>
import { AgentAvatar, Button, ErrorLine, Tooltip } from "@cela/design";
import type { LiveSession } from "~~/shared/types/conversation/status";
import type { AgentCardInfo } from "~/utils/org/agent-icons";

const { session } = defineProps<{ session: LiveSession }>();

const tree = useOrgTree();
const claude = $claude();
const restartFailure = ref<string>();

const restart = async (): Promise<void> => {
  restartFailure.value = undefined;
  restartFailure.value = await claude.restart(session.key);
};
const busy = $busy();
const restartsOn = computed(() => claude.restartsOn(session.key));

const row = computed(() => Org.placeOf(tree.value, session.key)?.row);
const agent = computed(() => row.value?.agent ?? session.agent);
const subject = computed(() => row.value?.name ?? nameOf(session));
const role = computed(() => session.seat?.role);
const card = computed((): AgentCardInfo =>
  Org.cardFor(tree.value, {
    key: session.key,
    name: agent.value?.name ?? subject.value,
    work: subject.value,
    presence: session.presence,
    role: role.value,
  }),
);
const isOffline = computed(() => session.presence === "offline");
const state = computed(() => {
  if (isOffline.value) return "idle";
  if (busy.keys[session.key]?.doing) return "working";
  return session.status === "waiting" ? "needs" : "idle";
});
const name = computed(() => (role.value === "EA" ? ROLE_NAME.EA : (agent.value?.name ?? subject.value)));
// The Chief of Staff's name already says the seat, and a chat nobody seated has none.
const seat = computed(() => {
  const { domain, team } = card.value;
  if (role.value === "EA") return "";
  if (role.value === "DL" && domain) return `Leads ${domain}`;
  if (role.value === "AL" && team) return `Leads # ${team}`;
  if (team) return `In # ${team}`;
  return domain ? `In ${domain}` : "";
});
</script>

<template>
  <div class="conversation-title">
    <OrgPeekCard :card="card" :icon="agent?.icon">
      <span class="who">
        <span v-if="agent" class="face" :data-offline="isOffline">
          <AgentAvatar
            :animated="!isOffline"
            :mono="isOffline"
            :size="36"
            v-bind="faceOf({ name: agent.name, role, state })"
          />
        </span>
        <span class="words">
          <span class="subject">{{ name }}</span>
          <span v-if="seat" class="seat">{{ seat }}</span>
        </span>
      </span>
    </OrgPeekCard>
    <span v-if="restartsOn" class="restarts">
      <ErrorLine v-if="restartFailure" :text="restartFailure" />
      <template v-else>Restarts on {{ restartsOn }}</template>
      <Tooltip label="Restarts it now on the new Claude Code, and stops a turn that is running">
        <Button :disabled="claude.isRestarting(session.key)" size="sm" @click="restart">Restart</Button>
      </Tooltip>
    </span>
  </div>
</template>

<style scoped>
.conversation-title {
  @apply flex min-w-0 flex-1 items-center gap-3;
}

.who {
  @apply flex min-w-0 items-center gap-3;
}

.face {
  @apply grid flex-none;
}

.face[data-offline="true"] {
  @apply opacity-50;
}

.words {
  @apply flex min-w-0 flex-col;
}

.subject {
  @apply min-w-0 truncate ink-text-subheading font-medium;
}

.seat {
  @apply min-w-0 truncate ink-text-small text-ink-tertiary;
}

.restarts {
  @apply flex flex-none items-center gap-2 ink-text-caption text-ink-secondary;
}
</style>
