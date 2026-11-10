<script lang="ts" setup>
import type { LiveSession } from "~~/shared/types/session";

const { session } = defineProps<{ session: LiveSession }>();

const tree = useOrgTree();
const claude = $claude();
const restartsOn = computed(() => claude.restartsOn(session.key));

const row = computed(() => Org.placeOf(tree.value, session.key)?.row);
const agent = computed(() => row.value?.agent ?? session.agent);
const subject = computed(() => row.value?.name ?? nameOf(session));
</script>

<template>
  <div class="conversation-title">
    <OrgAgentIcon v-if="agent" :icon="agent.icon" :presence="Org.presenceOf(row?.mark ?? 'idle')" :size="20" />
    <span class="name">{{ agent?.name ?? subject }}</span>
    <span v-if="row?.role" class="role">{{ row.role }}</span>
    <span v-if="agent" class="subject" :data-tip="subject">{{ subject }}</span>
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

.name {
  @apply min-w-0 flex-none truncate typo-heading font-extrabold tracking-tight;
}

.role {
  @apply flex-none rounded-full bg-sunken px-1.75 py-0.5 typo-mono-pico font-semibold tracking-widest text-muted uppercase;
}

.subject {
  @apply min-w-0 flex-1 truncate typo-caption text-muted;
}

.restarts {
  @apply flex flex-none items-center gap-1.5 typo-caption text-muted;
}
</style>
