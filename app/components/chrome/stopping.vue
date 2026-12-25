<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import { Seated } from "~~/shared/utils/seated";

const sidecar = $sidecar();
const keys = ref<string[]>([]);
const stage = useTemplateRef<HTMLDialogElement>("stage");

// Sidecar itself closes here, so Chief of Staff shuts their eyes with everyone else.
const agents = computed(() =>
  keys.value.map((key) => {
    const { agent, presence, seat, ...session } = sidecar.sessionOf(key) ?? {};
    const name = "key" in session ? Seated.nameOf({ ...session, agent, seat }) : key;
    return { key, name, isUp: presence === "online", face: faceOf({ ...agent, name, role: seat?.role }) };
  }),
);
const left = computed(() => agents.value.filter(({ isUp }) => isUp).length);

// The browser's own modal, since what is typed under it could wake an agent again.
watch(stage, (dialog) => dialog?.showModal());

onMounted(() => {
  const forget = sidecarShell().onStopping?.((stopping) => (keys.value = stopping));
  if (forget) onScopeDispose(forget);
});
</script>

<template>
  <Transition name="stopping">
    <dialog v-if="agents.length" ref="stage" class="stage" closedby="none" data-region="stopping">
      <ul class="agents">
        <li v-for="{ key, name, isUp, face } in agents" :key="key" class="agent" :data-up="isUp">
          <AgentAvatar aria-hidden="true" :asleep="!isUp" v-bind="face" :size="56" />
          <span class="name">{{ name }}</span>
        </li>
      </ul>
      <p class="words" aria-live="polite">{{ left ? `Stopping ${plural(left, "agent")}` : "All stopped" }}</p>
    </dialog>
  </Transition>
</template>

<style scoped>
.stage {
  @apply m-0 grid size-full max-h-none max-w-none place-content-center-safe gap-10 border-0 bg-canvas p-(--gutter) text-ink outline-none;
}

.agents {
  @apply m-0 flex max-w-184 list-none flex-wrap justify-center gap-x-6 gap-y-8 p-0;
}

.agent {
  @apply flex w-20 flex-col items-center gap-3;
}

.name {
  @apply max-w-full truncate ink-text-small text-ink-tertiary transition-colors duration-slow ease-out;
}

.agent[data-up="true"] .name {
  @apply text-ink;
}

.words {
  @apply m-0 text-center ink-text-title font-medium;
}

.stopping-enter-active,
.stopping-leave-active {
  @apply transition-opacity duration-slow ease-out motion-reduce:transition-none;
}

.stopping-enter-from,
.stopping-leave-to {
  @apply opacity-0;
}
</style>
