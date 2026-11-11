<script lang="ts" setup>
import { Terminal } from "@lucide/vue";
import { peekBelow } from "~/components/conversation/peek.vue";

const { conversation } = defineProps<{ conversation: string }>();

const sc = useSidecar();
const terminal = $terminal();
const conversationMenu = $conversationMenu();
const tree = useOrgTree();

const place = computed(() => Org.placeOf(tree.value, conversation));
const isHeld = computed(() => terminal.holds(conversation));

const open = (): void => {
  if (sc.sessionKey.value === conversation) return;
  sc.sessionKey.value = conversation;
  void navigateTo(`/c/${conversation}`, { replace: true });
};

const { at, close, enter, hold, leave } = useHoverCard({ place: peekBelow, lights: () => conversation });

const menuFor = (event: MouseEvent): void => {
  const row = place.value?.row;
  close();
  if (row) conversationMenu.openFor(event, { key: row.key, title: row.title });
};
</script>

<template>
  <span v-if="place" class="chip" @contextmenu.prevent="menuFor" @mouseenter="enter" @mouseleave="leave">
    <button class="open plain-button focusable" :aria-label="place.row.title" type="button" @click="open">
      <OrgAgentIcon
        v-if="place.row.agent"
        :icon="place.row.agent.icon"
        :name="place.row.agent.name"
        :presence="Org.presenceOf(place.row.mark)"
        :size="14"
      />
      <OrgMark v-else :mark="place.row.mark" />
      <span v-if="place.row.role" class="role">{{ place.row.role }}</span>
      <span class="name">{{ place.row.agent?.name ?? place.row.name }}</span>
      <span v-if="isHeld" class="held" role="img" aria-label="In your terminal" data-tip="Your terminal holds this one">
        <UiIcon :icon="Terminal" size="xs" />
      </span>
    </button>
    <OrgFloat :at="at" @hold="hold" @leave="leave">
      <ConversationPeek :conversation="conversation" />
    </OrgFloat>
  </span>
  <span v-else><slot /></span>
</template>

<style scoped>
.chip {
  @apply tag-pill;
}

.open {
  @apply inline-flex h-3.5 min-w-0 items-center gap-1.5 border-0 bg-transparent p-0 text-left text-fg;
}

.role {
  @apply flex-none rounded-sm bg-sunken px-1.25 py-px typo-mono-pico leading-none font-semibold tracking-wide text-muted;
}

.chip:hover .role {
  @apply bg-raised;
}

.name {
  @apply max-w-40 min-w-0 truncate typo-caption leading-3.5 font-semibold;
}

.held {
  @apply inline-flex size-3.5 flex-none items-center justify-center text-subtle;
}
</style>
