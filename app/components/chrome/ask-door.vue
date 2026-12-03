<script lang="ts" setup>
import type { SpawnWhere } from "~~/shared/types/spawn";
import type { DoorContext, DoorTarget } from "~/stores/door";
import type { TaskMeta } from "~/utils/tasks";
import { TicketBoard } from "~/utils/ticket/board";

const sc = useSidecar();
const route = useRoute();
const task = $task();
const desk = $desk();
const door = $door();
const prompt = $prompt();
const busy = $busy();
const questions = $questions();
const stack = $noticeStack();
const changes = $changes();
const foot = useTemplateRef<{ focus: () => void }>("foot");
const body = useTemplateRef<HTMLElement>("body");
const isPicking = ref(false);
const keepsContext = ref(false);

const signOffs = computed((): TaskMeta[] =>
  changes.listed
    .filter(TicketBoard.isTicket)
    .filter(({ task }) => task.state === "finished" || (task.state === "review" && task.review === "you")),
);
const count = computed(() => stack.cards.length + signOffs.value.length);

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

const greeting = computed(() => {
  if (door.mode === "new") return "What should the new assistant work on?";
  if (context.value?.kind === "task") return `Ask about ${context.value.title}, or tell the assistant what to do.`;
  return "What should the assistant do?";
});

const chips = computed(() => CHIPS[context.value?.kind === "task" ? "task" : "conversation"]);

const focus = (): void => void nextTick(() => foot.value?.focus());

const open = (): void => {
  door.isOpen = true;
  void desk.load();
  focus();
};

const close = (): void => {
  door.isOpen = false;
  isPicking.value = false;
};

const openFull = (): void => {
  if (!door.key) return;
  close();
  void navigateTo(`/c/${door.key}`);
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
  else open();
};

watch(
  () => door.composeAsked,
  () => open(),
);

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
  () => {
    if (!door.thread.length && !ask.value) return;
    void nextTick(() => body.value?.scrollTo({ top: body.value.scrollHeight }));
  },
);

const events = useEvents();
events.on("task.changed", ({ data }) => door.hearChange(data.slug, data.state));
onMounted(() => {
  window.addEventListener("keydown", onKey);
  onScopeDispose(() => window.removeEventListener("keydown", onKey));
});
</script>

<template>
  <aside v-if="door.isOpen" class="door" aria-label="Chief of Staff" data-region="ask-door" role="dialog">
    <DoorHead v-model:picking="isPicking" :count="count" :is-busy="isBusy" @close="close()" @full="openFull" />
    <DoorMenu v-if="isPicking" class="menu" @pick="pick" />
    <div ref="body" class="body">
      <NoticeList :sign-offs="signOffs" />
      <DoorFirstStatus v-if="door.firstStatus" :status="door.firstStatus" @fill="fill" />
      <DoorInbox v-else-if="showsInbox" :projects="tree.projects" :rows="inbox" />
      <DoorGreeting v-else-if="isEmpty && !count" :chips="chips" :greeting="greeting" @fill="fill" />
      <DoorThread :step="step" />
    </div>
    <DoorFoot
      ref="foot"
      v-model:keeps-context="keepsContext"
      :candidates="candidates"
      :context="context"
      :sending="sending"
      @escape="close()"
      @fill="fill()"
      @send="send"
    />
  </aside>
</template>

<style scoped>
.door {
  @apply absolute inset-y-0 right-0 z-30 flex w-130 max-w-full flex-col rounded-xl border-l border-l-line-strong bg-surface shadow-float;
}

.menu {
  @apply absolute top-12 left-14 z-4;
}

.body {
  @apply flex min-h-0 flex-1 scrollbar-thin flex-col gap-3 overflow-y-auto px-3.5 pb-3;
}
</style>
