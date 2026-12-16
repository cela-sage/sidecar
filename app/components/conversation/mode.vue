<script lang="ts" setup>
import { Button, MenuItem, MenuLabel, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { RulesTab } from "~/components/conversation/rules.vue";
import type { SessionMode } from "~/utils/session-modes";

const { current } = defineProps<{ current?: string }>();

const emit = defineEmits<{ done: []; rules: [tab: RulesTab] }>();

const sc = useSidecar();
const prompt = $prompt();
const terminal = $terminal();
const rules = $rules();
const blocked = $blocked();
const asking = ref<string>();

const ruleCount = computed(() => rules.of(sc.sessionKey.value ?? "").length);

onMounted(() => {
  if (sc.sessionKey.value) void rules.load(sc.sessionKey.value);
  void blocked.load();
});

const pick = ({ id, command }: SessionMode): void => {
  if (id === current) return emit("done");
  if (!command) {
    asking.value = id;
    return;
  }
  emit("done");
  void prompt.switchMode({ id, command });
};

const attach = (): void => {
  const key = sc.sessionKey.value;
  emit("done");
  if (key) void terminal.attach(key);
};
</script>

<template>
  <div
    v-if="asking"
    class="confirm"
    role="alertdialog"
    :aria-label="`Change to ${SessionModes.nameOf(asking)} in your terminal`"
  >
    <span class="title">Change to {{ SessionModes.nameOf(asking) }} in your terminal</span>
    <span class="about">
      Claude Code gives the sidecar no way to change the mode of a running conversation, so attach it and press ⇧⇥ until
      it shows {{ SessionModes.nameOf(asking).toLowerCase() }}.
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
  <MenuList v-else label="Permission mode">
    <slot name="lead" />
    <MenuLabel>Mode for this session</MenuLabel>
    <Tooltip
      v-for="one in SessionModes.listed"
      :key="one.id"
      :label="`Runs /${one.command} in the session`"
      :open="one.command ? undefined : false"
    >
      <MenuItem :checked="one.id === current" :detail="one.about" radio @click="pick(one)">{{ one.name }}</MenuItem>
    </Tooltip>
    <MenuSeparator />
    <Tooltip label="What auto mode refused, in every session">
      <MenuItem opens @click="emit('rules', 'blocked')">
        Recently blocked
        <template #end
          ><span class="count">{{ blocked.rows.length }}</span></template
        >
      </MenuItem>
    </Tooltip>
    <Tooltip label="/permissions">
      <MenuItem opens @click="emit('rules', 'allow')">
        Rules
        <template #end
          ><span class="count">{{ ruleCount }}</span></template
        >
      </MenuItem>
    </Tooltip>
  </MenuList>
</template>

<style scoped>
.confirm {
  @apply flex flex-col gap-2 p-3.5;
}

.actions {
  @apply mt-1 flex justify-end gap-1.5;
}

.title {
  @apply ink-text-caption font-medium;
}

.about {
  @apply ink-text-caption text-ink-secondary;
}

.count {
  @apply flex-none ink-text-caption font-mono text-ink-secondary;
}
</style>
