<script lang="ts" setup>
import { Rail, type RailItem } from "@cela/design";

const sc = useSidecar();
const chrome = useChrome();
const ticket = $ticket();
const task = $task();
const nav = $nav();
const stage = $face();

const session = computed(() => sc.sessions.value.find((one) => one.key === sc.sessionKey.value));
const yours = computed(() => ticket.tickets.filter(({ task: one }) => one.state === "review" && one.review !== "qa"));
const isReview = computed(() => ticket.meta?.task.state === "review");

const FACE_ITEMS: Record<Face, Omit<RailItem, "current" | "count">> = {
  artifacts: { icon: "layers", id: "artifacts", label: "Artifacts" },
  review: { icon: "fileDiff", id: "review", label: "Review" },
  files: { icon: "folder", id: "files", label: "Files" },
  history: { icon: "history", id: "history", label: "History" },
};

const GO: Record<string, () => void> = {
  assistant: () => (ticket.beside = undefined),
  conversation: () => stage.reveal(),
  queue: () => {
    const [first] = yours.value;
    if (first) nav.go({ kind: "ticket", slug: first.slug });
  },
};

const desk = computed((): RailItem[] => [
  {
    icon: "message",
    id: "assistant",
    label: "Board assistant",
    pressed: !!ticket.slug && !isReview.value && !ticket.beside,
  },
  { count: yours.value.length, icon: "clipboardCheck", id: "queue", label: "Review", pressed: isReview.value },
]);

const stageItems = computed((): RailItem[] => {
  const held = session.value;
  if (!held || task.slug) return [];
  const artifacts = Artifacts.listedBy({ catalogue: sc.catalogue.value, session: held }).length;
  const faces = chrome.view.faces.value.map((face) => ({
    ...FACE_ITEMS[face],
    count: face === "artifacts" ? artifacts : undefined,
    current: chrome.view.current.value === face,
  }));
  return [{ current: !stage.isFolded, icon: "message", id: "conversation", label: "Conversation" }, ...faces];
});

const items = computed(() => (ticket.project ? desk.value : stageItems.value));

const select = (item: RailItem): void => {
  const face = chrome.view.faces.value.find((one) => one === item.id);
  if (face) return chrome.view.toggle(face);
  if (item.id) GO[item.id]?.();
};
</script>

<template>
  <Rail class="justify-self-center" :items="items" label="Beside" side="right" @select="select" />
</template>
