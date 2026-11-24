<script lang="ts" setup>
import { ClipboardCheck, FileDiff, Folder, History, LayoutPanelLeft, MessageSquare } from "@lucide/vue";
import type { Component } from "vue";
import type { StripeTool } from "~/components/chrome/shell/stripe.vue";

const FACE: Record<Face, { name: string; icon: Component }> = {
  artifacts: { name: "Artifacts", icon: LayoutPanelLeft },
  review: { name: "Review", icon: FileDiff },
  files: { name: "Files", icon: Folder },
  history: { name: "History", icon: History },
};

const sc = useSidecar();
const chrome = useChrome();
const review = useReview();
const ticket = $ticket();
const task = $task();
const nav = $nav();

const session = computed(() => sc.sessions.value.find((one) => one.key === sc.sessionKey.value));
const yours = computed(() => ticket.tickets.filter(({ task: one }) => one.state === "review" && one.review !== "qa"));
const isReview = computed(() => ticket.meta?.task.state === "review");

// Counted only from what is already held, so the stripe never reads a face's data before that face opens.
const counts = computed((): Partial<Record<Face, number>> => {
  const held = session.value;
  if (!held) return {};
  const snapshot = review.snapshot.value;
  return {
    artifacts: Artifacts.listedBy({ catalogue: sc.catalogue.value, session: held }).length,
    review: snapshot?.key === held.key ? snapshot.files.length : 0,
  };
});

const toReview = (): void => {
  const [first] = yours.value;
  if (first) nav.go({ kind: "ticket", slug: first.slug });
};

const desk = computed((): StripeTool[] => [
  {
    key: "assistant",
    name: "Board assistant",
    tip: "The board assistant of this ticket",
    icon: MessageSquare,
    isOn: !!ticket.slug && !isReview.value && !ticket.beside,
    isOff: !ticket.slug || isReview.value,
    go: () => (ticket.beside = undefined),
  },
  {
    key: "review",
    name: "Review",
    tip: "Review, the handoff that waits on you",
    icon: ClipboardCheck,
    isOn: isReview.value,
    isOff: !yours.value.length,
    go: toReview,
    ...(yours.value.length ? { badge: yours.value.length } : {}),
  },
]);

const faces = computed((): StripeTool[] =>
  chrome.view.faces.value.map((face) => {
    const isOn = face === chrome.view.current.value;
    return {
      key: face,
      name: FACE[face].name,
      tip: isOn ? `Close ${FACE[face].name}` : `${FACE[face].name} of this conversation`,
      icon: FACE[face].icon,
      isOn,
      go: () => chrome.view.toggle(face),
      ...(counts.value[face] ? { badge: counts.value[face] } : {}),
    };
  }),
);

const tools = computed((): StripeTool[] => {
  if (ticket.project) return desk.value;
  return task.slug || !session.value ? [] : faces.value;
});
</script>

<template>
  <ChromeShellStripe label="Side tools" :tools="tools" />
</template>
