<script lang="ts" setup>
import { MenuBack, MenuItem, MenuList, Tooltip } from "@cela/design";
import type { RulesTab } from "~/components/conversation/config/rules.vue";

const {
  effort,
  hasHistory = false,
  isHeld = false,
  isPicked = false,
  isWaiting = false,
  mode,
  model,
} = defineProps<{
  effort?: string;
  hasHistory?: boolean;
  isHeld?: boolean;
  isPicked?: boolean;
  isWaiting?: boolean;
  mode?: string;
  model?: string;
}>();

const emit = defineEmits<{ files: [files: File[]] }>();

type View = "root" | "model" | "mode";

const PLUS = "Attach, model and mode";
const OFFLINE = "Offline, so it can't change model, effort or mode";

const sc = useSidecar();
const prompt = $prompt();
const models = $models();
const presence = $presence();
const forms = $commandForms();
const panel = useTemplateRef<{ open: (tab: RulesTab) => void }>("panel");
const isOpen = ref(false);
const view = ref<View>("root");

const running = computed(() => (effort ? SessionModels.levelOn(effort, model) : undefined));
const modelName = computed(() => {
  const named = model ? models.nameOf(model) : "Model";
  if (isHeld) return `${named} · after this turn`;
  if (isWaiting) return `${named} · waiting`;
  return running.value ? `${named} · ${running.value.name}` : named;
});
const modeName = computed(() => (mode ? SessionModes.nameOf(mode) : "Mode"));

watch(isOpen, (open) => {
  if (!open) view.value = "root";
});

watchEffect(() => {
  if (forms.pickAsked !== sc.sessionKey.value) return;
  forms.pickAsked = undefined;
  view.value = presence.isOffline ? "root" : "model";
  isOpen.value = true;
});

const close = (): void => {
  isOpen.value = false;
};

const pickModel = (id: string): void => {
  close();
  prompt.pick(id);
};

const pickLevel = (level: string): void => {
  close();
  if ((isPicked || level !== running.value?.id) && sc.sessionKey.value)
    void prompt.run({ key: sc.sessionKey.value, command: { name: "effort", args: level } });
};

const openRules = (tab: RulesTab): void => {
  close();
  panel.value?.open(tab);
};
</script>

<template>
  <span class="host">
    <ConversationPermissions ref="panel" :mode="mode" />
    <ComposerPlus v-model:open="isOpen" :label="PLUS" @files="emit('files', $event)">
      <template #default="{ attach }">
        <MenuList v-if="view === 'root'" :label="PLUS">
          <MenuItem @click="attach">Attach a file</MenuItem>
          <Tooltip :label="OFFLINE" :open="presence.isOffline ? undefined : false" side="right">
            <MenuItem :disabled="presence.isOffline" opens @click="view = 'model'">
              Model
              <template #end>
                <span class="value">{{ modelName }}</span>
              </template>
            </MenuItem>
          </Tooltip>
          <Tooltip :label="OFFLINE" :open="presence.isOffline ? undefined : false" side="right">
            <MenuItem :disabled="presence.isOffline" opens @click="view = 'mode'">
              Mode
              <template #end>
                <span class="value">{{ modeName }}</span>
              </template>
            </MenuItem>
          </Tooltip>
        </MenuList>
        <ModelMenu
          v-else-if="view === 'model'"
          :current="model"
          :effort="effort"
          :has-history="hasHistory"
          scope="this session"
          @done="close"
          @level="pickLevel"
          @pick="pickModel"
        >
          <template #lead>
            <MenuBack @back="view = 'root'" />
          </template>
        </ModelMenu>
        <ConversationConfigMode v-else :current="mode" @done="close" @rules="openRules">
          <template #lead>
            <MenuBack @back="view = 'root'" />
          </template>
        </ConversationConfigMode>
      </template>
    </ComposerPlus>
  </span>
</template>

<style scoped>
.host {
  @apply contents;
}

.value {
  @apply min-w-0 truncate ink-text-caption text-ink-secondary;
}
</style>
