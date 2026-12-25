<script lang="ts" setup>
import { watchDebounced, whenever } from "@vueuse/core";
import type { Component } from "vue";

// One page across conversations, so switching one keeps the tree's folds and every face already opened.
// Chief of Staff has no address until its first message, so their chat is the same page with no key and stays as it gets one.
definePageMeta({ key: "conversation", path: "/c/:key?" });

const route = useRoute();
const sc = useSidecar();
const chrome = useChrome();
const follow = $follow();
const sidebar = $face();
const task = $task();
const ticket = $ticket();
const layout = $layout();
const nav = $nav();
const chief = $chief();
const flow = $projectFlow();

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
const isChief = computed(() => !key.value || chief.isIts(key.value));

whenever(
  () => !key.value && sc.ready.value && !sc.failure.value && flow.isRead,
  () => nav.land(chief.key),
  { immediate: true, once: true },
);
watch(
  () => nav.hasLanded && nav.isAtHome && chief.key,
  (known) => {
    if (known) void navigateTo(`/c/${known}`, { replace: true });
  },
  { immediate: true },
);
// A window that opens goes where the last one was, so this shows only once Chief of Staff is who it opens on.
const isHome = ref(false);
whenever(
  () => nav.hasLanded && !chief.key,
  () => (isHome.value = true),
  { immediate: true, once: true },
);
const label = computed(() => {
  if (isChief.value) return ROLE_NAME.EA;
  return session.value ? nameOf(session.value) : key.value;
});
// A conversation that is renamed or still registering leaves the list for a moment, so only one that stays away sends you home.
const GONE_MS = 2000;
watchDebounced(
  () => sc.ready.value && !sc.failure.value && !session.value && !isChief.value,
  (isGone) => {
    if (isGone) void navigateTo("/", { replace: true });
  },
  { debounce: GONE_MS },
);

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
    if (!ticket.slug) sc.sessionKey.value = key.value || undefined;
  },
  { immediate: true },
);

const drawer = useTemplateRef<HTMLElement>("drawer");
watch(
  () => layout.room,
  (room) => (sidebar.room = room),
  { flush: "sync", immediate: true },
);
onScopeDispose(() => (sidebar.room = 0));
useSidebarMotion(drawer);
// The pane keeps its width while the drawer closes over it, so what is in it leaves whole.
const paneWidth = computed<number>((before) => sidebar.width || (before ?? 0));

loadSidecar();
</script>

<template>
  <NuxtLayout>
    <main v-if="key || isHome" class="main" :aria-label="label" data-region="conversation-main">
      <div
        class="stage"
        data-region="conversation-stage"
        :data-face="chrome.view.current.value"
        :data-handle="!sidebar.isCramped"
        :data-split="sidebar.isOpen"
      >
        <div v-show="!sidebar.isFolded" class="chat">
          <template v-if="!sidebar.isFolded">
            <ConversationHead v-if="session" :session="session" />
            <ChiefHead v-else-if="isChief" />
          </template>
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
          label="Resize their work"
          :max="sidebar.limit"
          :min="Pane.sidebar.min"
        />
        <aside
          ref="drawer"
          class="sidebar"
          aria-label="Their work"
          :data-open="sidebar.isOpen"
          :inert="!sidebar.isOpen"
        >
          <div class="panes" :style="{ width: `${paneWidth}px` }">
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

.stage[data-split="true"] .chat {
  @apply overflow-hidden border-r border-r-line;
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

.sidebar[data-open="false"] {
  @apply invisible transition-[visibility] duration-base;
}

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
</style>
