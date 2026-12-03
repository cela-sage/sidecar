<script lang="ts" setup>
import type { ConversationTarget } from "~/stores/conversation-menu";

const sc = useSidecar();
const copy = useCopy();
const desk = $desk();
const prompt = $prompt();
const presence = $presence();
const conversationMenu = $conversationMenu();
const menu = useTemplateRef<{ openAt: (x: number, y: number) => void; close: () => void }>("menu");
const target = ref<ConversationTarget>();
const isRenaming = ref(false);
const isOfflineTarget = computed(() => !!target.value && isOffline(sc.sessions.value, target.value.key));
const isClearing = computed(() => !!target.value && desk.clearing.includes(target.value.key));

const nameOf = (one: ConversationTarget): string => one.title || one.key;
const calledOf = (one: ConversationTarget): string =>
  sc.sessions.value.find((session) => session.key === one.key)?.agent?.name ?? nameOf(one);

const open = (one: ConversationTarget): void => {
  if (one.open) return one.open();
  sc.sessionKey.value = one.key;
  void navigateTo(`/c/${one.key}`, { replace: true });
};

const copyId = ({ key }: ConversationTarget): Promise<void> => copy(key, `Copied ${key}`);

const act = (close: () => void, run: (one: ConversationTarget) => unknown): void => {
  const one = target.value;
  close();
  if (one) void run(one);
};

const rename = (title: string): void => {
  const one = target.value;
  menu.value?.close();
  if (one && title !== one.title) void desk.renameConversation({ key: one.key, title, name: nameOf(one) });
};

watch(
  () => conversationMenu.asked,
  (asked) => {
    if (!asked) return;
    target.value = asked.target;
    isRenaming.value = false;
    menu.value?.openAt(asked.x, asked.y);
  },
);
</script>

<template>
  <ContextMenu ref="menu" data-region="org-conversation-menu" label="Conversation" width="w-68">
    <template #default="{ close }">
      <OrgDraft
        v-if="isRenaming && target"
        action="Rename"
        :initial="target.title"
        label="Rename the conversation"
        placeholder="The conversation's new title"
        tip="Rename, keeping its key · {enter}"
        @cancel="close()"
        @name="rename"
      />
      <template v-else>
        <div v-if="target" class="head">
          <span class="title">{{ nameOf(target) }}</span>
          <span class="key mono-meta">{{ target.key }}</span>
        </div>
        <MenuRow @click="act(close, open)">Open</MenuRow>
        <MenuRow @click="act(close, (one) => prompt.mention({ key: one.key, title: nameOf(one) }))"
          >Mention in the prompt</MenuRow
        >
        <MenuRow @click="act(close, (one) => conversationMenu.reveal(one.key))">Reveal in the tree</MenuRow>
        <MenuRow @click="act(close, copyId)">"copy" id</MenuRow>
        <span class="rule" aria-hidden="true" />
        <MenuRow @click="isRenaming = true">Rename</MenuRow>
        <MenuRow
          v-if="!isOfflineTarget"
          :disabled="isClearing"
          @click="act(close, (one) => desk.clearConversation({ key: one.key, name: calledOf(one) }))"
          >{{ isClearing ? "Clearing context" : "Clear context" }}</MenuRow
        >
        <MenuRow
          v-if="!isOfflineTarget"
          :disabled="isClearing"
          @click="act(close, (one) => desk.respawnConversation({ key: one.key, name: calledOf(one) }))"
          >Respawn</MenuRow
        >
        <MenuRow v-if="isOfflineTarget" @click="act(close, (one) => presence.resume(one.key))">Resume</MenuRow>
        <MenuRow v-else @click="act(close, (one) => presence.takeOffline(one.key))">Take offline</MenuRow>
        <MenuRow danger @click="act(close, (one) => desk.removeConversation({ key: one.key, name: nameOf(one) }))"
          >Remove</MenuRow
        >
      </template>
    </template>
  </ContextMenu>
</template>

<style scoped>
.head {
  @apply flex min-w-0 flex-col gap-1 px-2 pt-2 pb-2;
}

.title {
  @apply truncate ink-text-caption font-medium text-ink;
}

.key {
  @apply text-ink-secondary normal-case;
}

.rule {
  @apply mx-1.5 my-1 h-px bg-line;
}
</style>
