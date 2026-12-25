<script lang="ts" setup>
import { TextField, type AskRow } from "@cela/design";
import { sortBy } from "es-toolkit";
import type { PressAction, PressStamp } from "~~/shared/utils/press/index.ts";
import { Workstreams } from "~~/shared/utils/workstream/name";
import type { PressShown } from "~/composables/press";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

interface ActWords {
  label: string;
  kicker: string;
  title: string;
  /** What the press does, under the title. */
  line?: string;
  go?: string;
  no?: string;
}

const card = computed(() => (press?.card.kind === "ticket-action" ? press.card : undefined));
const { face, kickerOf, lookOf, outcome, pressing, record, send, shownOf, whenOf, world } = usePressCard(() => press);
const desk = $desk();
const channel = $channel();
const note = ref("");
const single = computed(() => (card.value && !card.value.isRows ? card.value.actions[0] : undefined));
const ticket = computed(() =>
  single.value?.ticket ? PressWorlds.ticketOf(world.value, single.value.ticket) : undefined,
);
const asked = computed(() =>
  desk.asks.find(
    (one) => one.slug === ticket.value?.slug && (!single.value?.thread || one.thread === single.value.thread),
  ),
);

const home = computed(() => PressWorlds.homeOf(world.value, single.value?.in));

const whereOf = (action: PressAction): string => {
  const { domain, team } = PressWorlds.homeOf(world.value, action.in);
  const backlog = `Backlog of ${domain?.title ?? action.in ?? ""}`;
  return team ? `${backlog}, for ${team.title}` : backlog;
};

const testedBy = (action: PressAction): string =>
  action.testing?.length
    ? `tested by ${action.testing.map((one) => Workstreams.TESTER_NAME[one]).join(" and ")}`
    : "with no review";

const WORDS: Record<PressAction["act"], (action: PressAction) => ActWords> = {
  create: (one) => ({
    label: "Create",
    kicker: kickerOf("proposes"),
    title: "Create this ticket?",
    line: whereOf(one),
    go: "Create ticket",
  }),
  start: (one) => ({
    label: "Start",
    kicker: kickerOf("proposes"),
    title: "Start this ticket?",
    line: `It moves to todo, ${testedBy(one)}.`,
    go: "Move to todo",
  }),
  decide: () => ({
    label: "Decide",
    kicker: kickerOf("asks"),
    title: asked.value?.question ?? "Decide this escalation?",
  }),
  hire: () => ({
    label: "Hire",
    kicker: kickerOf("asks to hire"),
    title: asked.value?.question ?? "Approve this hire?",
    line: "A specialist on the team's budget.",
    go: "Approve hire",
    no: "Refuse",
  }),
  review: () => ({
    label: "Review",
    kicker: kickerOf("asks for your review"),
    title: "Pass your review?",
    line: "Sent back, it returns to todo with your note.",
    go: "Pass",
    no: "Send back",
  }),
  close: () => ({
    label: "Close",
    kicker: kickerOf("proposes"),
    title: "Close this ticket?",
    line: "It moves to Archived.",
    go: "Close it",
  }),
};

const hasBody = computed(() => {
  if (!single.value || single.value.act === "decide") return false;
  return single.value.act === "create" || single.value.act === "review" || !!ticket.value || !!single.value.sentence;
});
const words = computed(() => (single.value ? WORDS[single.value.act](single.value) : undefined));

const rowOf = (action: PressAction, at: number): AskRow => {
  const id = String(at);
  const meta = action.ticket ? PressWorlds.ticketOf(world.value, action.ticket) : undefined;
  const done = record.value.rows[id];
  const sent = PressWorlds.sentOf(done);
  const label = WORDS[action.act](action).label;
  const detail = action.act === "create" ? whereOf(action) : (meta?.task.id ?? action.ticket);
  return {
    id,
    action: label,
    badge: label,
    title: (action.act === "create" ? action.title : meta?.title) ?? action.ticket ?? "",
    detail: done?.state === "failed" ? done.line : detail,
    ...(pressing.value?.row === at ? { pressing: true } : {}),
    ...(sent ? { sent: `${sent}, ${whenOf(done)}` } : {}),
    ...(done?.state === "returned" ? { returned: `${done.line}, ${whenOf(done)}` } : {}),
  };
};

const rows = computed(() => card.value?.actions.map(rowOf) ?? []);
const returnedRow = computed(() => {
  const returned = Object.values(record.value.rows).filter((one) => one.state === "returned");
  return sortBy(returned, ["at"]).at(-1);
});

// A card of rows waits on its agent once no row is left to press and one of them is the agent's to fix.
const rowsShown = computed((): PressShown => {
  const shown = shownOf(outcome.value);
  const isLeft = rows.value.some((row) => !row.sent && !row.returned);
  return shown === "asked" && returnedRow.value && !isLeft ? "returned" : shown;
});
const rowsOutcome = computed(() => (rowsShown.value === "returned" ? returnedRow.value : outcome.value));
const go = (): void => {
  void send({ act: "go" });
};

const no = (): void => {
  void send({ act: "no", ...(note.value.trim() ? { text: note.value.trim() } : {}) });
};

const openTicket = (): void => {
  if (outcome.value?.ticket) channel.land({ slug: outcome.value.ticket });
};

if (card.value?.actions.some((one) => one.act === "decide" || one.act === "hire")) void desk.load();
</script>

<template>
  <PressCard
    v-if="card?.isRows"
    v-bind="lookOf(rowsOutcome, rowsShown)"
    :face="face"
    :go="rows.some((row) => row.sent) ? 'Do the other' : 'Do all'"
    :label="kickerOf('proposes')"
    line="One by one, or all of them at once."
    :rows="rows"
    :title="`Take these ${rows.length} actions?`"
    @go="send({ act: 'go', isAll: true })"
    @no="send({ act: 'no' })"
    @row="send({ act: 'go', row: Number($event) })"
  />
  <PressCard
    v-else-if="single && words"
    v-bind="lookOf(outcome)"
    :face="face"
    :go="words.go"
    :label="words.kicker"
    :line="words.line"
    :no="words.no"
    :open="outcome?.ticket ? 'Open' : undefined"
    :title="words.title"
    @go="go"
    @no="no"
    @open="openTicket"
  >
    <template v-if="single.act === 'create' && home.domain" #line>
      Backlog of
      <MarkdownChannel :slug="home.domain.slug">{{ home.domain.title }}</MarkdownChannel>
      <template v-if="home.team">
        <span>{{ ", for " }}</span>
        <MarkdownChannel :slug="home.team.slug">{{ home.team.title }}</MarkdownChannel>
      </template>
    </template>
    <template v-else-if="single.act === 'start' && ticket?.task.team" #line>
      Todo of
      <MarkdownChannel :slug="ticket.task.team">{{ PressWorlds.spokenOf(world, ticket.task.team) }}</MarkdownChannel>
      <span>, {{ testedBy(single) }}</span>
    </template>
    <div v-if="hasBody" class="body">
      <p v-if="single.act === 'create'" class="name">{{ single.title }}</p>
      <p v-else-if="ticket" class="name">
        <span v-if="ticket.task.id" class="key">{{ ticket.task.id }}</span>
        {{ ticket.title }}
      </p>
      <p v-if="single.sentence" class="sentence">{{ single.sentence }}</p>
      <TextField v-if="single.act === 'review'" v-model="note" label="Why it goes back, if it does" />
    </div>
    <PressOptions
      v-if="single.act === 'decide' && asked"
      :options="asked.options"
      :picked="pressing?.pick"
      @pick="send({ act: 'go', pick: $event })"
    />
  </PressCard>
  <slot v-else />
</template>

<style scoped>
.body {
  @apply flex flex-col gap-1;
}

.name {
  @apply m-0 ink-text-body-strong text-ink;
}

.key {
  @apply mr-1 ink-text-caption font-mono text-ink-secondary;
}

.sentence {
  @apply m-0 ink-text-small text-pretty text-ink-secondary;
}
</style>
