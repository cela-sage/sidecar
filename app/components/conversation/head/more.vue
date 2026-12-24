<script lang="ts" setup>
import { IconButton, MenuBack, MenuItem, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import { useConversationActions, type ConversationAction } from "~/composables/conversation/actions";
import type { LiveSession } from "~~/shared/types/conversation/status";

const { session } = defineProps<{ session: LiveSession }>();

type View = "details" | "rename" | "root";

const LABEL = "More";

const turn = $turn();
const forms = $commandForms();
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");
const isOpen = ref(false);
const view = ref<View>("root");

const target = computed(() => ({ key: session.key, title: session.name ?? "" }));
const actions = useConversationActions(
  () => target.value,
  () => (view.value = "rename"),
);
// The head holds Wake up beside this menu.
const groups = computed(() => actions.groups.value.map((group) => group.filter((one) => one.id !== "resume")));

watch(isOpen, (open) => {
  if (!open) view.value = "root";
});

const close = (): void => popover.value?.close();

const act = (action: ConversationAction): void => {
  if (action.id !== "rename") close();
  void action.run();
};

const rename = (title: string): void => {
  close();
  actions.rename(title);
};

watchEffect(() => {
  if (!popover.value || forms.contextAsked !== session.key) return;
  forms.contextAsked = undefined;
  view.value = "details";
  popover.value.open();
});
</script>

<template>
  <Popover ref="popover" v-model:open="isOpen" align="end" placement="bottom" width="w-80">
    <template #trigger>
      <Tooltip :label="LABEL">
        <IconButton icon="more" :label="LABEL" />
      </Tooltip>
    </template>
    <MenuList v-if="view === 'rename'" label="Rename">
      <OrgDraft
        action="Rename"
        :initial="actions.called.value"
        label="Rename"
        placeholder="New name"
        tip="{enter}"
        @cancel="view = 'root'"
        @name="rename"
      />
    </MenuList>
    <MenuList v-else-if="view === 'details'" class="menu" label="Details">
      <MenuBack @back="view = 'root'" />
      <ConversationHeadDetails :session="session" @close="close" />
    </MenuList>
    <MenuList v-else class="menu" :label="LABEL">
      <ConversationHeadWho :conversation="session.key" />
      <MenuSeparator />
      <MenuItem opens @click="view = 'details'">
        Details
        <template v-if="turn.running.length" #end>
          <span class="running">{{ turn.running.length }} running</span>
        </template>
      </MenuItem>
      <ConversationHeadActions :groups="groups" @act="act" />
    </MenuList>
  </Popover>
</template>

<style scoped>
.menu {
  @apply max-h-[min(640px,80vh)] overflow-y-auto;
}

.running {
  @apply ink-text-small text-ink-tertiary;
}
</style>
