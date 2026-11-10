<script lang="ts" setup>
import { useResizeObserver } from "@vueuse/core";
import type { SpawnWhere } from "~~/shared/types/spawn";
import type { MascotState } from "~/components/claude/mascot.vue";
import type { DoorContext, DoorTarget } from "~/stores/door";

const sc = useSidecar();
const route = useRoute();
const task = $task();
const desk = $desk();
const door = $door();
const prompt = $prompt();
const busy = $busy();
const questions = $questions();
const foot = useTemplateRef<{ focus: () => void }>("foot");
const body = useTemplateRef<HTMLElement>("body");
const restLayer = useTemplateRef<HTMLElement>("rest");
const panelLayer = useTemplateRef<HTMLElement>("panel");
const isPicking = ref(false);
const keepsContext = ref(false);
const hasPanel = ref(door.isOpen);
const isInstant = ref(false);
const box = ref<{ width: number; height: number }>();

const CHIPS: Record<"conversation" | "task", string[]> = {
  conversation: ["What needs me?", "Route the backlog", "Open a workstream from this conversation"],
  task: ["Where does it stand?", "What is it waiting on?", "What did I decide on it?"],
};

const onConversation = computed(() => route.path.startsWith("/c/"));
const front = computed(() =>
  onConversation.value ? sc.sessions.value.find((one) => one.key === sc.sessionKey.value) : undefined,
);
const tasks = computed(() => Tasks.of(sc.catalogue.value));
const openTask = computed(() => tasks.value.find((one) => one.slug === task.slug));

const context = computed<DoorContext | undefined>(() => {
  if (openTask.value) {
    const { slug, title } = openTask.value;
    return { kind: "task", slug, title: title || deslug(slug) };
  }
  if (front.value) return { kind: "conversation", key: front.value.key, title: nameOf(front.value) };
  return undefined;
});
const contextKey = computed(() => (context.value?.kind === "task" ? context.value.slug : context.value?.key));
const sending = computed(() => (keepsContext.value ? context.value : undefined));

const where = computed<SpawnWhere>(() => {
  if (openTask.value) return { slug: openTask.value.slug };
  return front.value ? SpawnPlace.of(tree.value, front.value.key) : {};
});

const inbox = computed(() => tasks.value.filter((one) => one.task.state === "unassigned"));
const tree = computed(() =>
  Org.treeOf({ sessions: sc.sessions.value, catalogue: sc.catalogue.value, projects: task.projects }),
);
const candidates = computed(() => Org.everyone(tree.value));

const isEmpty = computed(() => !door.thread.length);
const showsInbox = computed(() => isEmpty.value && inbox.value.length > 0);
const live = useConversation(() => door.key);
const isBusy = computed(() => !!door.key && !!busy.keys[door.key]?.doing);
const ask = computed(() => questions.openIn(door.key));
const step = computed(() => (isBusy.value ? live.step.value || door.assistant?.detail || "Working" : undefined));
const mascot = computed<MascotState>(() => {
  if (!isBusy.value) return "idle";
  return live.mascot.value === "idle" ? "running" : live.mascot.value;
});

const greeting = computed(() => {
  if (door.mode === "new") return "What should the new assistant work on?";
  if (context.value?.kind === "task") return `Ask about ${context.value.title}, or tell the assistant what to do.`;
  return "What should the assistant do?";
});

const chips = computed(() => CHIPS[context.value?.kind === "task" ? "task" : "conversation"]);

const focus = (): void => void nextTick(() => foot.value?.focus());

// The layers sit absolute inside the one surface, so its box comes from the layer in front plus its own border.
const measure = (): void => {
  const layer = door.isOpen ? panelLayer.value : restLayer.value;
  const surface = layer?.parentElement;
  if (!layer || !surface) return;
  box.value = {
    width: layer.offsetWidth + surface.offsetWidth - surface.clientWidth,
    height: layer.offsetHeight + surface.offsetHeight - surface.clientHeight,
  };
};

const sized = computed(() =>
  box.value ? { height: `${box.value.height}px`, width: `${box.value.width}px` } : undefined,
);

// The motion contract never animates what a keyboard toggles, so ⌥↵ and esc land the end state at once.
const instantly = (): void => {
  isInstant.value = true;
  requestAnimationFrame(() => requestAnimationFrame(() => (isInstant.value = false)));
};

const open = (isKey = false): void => {
  if (isKey) instantly();
  door.isOpen = true;
  void desk.load();
  focus();
};

const close = (isKey = false): void => {
  if (isKey) instantly();
  door.isOpen = false;
  isPicking.value = false;
  if (isKey) hasPanel.value = false;
};

const onFaded = (event: TransitionEvent): void => {
  if (event.propertyName === "opacity" && !door.isOpen) hasPanel.value = false;
};

const pick = (next: DoorTarget): void => {
  door.target = next;
  isPicking.value = false;
  focus();
};

// Every chip is written about what is in front, so taking one takes the context with it.
const fill = (chip = chips.value[0]): void => {
  if (!chip) return focus();
  door.draft = chip;
  if (context.value) keepsContext.value = true;
  focus();
};

const send = (): void => {
  void door.send({ text: door.draft, where: where.value, ...(sending.value ? { context: sending.value } : {}) });
};

const onKey = (event: KeyboardEvent): void => {
  if (event.key !== "Enter" || !event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented) return;
  event.preventDefault();
  if (door.isOpen) focus();
  else open(true);
};

watch(
  () => door.isOpen,
  (isOpen) => {
    if (isOpen) hasPanel.value = true;
    void nextTick(measure);
  },
);
watch(
  () => door.composeAsked,
  () => open(),
);
useResizeObserver(restLayer, measure);
useResizeObserver(panelLayer, measure);

watch(
  () => door.isOpen && door.key,
  (key) => {
    if (key) void prompt.load(key);
  },
  { immediate: true },
);

watch(contextKey, () => (keepsContext.value = false));
watch(
  () => [door.thread.length, door.thread.at(-1)?.step, door.thread.at(-1)?.answer, ask.value, door.isOpen],
  () => void nextTick(() => body.value?.scrollTo({ top: body.value.scrollHeight })),
);

const events = useEvents();
events.on("task.changed", ({ data }) => door.hearChange(data.slug, data.state));
onMounted(() => {
  window.addEventListener("keydown", onKey);
  onScopeDispose(() => window.removeEventListener("keydown", onKey));
});
</script>

<template>
  <div class="door" data-region="ask-door">
    <UiSurface
      :aria-label="door.isOpen ? 'Ask Claude' : undefined"
      class="surface"
      :data-instant="isInstant"
      :data-open="door.isOpen"
      pad="none"
      :role="door.isOpen ? 'dialog' : undefined"
      :shape="door.isOpen ? 'island' : 'pill'"
      :style="sized"
      :variant="door.isOpen ? 'raised' : 'glass-liquid'"
    >
      <div
        v-if="hasPanel"
        ref="panel"
        class="layer panel"
        :data-on="door.isOpen"
        :inert="!door.isOpen || undefined"
        @transitionend.self="onFaded"
      >
        <DoorHead v-model:picking="isPicking" :is-busy="isBusy" :mascot="mascot" @close="close()" />
        <DoorMenu v-if="isPicking" class="menu" @pick="pick" />

        <div ref="body" class="body">
          <DoorFirstStatus v-if="door.firstStatus" :status="door.firstStatus" @fill="fill" />
          <DoorInbox v-else-if="showsInbox" :projects="tree.projects" :rows="inbox" />
          <DoorGreeting v-else-if="isEmpty" :chips="chips" :greeting="greeting" @fill="fill" />
          <DoorThread :step="step" />
        </div>

        <DoorFoot
          ref="foot"
          v-model:keeps-context="keepsContext"
          :candidates="candidates"
          :context="context"
          :sending="sending"
          @escape="close(true)"
          @fill="fill()"
          @send="send"
        />
      </div>

      <div ref="rest" class="layer" :data-on="!door.isOpen" :inert="door.isOpen || undefined">
        <DoorRest :mascot="mascot" :step="step" @open="open()" />
      </div>
    </UiSurface>
  </div>
</template>

<style scoped>
.door {
  @apply pointer-events-auto relative flex flex-none flex-col items-end;
}

/* One surface for the pill and the panel: its box eases to the layer in front while UiSurface eases
   its own fill, radius and shadow. Closing runs at the snappier step, as exits do. */
.door .surface {
  @apply relative overflow-hidden;
  --surface-structure:
    height var(--duration-base) var(--ease-drawer), width var(--duration-base) var(--ease-drawer),
    scale var(--duration-press) var(--ease-out);

  &[data-open="false"] {
    @apply shadow-md;
    --surface-structure:
      height var(--duration-snappy) var(--ease-drawer), width var(--duration-snappy) var(--ease-drawer),
      scale var(--duration-press) var(--ease-out);
  }

  &[data-instant="true"],
  &[data-instant="true"] .layer {
    transition: none;
  }
}

.layer {
  @apply absolute right-0 bottom-0 transition-opacity duration-(--duration-snappy) ease-out;

  &[data-on="false"] {
    @apply pointer-events-none opacity-0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .door .surface,
  .door .surface[data-open="false"] {
    --surface-structure: scale 0ms;
  }
}

.panel {
  @apply flex max-h-[calc(100vh_-_var(--stage-top)_-_var(--gutter))] w-110 flex-col;
}

.menu {
  @apply absolute top-12 left-11 z-4;
}

.body {
  @apply flex min-h-0 flex-1 scrollbar-thin flex-col gap-3 overflow-y-auto px-4 pt-1 pb-4;
}
</style>
