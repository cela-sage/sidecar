<script lang="ts" setup>
import type { ChartPlaces, DraftDomain, Seat } from "~/utils/project";

const { chart, cues, domain, isComing, isHung, lane, scale, seat } = defineProps<{
  at: number;
  chart: ChartPlaces;
  cues: Record<string, number>;
  domain: DraftDomain;
  isComing: boolean;
  isHung: boolean;
  lane: number;
  scale: number;
  seat: Seat;
}>();
const emit = defineEmits<{ lift: [event: PointerEvent, id: string]; menu: [event: MouseEvent, id: string] }>();

const { chart: leads, creation, flow, hand, rules, voices } = $project();
const person = useTemplateRef<{ play: (move: string) => void }>("person");

const isRuled = computed(() => rules.open === domain.id);
const isGiving = computed(() => domain.teams.some(({ id }) => id === hand.carried?.id));
const isTaking = computed(() => hand.carried?.into === domain.id && !isGiving.value);
const job = computed(() => rules.jobOf(domain.id)?.kind);
const state = computed(() => {
  const isBusy = isRuled.value ? job.value === "changing" || job.value === "writing" : voices.isWriting(domain.id);
  return isBusy && (isRuled.value || flow.step === "voices") ? "thinking" : "idle";
});
const face = computed(() => leads.leadFace(domain, state.value));
const isAsleep = computed(() => flow.step === "running" && !creation.awake.has(domain.id));

const play = (move: string): void => person.value?.play(move);

const press = (): void => {
  if (flow.step !== "chart") return play("hop");
  if (isRuled.value) rules.close();
  else rules.show(domain.id);
};

const openMenu = (event: MouseEvent): void => {
  if (flow.step === "chart") emit("menu", event, domain.id);
};

watch(job, (now) => now === "proposed" && play("nod"));
watch(isTaking, (now) => now && play("nod"));
watch(isAsleep, (now) => !now && play("hop"), { flush: "post" });
watch(
  () => domain.outfit?.worn.id,
  (worn) => worn && play("hop"),
);
</script>

<template>
  <ProjectPerson
    :id="domain.id"
    ref="person"
    :at="at"
    :data-coming="isComing"
    :data-giving="isGiving"
    :data-ruled="isRuled"
    :face="face"
    :is-asleep="isAsleep"
    :is-expanded="isRuled"
    :is-texting="flow.step === 'voices'"
    :job="domain.name"
    :lane="lane"
    :name="domain.lead"
    :note="domain.note"
    :scale="scale"
    :seat="seat"
    :texts="domain.texts"
    @menu="openMenu"
    @press="press"
  >
    <i class="drop" />
    <ProjectStageTeams
      v-if="flow.step === 'chart'"
      :chart="chart"
      :cues="cues"
      :domain="domain"
      :is-hung="isHung"
      @lift="(event, id) => emit('lift', event, id)"
      @menu="(event, id) => emit('menu', event, id)"
    />
  </ProjectPerson>
</template>

<style scoped>
.drop {
  @apply absolute -top-21.5 left-0 h-8 w-[calc(1px/var(--scale))] origin-top bg-line opacity-0 transition-[opacity,scale] duration-base ease-out;
}

.lead[data-step="chart"][data-ruling="false"] .drop {
  @apply opacity-100;
}

.lead[data-filming="domains"] .drop {
  animation: show-in var(--duration-arrive) var(--ease-out) 900ms backwards;
}

.lead[data-coming="true"] .drop {
  animation: show-in var(--duration-arrive) var(--ease-out) 500ms backwards;
}

@keyframes show-in {
  from {
    opacity: 0;
  }
}
</style>
