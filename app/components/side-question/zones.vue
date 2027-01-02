<script lang="ts" setup>
import type * as MonacoApi from "monaco-editor";
import type { SideSurface, SideThread } from "~/utils/side-question";
import type { SideLight } from "~/utils/monaco/side-zones";

const { api, editor, place, surface } = defineProps<{
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
  place: string;
  surface: SideSurface;
}>();

const sidecar = $sidecar();
const sides = $sideQuestion();
const { hosts, sync, zones } = useZoneHosts({ api, editor, surface });

const threads = computed(() =>
  sides.at({ key: sidecar.sessionKey, surface, place }).filter((one) => !!one.anchor.lines),
);
const byId = computed(() => new Map(threads.value.map((one) => [one.id, one])));

const lightsOf = (one: SideThread): SideLight[] => {
  if (one.status !== "open" || !one.anchor.lines) return [];
  const answer = one.turns.findLast((turn) => !!turn.answer)?.answer;
  const pointed = SideQuestion.linesNamed(basename(place), answer).map((lines) => ({ isPointed: true, lines }));
  return [{ isPointed: false, lines: one.anchor.lines }, ...pointed];
};

watch(
  () => threads.value.map((one) => one.id).join(),
  () => sync(threads.value.map(({ anchor, id }) => ({ afterLine: anchor.lines?.[1] ?? 1, id }))),
  { immediate: true },
);
watchEffect(() => zones.light(threads.value.flatMap(lightsOf)));
watch(
  () => place,
  (_, left) => sides.leave({ key: sidecar.sessionKey, surface, place: left }),
);

onBeforeUnmount(() => sides.leave({ key: sidecar.sessionKey, surface, place }));
</script>

<template>
  <template v-for="row in hosts" :key="row.id">
    <Teleport v-if="byId.get(row.id)" :to="row.host">
      <SideQuestionCard :reveal="zones.reveal" source="code" :thread="byId.get(row.id)!" />
    </Teleport>
  </template>
</template>
