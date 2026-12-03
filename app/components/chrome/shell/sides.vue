<script lang="ts" setup>
import { Rail, type RailItem } from "@cela/design";

const sc = useSidecar();
const chrome = useChrome();
const ticket = $ticket();
const task = $task();
const nav = $nav();

const session = computed(() => sc.sessions.value.find((one) => one.key === sc.sessionKey.value));
const yours = computed(() => ticket.tickets.filter(({ task: one }) => one.state === "review" && one.review !== "qa"));
const isReview = computed(() => ticket.meta?.task.state === "review");

const GO: Record<string, () => void> = {
  artifacts: () => chrome.view.toggle("artifacts"),
  assistant: () => (ticket.beside = undefined),
  review: () => {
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
  { count: yours.value.length, icon: "clipboardCheck", id: "review", label: "Review", pressed: isReview.value },
]);

const artifacts = computed((): RailItem[] => {
  const held = session.value;
  if (!held || task.slug) return [];
  const count = Artifacts.listedBy({ catalogue: sc.catalogue.value, session: held }).length;
  return [
    {
      count,
      icon: "layers",
      id: "artifacts",
      label: "Artifacts",
      pressed: chrome.view.current.value === "artifacts",
    },
  ];
});

const items = computed(() => (ticket.project ? desk.value : artifacts.value));
</script>

<template>
  <Rail class="justify-self-center" :items="items" label="Beside" @select="(item) => item.id && GO[item.id]?.()" />
</template>
