<script lang="ts" setup>
import type { Speaker } from "~/utils/channel/cast";

/** `by` is a conversation's key, or `YOU`. */
const { by, name } = defineProps<{ by: string; name: string }>();

const sidecar = $sidecar();

const speaker = computed((): Speaker => {
  const session = sidecar.sessionOf(by);
  const isYou = by === "YOU";
  return {
    key: by,
    kind: isYou ? "you" : "agent",
    name,
    work: "",
    ...filled({ face: session?.agent }),
    isMember: false,
    presence: isYou ? "online" : (session?.presence ?? "removed"),
  };
});
</script>

<template>
  <ChannelFace :size="24" :speaker="speaker" />
</template>
