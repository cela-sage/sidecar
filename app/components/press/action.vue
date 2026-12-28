<script lang="ts" setup>
import { Button } from "@cela/design";
import { PressSays, type PressAction, type PressStamp } from "~~/shared/utils/press/index.ts";
import { Workstreams } from "~~/shared/utils/workstream/name";
import type { PressPick } from "~/utils/press";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const frame = useChatFrame();
const card = computed(() => (press?.card.kind === "ticket-action" ? press.card : undefined));
const { kickerOf, lookOf, outcome, pressing, record, send, world } = usePressCard(() => press);
const desk = $desk();

const actions = computed(() => card.value?.actions ?? []);
const single = computed(() => (card.value && !card.value.isRows ? actions.value[0] : undefined));
const asked = computed(() => {
  const meta = single.value?.ticket ? PressWorlds.ticketOf(world.value, single.value.ticket) : undefined;
  const { thread } = single.value ?? {};
  return desk.asks.find((one) => one.slug === meta?.slug && (!thread || one.thread === thread));
});

const homeOf = (action: PressAction): string => {
  const { domain, team } = PressWorlds.homeOf(world.value, action.in);
  const backlog = `Backlog of ${domain?.title ?? action.in ?? ""}`;
  return team ? `${backlog}, for ${team.title}` : backlog;
};

const startOf = ({ testing = [], ticket = "" }: PressAction): string => {
  const { team } = PressWorlds.ticketOf(world.value, ticket)?.task ?? {};
  const testers = andList(testing.map((one) => Workstreams.TESTER_NAME[one]));
  const goes = team ? `Goes to ${PressWorlds.spokenOf(world.value, team)}` : "Goes to todo";
  return `${goes}, ${testers ? `tested by ${testers}` : "with no review"}`;
};

const DETAIL: Partial<Record<PressAction["act"], (action: PressAction) => string>> = { create: homeOf, start: startOf };

const TITLE: Record<PressAction["act"], string> = {
  close: "Shall I close this ticket?",
  create: "Shall I create this ticket?",
  decide: "Decide this escalation?",
  hire: "Approve this hire?",
  review: "Does this pass your review?",
  start: "Shall I start this ticket?",
};

const KICKER: Partial<Record<PressAction["act"], string>> = {
  decide: "asks",
  hire: "asks to hire",
  review: "asks for your review",
};

const title = computed(() => {
  if (single.value) return asked.value?.question ?? TITLE[single.value.act];
  return `Shall I do ${actions.value.length === 2 ? "both" : `these ${actions.value.length}`}?`;
});

const picksOf = ({ act }: PressAction): PressPick[] => {
  if (act === "decide") return PressChoices.ofOptions((asked.value?.options ?? []).map((label) => ({ label })));
  const { go, no } = PressSays.TICKET[act];
  const asks = act === "review" ? "What should change?" : undefined;
  return [
    { act: "no", label: no, ...filled({ asks }) },
    { act: "go", label: go, tone: "primary" },
  ];
};

const made = computed(() => (PressWorlds.failedOf(outcome.value) ? undefined : outcome.value));

const canPress = ({ act }: PressAction, at: number): boolean =>
  act !== "decide" && !outcome.value && (record.value.rows[at]?.state ?? "failed") === "failed";
const left = computed(() => actions.value.filter(canPress).length);

const picks = computed((): PressPick[] => {
  if (single.value) return picksOf(single.value);
  if (!left.value) return [];
  const all = PressSays.allOf({ acts: actions.value.map(({ act }) => act), left: left.value });
  return [
    { act: "no", label: PressSays.NO },
    { act: "go", isAll: true, label: all, tone: "primary" },
  ];
});

if (actions.value.some(({ act }) => act === "decide" || act === "hire")) void desk.load();
</script>

<template>
  <PressCard
    v-if="card"
    v-bind="lookOf(outcome)"
    :label="kickerOf((single && KICKER[single.act]) ?? 'proposes')"
    :line="single?.sentence"
    :picks="picks"
    :title="title"
    @pick="send"
  >
    <PressTicket
      v-for="(action, at) in actions"
      :key="at"
      above
      :at="frame?.bubble.at"
      :below="at < actions.length - 1"
      :detail="DETAIL[action.act]?.(action) ?? (single ? undefined : action.sentence)"
      :given="action.ticket"
      :outcome="single ? made : record.rows[at]"
      :title="action.title"
    >
      <template v-if="card.isRows && canPress(action, at)" #act>
        <Button
          :aria-busy="pressing?.row === at"
          :disabled="!!pressing && pressing.row !== at"
          size="sm"
          @click="send({ act: 'go', label: PressSays.TICKET[action.act].go, row: at })"
        >
          {{ PressSays.verbOf(action.act) }}
        </Button>
      </template>
    </PressTicket>
  </PressCard>
  <slot v-else />
</template>
