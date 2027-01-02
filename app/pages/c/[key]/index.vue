<script lang="ts" setup>
import { watchDebounced, whenever } from "@vueuse/core";
import type { Component } from "vue";

// One page across conversations, so switching one keeps the tree's folds and every face already opened.
definePageMeta({ key: "conversation", path: "/c/:key?" });

const route = useRoute();
const sidecar = $sidecar();
const follow = $follow();
const sidebar = $face();
const task = $task();
const ticket = $ticket();
const layout = $layout();
const nav = $nav();
const { flow, lead: projectLead } = $project();

// Read off disk at build: an unbuilt face is unreachable, with no list kept by hand.
const parts = import.meta.glob<Component>(
  "../../../components/{artifact/catalogue,file/view,person/view,version/view,review/view}.vue",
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
  memory: part("person/view"),
  review: part("review/view"),
};

sidebar.faces = FACES.filter((face) => built[face]);

const asked = FACES.find((face) => face === route.query.face);
const linked = typeof route.query.artifact === "string" ? route.query.artifact : undefined;
if (asked || linked) follow.show({ face: asked, slug: linked });
const linkedTask = typeof route.query.task === "string" ? route.query.task : undefined;
whenever(
  () => sidecar.ready && linkedTask,
  (slug) => (ticket.isTicket(slug) ? ticket.open(slug) : task.show({ slug })),
  { immediate: true, once: true },
);

const key = computed(() => String(route.params.key ?? ""));
const session = computed(() => sidecar.sessionOf(key.value));
const isLeads = computed(() => !key.value || projectLead.isIts(key.value));

whenever(
  () => !key.value && sidecar.ready && !sidecar.failure && flow.isRead,
  () => nav.land(projectLead.key),
  { immediate: true, once: true },
);
watch(
  () => nav.hasLanded && nav.isAtHome && projectLead.key,
  (known) => {
    if (known) void navigateTo(`/c/${known}`, { replace: true });
  },
  { immediate: true },
);
const isHome = ref(false);
whenever(
  () => nav.hasLanded && !projectLead.key,
  () => (isHome.value = true),
  { immediate: true, once: true },
);
const label = computed(() => {
  if (isLeads.value) return projectLead.look.name;
  return session.value ? nameOf(session.value) : key.value;
});
// A conversation that is renamed or still registering leaves the list for a moment, so only one that stays away sends you home.
const GONE_MS = 2000;
watchDebounced(
  () => sidecar.ready && !sidecar.failure && !session.value && !isLeads.value,
  (isGone) => {
    if (isGone) void navigateTo("/", { replace: true });
  },
  { debounce: GONE_MS },
);

const opened = ref<Face[]>([]);
watch(
  () => sidebar.current,
  (now) => {
    if (now && built[now] && !opened.value.includes(now)) opened.value = [...opened.value, now];
  },
  { immediate: true },
);

// The list re-picks a session whenever the held key is unknown, so it is asserted again after every pull.
watch(
  [key, () => sidecar.sessions],
  () => {
    if (!ticket.slug) sidecar.sessionKey = key.value || undefined;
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
const paneWidth = computed<number>((before) => sidebar.width || (before ?? 0));

loadSidecar();
</script>

<template>
  <NuxtLayout>
    <main v-if="key || isHome" class="main" :aria-label="label" data-region="conversation-main">
      <div
        class="stage"
        data-region="conversation-stage"
        :data-face="sidebar.current"
        :data-handle="!sidebar.isCramped"
        :data-split="sidebar.isOpen"
      >
        <div v-show="!sidebar.isFolded" class="chat">
          <template v-if="!sidebar.isFolded">
            <ConversationHead v-if="session" :session="session" />
            <ProjectLeadHead v-else-if="isLeads" />
          </template>
          <div class="talk">
            <FaceHost class="turns">
              <ConversationView />
            </FaceHost>
          </div>
        </div>
        <PaneResizer
          v-if="sidebar.current && !sidebar.isCramped"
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

.stage :deep(.face > .split > .content > [data-surface="raised"]),
.stage :deep(.face > .artifacts > .slot > [data-surface="raised"]:not([data-expanded="true"])),
.stage :deep(.face > .split > .content > .slot > [data-surface="raised"]:not([data-expanded="true"])) {
  @apply rounded-none border-0 bg-transparent shadow-none;
}
</style>
