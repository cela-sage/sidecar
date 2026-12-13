<script lang="ts" setup>
import { AgentCard } from "@cela/design";

const { id } = defineProps<{ id: string }>();

const tree = useOrgTree();
const nav = $nav();

const card = computed(() => {
  const key = Org.keyOf(tree.value, id);
  return key ? Org.cardOf(tree.value, key) : undefined;
});
const face = computed(() => (card.value ? faceOf({ name: card.value.name, role: card.value.role }) : undefined));
const facts = computed(() =>
  [
    { label: "Project", value: card.value?.project },
    { label: "Domain", value: card.value?.domain },
    { label: "Team", value: card.value?.team },
  ].flatMap(({ label, value }) => (value ? [{ label, value }] : [])),
);
</script>

<template>
  <button
    v-if="card && face"
    class="card focusable"
    type="button"
    @click="card.key && nav.go({ kind: 'conversation', key: card.key })"
  >
    <AgentCard
      :activity="card.step"
      :facts="facts"
      :name="card.name"
      :rank="face.rank"
      :state="Org.faceStateOf(card.mark)"
      :title="card.work"
    />
  </button>
  <p v-else>{{ id }}</p>
</template>

<style scoped>
.card {
  @apply mb-[1lh] block max-w-sm cursor-pointer border-0 bg-transparent p-0 text-left;
}
</style>
