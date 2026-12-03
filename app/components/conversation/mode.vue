<script lang="ts" setup>
import { Button, Icon, Tooltip } from "@cela/design";
import type { RulesTab } from "~/components/conversation/rules.vue";
import type { SessionMode } from "~/utils/session-modes";

const { current } = defineProps<{ current?: string }>();

const sc = useSidecar();
const prompt = $prompt();
const terminal = $terminal();
const presence = $presence();
const rules = $rules();
const blocked = $blocked();
const forms = $commandForms();
const popover = useTemplateRef<{ close: () => void }>("popover");
const panel = useTemplateRef<{ open: () => void }>("panel");
const asking = ref<string>();
const opensOn = ref<RulesTab>();

const name = computed(() => (current ? SessionModes.nameOf(current) : "Mode"));
const ruleCount = computed(() => rules.of(sc.sessionKey.value ?? "").length);

const opened = (): void => {
  asking.value = undefined;
  if (sc.sessionKey.value) void rules.load(sc.sessionKey.value);
  void blocked.load();
};

const openOn = (tab: RulesTab): void => {
  opensOn.value = tab;
  popover.value?.close();
  panel.value?.open();
};

watchEffect(() => {
  if (!panel.value || forms.rulesAsked !== sc.sessionKey.value) return;
  forms.rulesAsked = undefined;
  opensOn.value = blocked.rows.length ? "blocked" : "allow";
  panel.value.open();
});

const close = (): void => {
  popover.value?.close();
  asking.value = undefined;
};

const pick = ({ id, command }: SessionMode): void => {
  if (id === current) return close();
  if (!command) {
    asking.value = id;
    return;
  }
  close();
  void prompt.switchMode({ id, command });
};

const attach = (): void => {
  const key = sc.sessionKey.value;
  close();
  if (key) void terminal.attach(key);
};

defineExpose({
  open: (): void => {
    opened();
    popover.value?.open();
  },
});
</script>

<template>
  <div class="anchored">
    <Popover ref="popover" :estimated-height="320" placement="top" width="w-74">
      <template #trigger><span class="anchor" aria-hidden="true" /></template>
      <ConversationOffline v-if="presence.isOffline" reason="Offline, so it can't change mode" />
      <div
        v-else-if="asking"
        class="confirm"
        role="alertdialog"
        :aria-label="`Change to ${SessionModes.nameOf(asking)} in your terminal`"
      >
        <span class="title">Change to {{ SessionModes.nameOf(asking) }} in your terminal</span>
        <span class="about">
          Claude Code gives the sidecar no way to change the mode of a running conversation, so attach it and press ⇧⇥
          until it shows {{ SessionModes.nameOf(asking).toLowerCase() }}.
        </span>
        <span v-if="asking === 'bypassPermissions'" class="about">
          Bypass permissions skips every check, and Claude Code offers it only to a session started with it.
        </span>
        <span class="actions">
          <Button size="sm" variant="ghost" @click="asking = undefined">Back</Button>
          <Tooltip label="Opens this conversation in your terminal">
            <Button size="sm" variant="primary" @click="attach">Attach</Button>
          </Tooltip>
        </span>
      </div>
      <div v-else class="menu" role="menu" aria-label="Permission mode">
        <div class="head">
          <span class="title">Mode</span>
          <span class="mono-meta">this session</span>
        </div>
        <Tooltip
          v-for="one in SessionModes.listed"
          :key="one.id"
          :label="`Runs /${one.command} in the session`"
          :open="one.command ? undefined : false"
        >
          <button
            class="item plain-button focusable"
            :aria-checked="one.id === current"
            role="menuitemradio"
            type="button"
            @click="pick(one)"
          >
            <span class="words">
              <span class="name">{{ one.name }}</span>
              <span class="about">{{ one.about }}</span>
            </span>
            <Icon v-if="one.id === current" class="check" name="check" :size="14" />
          </button>
        </Tooltip>
      </div>
      <div v-if="!asking" class="foot">
        <span class="rule" aria-hidden="true" />
        <Tooltip label="What auto mode refused, in every session">
          <button class="rules-row plain-button focusable" type="button" @click="openOn('blocked')">
            <span class="rules-label">Recently blocked</span>
            <span class="rules-count">{{ blocked.rows.length }}</span>
            <Icon name="chevronRight" :size="14" />
          </button>
        </Tooltip>
        <Tooltip label="/permissions">
          <button class="rules-row plain-button focusable" type="button" @click="openOn('allow')">
            <span class="rules-label">Rules</span>
            <span class="rules-count">{{ ruleCount }}</span>
            <Icon name="chevronRight" :size="14" />
          </button>
        </Tooltip>
      </div>
    </Popover>
    <Popover ref="panel" :estimated-height="480" placement="top" width="w-115">
      <template #trigger><span class="anchor" aria-hidden="true" /></template>
      <ConversationRules :mode="current" :opens-on="opensOn" />
    </Popover>
  </div>
</template>

<style scoped>
.anchored {
  @apply inline-flex;
}

.anchor {
  @apply block size-0;
}

.foot {
  @apply flex flex-col px-1 pb-1;
}

.rule {
  @apply mx-1.5 mb-1 h-px bg-line;
}

.rules-row {
  @apply flex h-8 w-full items-center gap-2.25 rounded-md border-0 bg-transparent px-2 text-left ink-text-caption font-medium text-ink-secondary;
}

.rules-row:hover {
  @apply bg-line text-ink;
}

.rules-label {
  @apply flex-1;
}

.rules-count {
  @apply font-mono ink-text-caption;
}

.menu {
  @apply flex flex-col gap-0.5 p-1;
}

.confirm {
  @apply flex flex-col gap-2 p-3.5;
}

.actions {
  @apply mt-1 flex justify-end gap-1.5;
}

.head {
  @apply flex items-center gap-2 px-2 pt-2 pb-1;
}

.title {
  @apply ink-text-caption font-medium;
}

.item {
  @apply flex w-full items-center gap-2.5 rounded-md border-0 bg-transparent px-2 py-1.75 text-left transition-colors duration-quick ease-out;
}

.item[aria-checked="true"],
.item:hover {
  @apply bg-line;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.name {
  @apply ink-text-caption font-medium text-ink;
}

.about {
  @apply ink-text-caption text-ink-secondary;
}

.check {
  @apply flex-none text-ink;
}
</style>
