<script lang="ts" setup>
import { Button, Icon, Tooltip } from "@cela/design";
import type { LatestMessage } from "~~/shared/types/conversation/status";
import type { OrgConversation, OrgTask } from "~/utils/org/seat";

const NAMED_ASLEEP = 2;

const {
  depth,
  failure,
  isHot = false,
  isMovable = false,
  one,
} = defineProps<{ depth: number; failure?: string; isHot?: boolean; isMovable?: boolean; one: OrgTask }>();
const emit = defineEmits<{
  open: [row: OrgConversation];
  over: [event: DragEvent];
  drop: [event: DragEvent];
  leave: [];
  menu: [event: MouseEvent];
  lift: [event: DragEvent];
  release: [];
}>();

const sc = useSidecar();
const task = $task();
const channel = $channel();
const nav = $nav();
const desk = $desk();
const raised = $raised();
const folds = useOrgFolds();
const conversationMenu = $conversationMenu();
// A rename or a Restore pressed on this row fails under it, and a drop on it fails from the stream that took the drop.
const own = ref<string>();
const line = computed(() => own.value ?? failure);

const pressed = async (run: () => Promise<string | undefined>): Promise<void> => {
  own.value = undefined;
  own.value = await run();
};

const isArchived = computed(() => Workstreams.isArchived(one.status));
const front = (row: OrgConversation): boolean => !task.slug && row.key === sc.sessionKey.value;
const isAt = (row: OrgConversation): boolean => nav.isAt({ kind: "conversation", key: row.key });

// Unread news never keeps a sleeper out, since nearly every one goes offline on a last turn nobody opens.
const asleepKey = computed(() => `asleep:${one.meta.slug}`);
const isAsleepOpen = computed(() => folds.isOpen(asleepKey.value));
const isTucked = (row: OrgConversation): boolean =>
  row.role === "IC" && Org.presenceOf(row) === "offline" && !Org.isActNow(row.mark) && !front(row);
const sleepers = computed(() => (isArchived.value ? [] : one.leads.filter(isTucked)));
const rows = computed(() => (isArchived.value ? [] : one.leads.filter((row) => isAsleepOpen.value || !isTucked(row))));

const sleepersNamed = computed(() => {
  const names = sleepers.value.map((row) => row.agent?.name ?? row.name);
  const shown = names.length > NAMED_ASLEEP ? [...names.slice(0, 1), `${names.length - 1} more`] : names;
  return new Intl.ListFormat("en").format(shown);
});
const foldTip = computed(() => {
  if (!sleepers.value.length) return undefined;
  return isAsleepOpen.value ? `Hide ${sleepersNamed.value}` : `Show ${sleepersNamed.value}, asleep`;
});

const said = computed((): LatestMessage | undefined => {
  const { said: post } = raised.summaries[one.meta.slug] ?? {};
  const at = post ? Date.parse(post.at) : 0;
  if (sleepers.value.length && sleepers.value.length === one.leads.length)
    return { at, by: "agent", text: `${sleepersNamed.value} ${sleepers.value.length > 1 ? "are" : "is"} asleep` };
  const { description } = one.meta;
  if (!post) return description ? { at, by: "agent", text: description } : undefined;
  if (post.by === "YOU") return { at, by: "you", text: post.text };
  const writer = sc.sessions.value.find(({ key }) => key === post.by);
  const name = writer?.seat?.role === "EA" ? ROLE_NAME.EA : writer?.agent?.name;
  return { at, by: "agent", text: name ? `${name}: ${post.text}` : post.text };
});
</script>

<template>
  <OrgDraft
    v-if="desk.renaming === one.meta.slug"
    action="Rename"
    :depth="depth"
    :initial="one.meta.title || deslug(one.meta.slug)"
    label="Rename the workstream"
    placeholder="The workstream's new title"
    tip="Rename, keeping its slug · {enter}"
    @cancel="desk.renaming = undefined"
    @name="pressed(() => desk.renameTask(one.meta, $event))"
  />
  <OrgDescribe v-else-if="task.describing === one.meta.slug" :depth="depth" :meta="one.meta" />
  <OrgRow
    v-else
    class="landing"
    :data-hot="isHot"
    :data-movable="isMovable"
    :depth="depth"
    :draggable="isMovable"
    :fold-tip="foldTip"
    is-channel
    :is-front="nav.isAt({ kind: 'channel', slug: one.meta.slug })"
    :is-open="isAsleepOpen"
    :latest="said"
    :mark="one.own ?? 'idle'"
    :name="one.meta.title || deslug(one.meta.slug)"
    @contextmenu.prevent="emit('menu', $event)"
    @dragend="emit('release')"
    @dragleave="emit('leave')"
    @dragover="emit('over', $event)"
    @dragstart="emit('lift', $event)"
    @drop="emit('drop', $event)"
    @fold="folds.toggle(asleepKey, isAsleepOpen)"
    @open="nav.go({ kind: 'channel', slug: one.meta.slug })"
    @pointerenter="channel.warm(one.meta.slug)"
  >
    <template #lead><Icon name="hash" /></template>
    <span v-if="isHot" class="drop">joins here</span>
    <Tooltip v-if="isArchived" label="Brings it back with its channel. Its agents stay asleep">
      <Button class="restore" size="sm" @click.stop="pressed(() => desk.restore(one.meta))">Restore</Button>
    </Tooltip>
  </OrgRow>
  <OrgFailure v-if="line" :depth="depth" :text="line" />
  <OrgRow
    v-for="row in rows"
    :key="row.key"
    :agent="row.agent"
    :conversation="row.key"
    :depth="depth + 1"
    :is-front="isAt(row)"
    :latest="row.latest"
    :mark="row.mark"
    :name="row.name"
    :presence="row.presence"
    :role="row.role"
    :tip="row.title"
    @contextmenu.prevent="
      conversationMenu.openFor($event, {
        key: row.key,
        title: row.title,
        open: () => emit('open', row),
        isInTree: true,
      })
    "
    @open="emit('open', row)"
  />
</template>

<style scoped>
.landing[data-movable="true"] {
  @apply cursor-grab;
}

.landing[data-hot="true"] {
  @apply bg-surface-raised outline-2 outline-offset-1 outline-focus-ring outline-dashed;
}

.drop {
  @apply flex-none ink-text-small text-ink;
}

.restore {
  @apply mr-0.5 flex-none;
}
</style>
