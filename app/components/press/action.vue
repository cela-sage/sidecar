<script lang="ts" setup>
import { AskCard, QuestionCard, TextField, type AskRow } from "@cela/design";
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
  go: string;
  no?: string;
  runs: string;
}

const card = computed(() => (press?.card.kind === "ticket-action" ? press.card : undefined));
const { earlier, face, name, pickedOf, pressed, pressing, record, seat, send, shownOf, whenOf, world } = usePressCard(
  () => press,
);
const desk = $desk();
const channel = $channel();
const note = ref("");
const outcome = computed(() => record.value.card);
const single = computed(() => (card.value && !card.value.isRows ? card.value.actions[0] : undefined));
const ticket = computed(() =>
  single.value?.ticket ? PressWorlds.ticketOf(world.value, single.value.ticket) : undefined,
);
const asked = computed(() =>
  desk.asks.find(
    (one) => one.slug === ticket.value?.slug && (!single.value?.thread || one.thread === single.value.thread),
  ),
);

const backlogOf = (action: PressAction): string =>
  PressWorlds.backlogOf(PressWorlds.homeOf(world.value, action.in), action.in);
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
    kicker: PressWorlds.kickerOf({ world: world.value, seat: seat.value, said: `${name.value} proposes` }),
    title: `Create this ticket ${backlogOf(one)}?`,
    go: "Create ticket",
    runs: `a new ticket ${backlogOf(one)}`,
  }),
  start: (one) => ({
    label: "Start",
    kicker: PressWorlds.kickerOf({ world: world.value, seat: seat.value, said: `${name.value} proposes` }),
    title: "Start this ticket?",
    go: "Move to todo",
    runs: `todo${ticket.value?.task.team ? ` for ${PressWorlds.spokenOf(world.value, ticket.value.task.team)}` : ""}, ${testedBy(one)}`,
  }),
  decide: () => ({
    label: "Decide",
    kicker: PressWorlds.kickerOf({ world: world.value, seat: seat.value, said: `${name.value} asks` }),
    title: asked.value?.question ?? "Decide this escalation?",
    go: "Decide",
    runs: "your pick settles it",
  }),
  hire: () => ({
    label: "Hire",
    kicker: PressWorlds.kickerOf({ world: world.value, seat: seat.value, said: `${name.value} asks to hire` }),
    title: asked.value?.question ?? "Approve this hire?",
    go: "Approve hire",
    no: "Refuse",
    runs: "a specialist on the team's budget",
  }),
  review: () => ({
    label: "Review",
    kicker: PressWorlds.kickerOf({ world: world.value, seat: seat.value, said: `${name.value} asks for your review` }),
    title: "Pass your review?",
    go: "Pass",
    no: "Send back",
    runs: "the step passes, or goes back to todo with your note",
  }),
  close: () => ({
    label: "Close",
    kicker: PressWorlds.kickerOf({ world: world.value, seat: seat.value, said: `${name.value} proposes` }),
    title: "Close this ticket?",
    go: "Close it",
    runs: "the ticket moves to archived",
  }),
};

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
const questionShown = computed((): "asked" | "pressing" | "replaced" | "returned" => {
  const shown = shownOf(outcome.value);
  return shown === "pressing" || shown === "replaced" || shown === "returned" ? shown : "asked";
});
const options = computed(() => asked.value?.options.map((label) => ({ label })) ?? []);

const go = (): void => {
  void send({ act: "go" });
};

const no = (): void => {
  void send({ act: "no", ...(note.value.trim() ? { text: note.value.trim() } : {}) });
};

const decide = (choice: "other" | number): void => {
  const label = typeof choice === "number" ? asked.value?.options[choice] : undefined;
  if (label) void send({ act: "go", pick: label });
};

const openTicket = (): void => {
  if (outcome.value?.ticket) channel.land({ slug: outcome.value.ticket });
};

if (card.value?.actions.some((one) => one.act === "decide" || one.act === "hire")) void desk.load();
</script>

<template>
  <AskCard
    v-if="card?.isRows"
    action="Do the other"
    :agent="face"
    class="press"
    :earlier="earlier"
    :kicker="PressWorlds.kickerOf({ world, seat, said: `${name} proposes` })"
    :pressed="pressed"
    :rows="rows"
    runs="each action as its row says"
    :error="PressWorlds.failedOf(rowsOutcome)"
    :sent="outcome?.line"
    :state="rowsShown"
    :title="`Take these ${rows.length} actions?`"
    :when="whenOf(rowsOutcome)"
    @action="send({ act: 'go', isAll: true })"
    @dismiss="send({ act: 'no' })"
    @row="send({ act: 'go', row: Number($event) })"
  />
  <div v-else-if="single?.act === 'decide' && shownOf(outcome) !== 'sent'" class="press decide">
    <QuestionCard
      :agent="face"
      :earlier="earlier"
      :kicker="words?.kicker"
      other=""
      :options="options"
      :pressed="pickedOf(asked?.options ?? [])"
      :question="words?.title ?? ''"
      :error="PressWorlds.failedOf(outcome)"
      :state="questionShown"
      :when="questionShown === 'asked' ? undefined : whenOf(outcome)"
      @pick="decide"
    />
  </div>
  <AskCard
    v-else-if="single && words"
    :action="words.go"
    :agent="face"
    class="press"
    :dismiss="words.no ?? 'Not now'"
    :earlier="earlier"
    :error="PressWorlds.failedOf(outcome)"
    :kicker="words.kicker"
    :open="outcome?.ticket ? 'Open' : undefined"
    :pressed="pressed"
    :runs="words.runs"
    :sent="outcome?.line"
    :state="shownOf(outcome)"
    :title="words.title"
    :when="whenOf(outcome)"
    @action="go"
    @dismiss="no"
    @open="openTicket"
  >
    <div class="body">
      <p v-if="single.act === 'create'" class="name">{{ single.title }}</p>
      <p v-else-if="ticket" class="name">
        <span v-if="ticket.task.id" class="key">{{ ticket.task.id }}</span>
        {{ ticket.title }}
      </p>
      <p v-if="single.sentence" class="sentence">{{ single.sentence }}</p>
      <p v-if="single.act === 'create' && home.domain" class="where">
        Backlog of
        <MarkdownChannel :slug="home.domain.slug">{{ home.domain.title }}</MarkdownChannel>
        <template v-if="home.team">
          <span>{{ ", for " }}</span>
          <MarkdownChannel :slug="home.team.slug">{{ home.team.title }}</MarkdownChannel>
        </template>
      </p>
      <p v-else-if="single.act === 'start' && ticket?.task.team" class="where">
        <MarkdownChannel :slug="ticket.task.team">{{ PressWorlds.spokenOf(world, ticket.task.team) }}</MarkdownChannel>
        <span>, {{ testedBy(single) }}</span>
      </p>
      <TextField v-if="single.act === 'review'" v-model="note" label="Why it goes back, if it does" />
    </div>
  </AskCard>
  <slot v-else />
</template>

<style scoped>
.press {
  @apply mx-0 mt-0 mb-[1lh];
}

.decide {
  @apply flex flex-col gap-1.5;
}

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
  @apply m-0 ink-text-caption text-ink-secondary;
}

.where {
  @apply m-0 ink-text-caption text-ink-tertiary;
}
</style>
