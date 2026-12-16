<script lang="ts" setup>
import { Icon, IconButton, MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import type { RulesTab } from "~/components/conversation/rules.vue";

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
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");
const attach = useTemplateRef<{ pick: () => void }>("attach");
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
  if (!popover.value || forms.pickAsked !== sc.sessionKey.value) return;
  forms.pickAsked = undefined;
  view.value = presence.isOffline ? "root" : "model";
  popover.value.open();
});

const close = (): void => popover.value?.close();

const pickFile = (): void => {
  close();
  attach.value?.pick();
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
  <span class="plus">
    <ComposerAttach ref="attach" hidden @files="emit('files', $event)" />
    <ConversationPermissions ref="panel" :mode="mode" />
    <Popover ref="popover" v-model:open="isOpen" align="start" placement="top" width="w-74">
      <template #trigger>
        <Tooltip :label="PLUS">
          <IconButton icon="plus" :label="PLUS" />
        </Tooltip>
      </template>
      <MenuList v-if="view === 'root'" :label="PLUS">
        <MenuItem @click="pickFile">Attach a file</MenuItem>
        <Tooltip :label="OFFLINE" :open="presence.isOffline ? undefined : false" side="right">
          <MenuItem :disabled="presence.isOffline" @click="view = 'model'">
            Model
            <template #end>
              <span class="value">{{ modelName }}</span>
              <Icon name="chevronRight" :size="14" />
            </template>
          </MenuItem>
        </Tooltip>
        <Tooltip :label="OFFLINE" :open="presence.isOffline ? undefined : false" side="right">
          <MenuItem :disabled="presence.isOffline" @click="view = 'mode'">
            Mode
            <template #end>
              <span class="value">{{ modeName }}</span>
              <Icon name="chevronRight" :size="14" />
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
          <MenuItem icon="chevronLeft" @click="view = 'root'">Back</MenuItem>
          <MenuSeparator />
        </template>
      </ModelMenu>
      <ConversationMode v-else :current="mode" @done="close" @rules="openRules">
        <template #lead>
          <MenuItem icon="chevronLeft" @click="view = 'root'">Back</MenuItem>
          <MenuSeparator />
        </template>
      </ConversationMode>
    </Popover>
  </span>
</template>

<style scoped>
.plus {
  @apply -ml-2 flex flex-none items-center;
}

.value {
  @apply min-w-0 truncate ink-text-caption text-ink-secondary;
}
</style>
