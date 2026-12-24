<script lang="ts" setup>
import { Button } from "@cela/design";
import { useResizeObserver, whenever } from "@vueuse/core";
import type { Component } from "vue";

// One page across conversations, so switching one keeps the tree's folds and every face already opened.
definePageMeta({ key: "conversation" });

const route = useRoute();
const sc = useSidecar();
const chrome = useChrome();
const follow = $follow();
const sidebar = $face();
const task = $task();
const ticket = $ticket();

// Read off disk at build: an unbuilt face is unreachable, with no list kept by hand.
const parts = import.meta.glob<Component>(
  "../../../components/{artifact/catalogue,file/view,version/view,review/view}.vue",
  { import: "default" },
);

const part = (path: string): Component | undefined => {
  const load = parts[`../../../components/${path}.vue`];
  return load && defineAsyncComponent(load);
};

const built: Record<Face, Component | undefined> = {
  artifacts: part("artifact/catalogue"),
  files: part("file/view"),
  history: part("version/view"),
  review: part("review/view"),
};

chrome.view.faces.value = FACES.filter((face) => built[face]);

// A link such as `?face=review`, `?artifact=<slug>` or `?task=<slug>` picks once, then the switcher owns it.
const asked = FACES.find((face) => face === route.query.face);
const linked = typeof route.query.artifact === "string" ? route.query.artifact : undefined;
if (asked || linked) follow.show({ face: asked, slug: linked });
// A ticket has one view, the board's, so its link opens there once the catalogue says it is one.
const linkedTask = typeof route.query.task === "string" ? route.query.task : undefined;
whenever(
  () => sc.ready.value && linkedTask,
  (slug) => (ticket.isTicket(slug) ? ticket.open(slug) : task.show({ slug })),
  { immediate: true, once: true },
);

const key = computed(() => String(route.params.key ?? ""));
const session = computed(() => sc.sessions.value.find((s) => s.key === key.value));
const gone = computed(() => sc.ready.value && !session.value);

// A face stays mounted behind the others once opened, so coming back neither reloads a live page nor reads its data again.
const opened = ref<Face[]>([]);
watch(
  () => chrome.view.current.value,
  (now) => {
    if (now && built[now] && !opened.value.includes(now)) opened.value = [...opened.value, now];
  },
  { immediate: true },
);

// Re-asserted after every pull: the poll re-picks a session whenever the held key is unknown. An open ticket holds the front for whoever runs it.
watch(
  [key, () => sc.sessions.value],
  () => {
    if (!ticket.slug) sc.sessionKey.value = key.value;
  },
  { immediate: true },
);

const stage = useTemplateRef<HTMLElement>("stage");
const drawer = useTemplateRef<HTMLElement>("drawer");
// The gap between the two cards is room neither of them gets.
const CARD_GAP = 8;
useResizeObserver(stage, ([entry]) => {
  if (entry) sidebar.room = Math.round(entry.contentRect.width) - (sidebar.isOpen ? CARD_GAP : 0);
});
onScopeDispose(() => (sidebar.room = 0));
useSidebarMotion(drawer);

loadSidecar();
follow.listen();
</script>

<template>
  <NuxtLayout>
    <div v-if="gone" class="gone">
      <p class="gone-line">This conversation is no longer running.</p>
      <Button variant="ghost" @click="navigateTo('/')">Listen for the next one</Button>
    </div>

    <main v-else class="main" :aria-label="session ? nameOf(session) : key" data-region="conversation-main">
      <div
        ref="stage"
        class="stage"
        data-region="conversation-stage"
        :data-face="chrome.view.current.value"
        :data-handle="!sidebar.isCramped"
        :data-split="sidebar.isOpen"
      >
        <div v-show="!sidebar.isFolded" class="chat" :class="{ 'ink-pane': sidebar.isOpen }">
          <ConversationHead v-if="session && !sidebar.isFolded" :session="session" />
          <div class="talk">
            <FaceHost class="turns">
              <ConversationView />
            </FaceHost>
          </div>
        </div>
        <PaneResizer
          v-if="chrome.view.current.value && !sidebar.isCramped"
          v-model="sidebar.size"
          v-model:past="sidebar.isPulled"
          class="handle"
          edge="end"
          folds
          :initial="Pane.sidebar.initial"
          label="Resize the sidebar"
          :max="sidebar.limit"
          :min="Pane.sidebar.min"
        />
        <aside ref="drawer" class="sidebar" aria-label="Sidebar" :data-open="sidebar.isOpen" :inert="!sidebar.isOpen">
          <div class="panes ink-pane" :style="{ width: `${sidebar.width}px` }">
            <FaceHead />
            <div class="shown">
              <template v-for="one in opened" :key="one">
                <FaceHost v-if="built[one]" :face="one">
                  <component :is="built[one]" />
                </FaceHost>
              </template>
            </div>
          </div>
        </aside>
      </div>
    </main>
  </NuxtLayout>
</template>

<style scoped>
.main {
  @apply absolute inset-0 flex flex-col overflow-hidden;
}

/* Every face owns its own scrolling panes, so the stage clips instead of scrolling them. */
.stage {
  @apply relative flex min-h-0 flex-1 overflow-hidden;
}

.chat {
  @apply flex min-w-0 flex-1 flex-col;
}

.talk {
  @apply flex min-h-0 flex-1;
}

/* With a face open the chat and the face are two cards from the top of the window, as SidecarArtifact draws them. */
.stage[data-split="true"] {
  @apply gap-x-1;
}

.stage[data-split="true"] .chat {
  @apply overflow-hidden;
}

.stage[data-handle="false"] .sidebar[data-open="true"] {
  @apply ml-1;
}

.turns {
  @apply min-w-0 flex-1;
}

.handle {
  @apply flex-none;
}

.sidebar {
  @apply min-h-0 flex-none overflow-hidden;
}

/* The face's own box draws the pane, because the drawer's width is set from outside and a border on it would clip the face. */
.panes {
  @apply flex h-full flex-col overflow-hidden;
}

.shown {
  @apply relative min-h-0 flex-1;
}

/* Inside the main panel a face's panes are its columns, split by the resizer, rather than cards of their own. */
.stage :deep(.face > .split > .content > [data-surface="raised"]),
.stage :deep(.face > .artifacts > .slot > [data-surface="raised"]:not([data-expanded="true"])),
.stage :deep(.face > .split > .content > .slot > [data-surface="raised"]:not([data-expanded="true"])) {
  @apply rounded-none border-0 bg-transparent shadow-none;
}

.gone {
  @apply absolute top-1/2 left-1/2 flex -translate-1/2 items-center gap-3.5;
}

.gone-line {
  @apply m-0 ink-text-body text-ink-secondary;
}
</style>
