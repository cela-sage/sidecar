<script lang="ts" setup>
import { Agent, IconButton, Tooltip } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { TicketPick } from "~/components/ticket/more.vue";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import { TicketFace } from "~/utils/ticket/owner";
import { TicketStanding } from "~/utils/ticket/standing";
import type { TaskMeta } from "~/utils/workstream/look";

const { meta } = defineProps<{ meta: TaskMeta }>();

const sidecar = $sidecar();
const chief = $chief();
const { lead: projectLead } = $project();
const artifact = $artifact();
const ticket = $ticket();
const { acts, talk } = $board();
const isMenuOpen = ref(false);
const picking = ref<TicketPick>();
/** The page is laid out, so the talk under it stays where it first shows. */
const isDrawn = ref(false);

const owner = computed(() => TicketFace.of({ lead: projectLead.look, sessions: sidecar.sessions, task: meta.task }));
const color = computed(() => Agent.hue(Agent.colorOf(agentOf(owner.value))));
const isReading = computed(() => ticket.beside === meta.slug);
const standing = computed(() =>
  TicketStanding.of({ isWriting: talk.isWriting, name: owner.value.name, task: meta.task }),
);
// The page beside the talk has the title, so the head names who the talk is with.
const head = computed(() =>
  isReading.value
    ? { detail: standing.value.own, title: owner.value.name }
    : { detail: standing.value.whole, title: meta.title },
);

const own = computed(() => Tasks.railOf(sidecar.sessions, meta));
const rail = computed(() =>
  own.value.length || !meta.task.team ? own.value : Tasks.railOf(sidecar.sessions, meta.task.team),
);
const scroller = useTemplateRef<HTMLElement>("scroller");
const column = useTemplateRef<HTMLElement>("column");
const { isAtEnd } = useChatColumn({ column, keyOf: () => talk.key, scroller });

const conversation = useHolder(
  () => rail.value,
  () => meta.task.lead,
);
const pages = computed(() => [
  meta,
  ...new Set(
    own.value
      .flatMap((session) => Artifacts.listedBy({ catalogue: sidecar.catalogue, session }))
      .filter(({ slug }) => slug !== meta.slug),
  ),
]);

const { isCramped, limit, width } = usePageWidth();
// The sidebar opens as the page leaves, and the page keeps the width it had.
const { kept, left } = useLingering(() => ticket.beside && { slug: ticket.beside, width: width.value });

watch(
  () => acts.isPickingTeam,
  (isPicking) => {
    if (!isPicking) return;
    picking.value = "team";
    isMenuOpen.value = true;
  },
);
watch(isMenuOpen, (isOpen) => {
  if (isOpen) return;
  picking.value = undefined;
  acts.isPickingTeam = false;
});

const back = (): void => {
  if (ticket.beside) ticket.beside = undefined;
  else ticket.toBoard();
};

useShortcuts({}, { dismiss: back, layer: Layer.Base, when: () => !chief.isCalled && !artifact.isFull });
</script>

<template>
  <section class="ticket" :aria-label="meta.title" data-region="ticket">
    <div v-show="!ticket.beside || !isCramped" class="thread" :style="{ '--ink-who': color }">
      <PaneHead
        back="Back to the board"
        icon="minimize"
        :detail="head.detail"
        :title="head.title"
        @back="ticket.toBoard()"
      >
        <template #lead><ChannelFace is-openable :size="36" :speaker="owner" /></template>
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
      <div ref="scroller" class="scroll">
        <div v-if="talk.isRead" ref="column" class="log" :data-drawn="isDrawn || !talk.page" :data-reading="isReading">
          <div v-if="talk.page" class="paper" :inert="isReading">
            <div class="fold">
              <TicketPage :page="talk.page" @drawn="isDrawn = true" @open="ticket.beside = meta.slug" />
            </div>
          </div>
          <TicketTalk :is-at-end="isAtEnd" :meta="meta" :owner="owner" />
        </div>
      </div>
      <ConversationPrompt v-if="chief.isCalled" />
      <TicketComposer v-else :meta="meta" :owner="owner" />
    </div>
    <PaneResizer
      v-if="ticket.beside && !isCramped"
      v-model="width"
      class="handle"
      edge="end"
      :initial="Pane.sidebar.initial"
      label="Resize the page"
      :max="limit"
      :min="Pane.sidebar.min"
    />
    <Transition name="drawer" @after-leave="left">
      <div
        v-if="kept"
        v-show="ticket.beside"
        class="drawer"
        :data-whole="isCramped"
        :style="{ '--beside-w': `${kept.width}px` }"
      >
        <PanePage
          class="beside"
          :conversation="conversation"
          :pages="pages"
          :slug="kept.slug"
          @close="ticket.beside = undefined"
          @pick="ticket.beside = $event"
        />
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.ticket {
  @apply absolute inset-0 z-2 flex overflow-hidden bg-surface;
}

.thread {
  @apply @container/conversation flex min-w-0 flex-1 flex-col overflow-hidden;
}

.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-x-clip overflow-y-auto;
}

.log {
  @apply mx-auto box-border flex min-h-full w-full max-w-220 min-w-0 flex-none flex-col px-5 pt-6 pb-4;
}

.log[data-drawn="false"] {
  @apply invisible;
}

/* The talk hangs under its page, and once the page stands beside it, it comes down to the prompt as any chat does. */
.log::before,
.log::after {
  @apply grow transition-[flex-grow] duration-slow ease-out content-[''] motion-reduce:transition-none;
}

.log:not([data-reading="true"])::before,
.log[data-reading="true"]::after {
  @apply grow-0;
}

.paper {
  @apply grid grid-rows-[1fr] pb-6 transition-[grid-template-rows,padding,opacity] duration-slow ease-out motion-reduce:transition-none;
}

.log[data-reading="true"] .paper {
  @apply grid-rows-[0fr] pb-0 opacity-0;
}

.fold {
  @apply min-h-0 overflow-hidden;
}

.handle {
  @apply flex-none;
}

.drawer {
  @apply min-h-0 w-(--beside-w) flex-none overflow-hidden transition-[width] duration-slow ease-out motion-reduce:transition-none;
}

.drawer-enter-from,
.drawer-leave-to {
  @apply w-0;
}

/* The page keeps its width while the drawer closes over it, so what is in it leaves whole. */
.beside {
  @apply box-border h-full w-(--beside-w) overflow-hidden border-l border-l-line;
}

.drawer[data-whole="true"],
.drawer[data-whole="true"] .beside {
  @apply w-full;
}

.drawer[data-whole="true"] .beside {
  @apply border-l-0;
}

:root[data-pane-dragging] .drawer {
  @apply transition-none;
}
</style>
