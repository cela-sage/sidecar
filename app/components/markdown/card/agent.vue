<script lang="ts" setup>
import { AgentCard, Button } from "@cela/design";

const { id } = defineProps<{ id: string }>();

const tree = useOrgTree();
const nav = $nav();
const names = $names();
const isFramed = inject(ProseKeys.framed, false);
const place = useFramePlace();

const card = computed(() => Org.cardNamed(tree.value, id));
const open = (key: string): void => nav.go({ kind: "conversation", key });
const face = computed(() =>
  card.value ? faceOf({ ...card.value.face, name: card.value.name, role: card.value.role }) : undefined,
);
const facts = computed(() =>
  [
    { label: "Project", value: card.value?.project },
    { label: "Domain", value: card.value?.domain },
    { label: "Team", value: card.value?.team },
  ].flatMap(({ label, value }) => (value ? [{ label, value }] : [])),
);
</script>

<template>
  <ConversationAttachedAgent v-if="card && isFramed" v-bind="place" :agent="id" />
  <AgentCard
    v-else-if="card && face"
    class="card"
    :activity="card.step"
    :color="face.color"
    :eyes="face.eyes"
    :facts="facts"
    :name="card.name"
    :rank="face.rank"
    :shape="face.shape"
    :state="Org.faceStateOf(card.mark)"
    :title="card.work"
  >
    <Button v-if="card.key" size="sm" variant="secondary" @click="open(card.key)">Open conversation</Button>
  </AgentCard>
  <p v-else>{{ names.of(id) ?? id }}</p>
</template>

<style scoped>
.card {
  @apply mb-[1lh];
}
</style>
