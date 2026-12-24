<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { TicketPick } from "~/components/ticket/more.vue";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import { TicketFace } from "~/utils/ticket/owner";
import { TicketThread } from "~/utils/ticket/thread";
import type { Speaker } from "~/utils/channel/cast";
import type { TaskMeta } from "~/utils/workstream/look";
import type { TicketComment } from "~~/shared/types/ticket";

const { meta } = defineProps<{ meta: TaskMeta }>();

const sc = useSidecar();
const chief = $chief();
const ticket = $ticket();
const talk = $ticketTalk();
const isMenuOpen = ref(false);
const picking = ref<TicketPick>();

const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sc.sessions.value));
const owner = computed(() => TicketFace.of(meta.task, sc.sessions.value));

type SaidBy = Pick<TicketComment, "from" | "key" | "who">;

// What moved a ticket keeps a name or only a role, and a role is whoever holds that seat over it.
const knownAs = ({ from, key, who }: SaidBy): Speaker | undefined => {
  if (key) return cast.value.get(key);
  if (from) return [...cast.value.values()].find((one) => one.name === from || one.work === from);
  if (who === "YOU" || who === "UNSEATED") return undefined;
  return cast.value.get(TicketOwner.seated({ home: meta.task, role: who, sessions: sc.sessions.value })?.key ?? "");
};

const speakerOf = (by: SaidBy): Speaker => {
  const { from, key, who } = by;
  if (who === "YOU") return ChannelCast.you;
  const known = knownAs(by);
  if (known) return known;
  const name = from ?? (who === "UNSEATED" ? "An agent" : ROLE_NAME[who]);
  return { isMember: false, key: key ?? "", kind: "agent", name, presence: "removed", work: "" };
};

const items = computed(() => {
  if (!talk.isRead) return [];
  return TicketThread.of({
    chat: talk.chat.turns,
    comments: talk.said,
    entries: talk.entries,
    meta,
    owner: owner.value,
    placeOf: (slug) => Tasks.nameOf(sc.catalogue.value, slug).name,
    speakerOf,
  });
});

const rail = computed(() => {
  const own = Tasks.railOf(sc.sessions.value, meta);
  return own.length || !meta.task.team ? own : Tasks.railOf(sc.sessions.value, meta.task.team);
});
const conversation = useHolder(
  () => rail.value,
  () => meta.task.lead,
);

const pickTeam = (): void => {
  picking.value = "team";
  isMenuOpen.value = true;
};

watch(isMenuOpen, (isOpen) => {
  if (!isOpen) picking.value = undefined;
});

const back = (): void => {
  if (ticket.beside) ticket.beside = undefined;
  else ticket.toBoard();
};

useShortcuts({}, { dismiss: back, layer: Layer.Base, when: () => !chief.isCalled });
</script>

<template>
  <section class="ticket" :aria-label="meta.title" data-region="ticket" :data-open="!!ticket.beside">
    <div class="thread">
      <PaneHead
        back="Back to the board"
        icon="minimize"
        :detail="owner.name"
        :title="meta.title"
        @back="ticket.toBoard()"
      >
        <template #lead><ChannelFace is-openable look="faded" :size="36" :speaker="owner" /></template>
        <template #end>
          <Popover v-model:open="isMenuOpen" align="end" placement="bottom" width="w-72">
            <template #trigger>
              <Tooltip label="More"><IconButton icon="more" label="More" /></Tooltip>
            </template>
            <template #default="{ close }">
              <TicketMore v-model:picking="picking" :meta="meta" @close="close" />
            </template>
          </Popover>
        </template>
      </PaneHead>
      <div class="scroll">
        <div class="log" aria-label="What was said on this ticket" role="log">
          <template v-for="item in items" :key="item.id">
            <TicketPost v-if="item.kind === 'said'" :cast="cast" :item="item" :slug="meta.slug" />
            <ChannelNote v-else :item="item" />
          </template>
          <TicketNow v-if="talk.isRead" :meta="meta" :owner="owner" />
        </div>
      </div>
      <ConversationPrompt v-if="chief.isCalled" />
      <TicketComposer v-else :meta="meta" :owner="owner" @pick-team="pickTeam" />
    </div>
    <Transition name="beside">
      <PanePage
        v-if="ticket.beside"
        class="beside"
        :conversation="conversation"
        :slug="ticket.beside"
        @close="ticket.beside = undefined"
      />
    </Transition>
  </section>
</template>

<style scoped>
.ticket {
  @apply absolute inset-0 z-2 overflow-hidden bg-surface;
}

.thread {
  @apply absolute inset-y-0 left-0 flex w-full min-w-0 flex-col transition-[width] duration-slow ease-out;
}

.ticket[data-open="true"] .thread {
  @apply w-1/2;
}

.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-y-auto;
}

.log {
  @apply mx-auto box-border flex w-full max-w-220 flex-col gap-4 px-5 pt-6 pb-5;
}

.beside {
  @apply absolute inset-y-0 left-1/2 w-1/2 border-l border-l-line bg-surface;
}

.beside-enter-active,
.beside-leave-active {
  @apply transition-transform duration-slow ease-out;
}

.beside-enter-from,
.beside-leave-to {
  @apply translate-x-full;
}

@media (prefers-reduced-motion: reduce) {
  .thread,
  .beside-enter-active,
  .beside-leave-active {
    @apply transition-none;
  }
}
</style>
