<script lang="ts" setup>
import { Icon, ListRow, Tooltip } from "@cela/design";
import type { AgentTalk } from "~/composables/conversation/talk";

const { name, talk } = defineProps<{ name: string; talk: AgentTalk }>();
const emit = defineEmits<{ close: []; model: [] }>();

const sidecar = $sidecar();
const account = $account();
const models = $models();
const copyText = useCopy();
const { effort, model } = useModelPick(() => talk);
const { data: facts } = useApi(() => api.conversation.facts(talk.key.value));

const isAsleep = computed(() => isOffline(sidecar.sessions, talk.key.value));
const signedIn = computed(() => {
  if (!account.held) return account.error ? "Claude Code didn't say" : "Reading";
  return account.held.isSignedIn ? (account.held.email ?? "Signed in") : "Signed out";
});
const plan = computed(() => (account.held?.plan ? `Claude ${account.held.plan}` : ""));
const level = computed(() => (effort.value ? SessionModels.levelOn(effort.value, model.value)?.name : undefined));

onMounted(() => void account.load());
</script>

<template>
  <ComposerPanel data-region="conversation-status" title="Status" @close="emit('close')">
    <div class="facts">
      <p class="fact">
        <span class="label">Account</span>
        <span class="value">{{ signedIn }}</span>
        <span v-if="plan" class="about">{{ plan }}</span>
      </p>
      <Tooltip v-if="model" :label="isAsleep ? `${name} is asleep, so this can't change` : 'Switch model'">
        <ListRow class="fact" :disabled="isAsleep" @click="emit('model')">
          <span class="label">Model</span>
          <span class="value">{{ models.nameOf(model) }}</span>
          <span v-if="level" class="about">{{ level }}</span>
          <Icon v-if="!isAsleep" class="mark" name="chevronRight" :size="14" />
        </ListRow>
      </Tooltip>
      <ListRow v-if="facts?.folder" class="fact" @click="copyText(facts.folder, 'Copied the folder')">
        <span class="label">Folder</span>
        <span class="value">{{ homePath(facts.folder) }}</span>
        <Icon class="mark" name="copy" :size="14" />
      </ListRow>
      <ListRow v-if="facts?.session" class="fact" @click="copyText(facts.session, 'Copied the session id')">
        <span class="label">Session</span>
        <span class="value">{{ facts.session }}</span>
        <Icon class="mark" name="copy" :size="14" />
      </ListRow>
      <p v-if="facts?.version" class="fact">
        <span class="label">Claude Code</span>
        <span class="value">{{ facts.version }}</span>
      </p>
    </div>
  </ComposerPanel>
</template>

<style scoped>
.facts {
  @apply flex min-h-0 scrollbar-thin flex-col overflow-y-auto pb-1 [--surface-raised:var(--surface)];
}

.fact {
  @apply m-0 flex h-8 min-w-0 flex-none items-center gap-2.5 px-2 text-left ink-text-small;
}

.label {
  @apply w-24 flex-none text-ink-tertiary;
}

.value {
  @apply min-w-0 truncate text-ink;
}

.about {
  @apply flex-none text-ink-secondary;
}

.mark {
  @apply ml-auto flex-none text-ink-tertiary;
}
</style>
