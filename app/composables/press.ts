import type { Agent } from "@cela/design";
import type { ComputedRef, MaybeRefOrGetter } from "vue";
import type { PressRequest, PressOutcome, PressRecord, PressState } from "~~/shared/types/press";
import type { Seat } from "~~/shared/types/conversation/status";
import type { PressStamp } from "~~/shared/utils/press/index.ts";
import type { PressWorld } from "~/utils/press";

export type PressSend = Omit<PressRequest, "conversation" | "turn" | "channel" | "card" | "name">;

export type PressShown = "asked" | "failed" | "pressing" | "returned" | "sent" | "replaced";

/** What a card shows of its press, bound whole on `PressCard`. */
export interface PressLook {
  state: PressShown;
  pressed: "action" | "dismiss";
  earlier?: string;
  error?: string;
  sent?: string;
  when?: string;
}

export interface PressCardState {
  record: ComputedRef<PressRecord>;
  /** What came of a press on the card itself, where a row keeps its own. */
  outcome: ComputedRef<PressOutcome | undefined>;
  face: ComputedRef<Agent | undefined>;
  seat: ComputedRef<Seat | undefined>;
  name: ComputedRef<string>;
  /** Who does what over the card, such as "Sol asks, in Product". */
  kickerOf: (does: string) => string;
  world: ComputedRef<PressWorld>;
  pressing: Ref<PressSend | undefined>;
  pickedOf: (options: string[]) => number | undefined;
  send: (more: PressSend) => Promise<void>;
  shownOf: (outcome?: PressOutcome) => PressShown;
  whenOf: (outcome?: PressOutcome) => string | undefined;
  lookOf: (outcome?: PressOutcome, state?: PressShown) => PressLook;
}

const clockOf = (at?: string): string | undefined => (at ? When.clock(at) : undefined);

// A card acts only inside a conversation's own reply, which is the only place Prose provides a reply to inject.
export const usePressCard = (stamped: MaybeRefOrGetter<PressStamp | undefined>): PressCardState => {
  const reply = inject(ProseKeys.reply, undefined);
  const press = $press();
  const sidecar = $sidecar();
  const pressing = ref<PressSend>();
  const refused = ref<PressOutcome>();
  const spot = computed(() => {
    const at = reply?.value;
    const stamp = toValue(stamped);
    return at && stamp && !stamp.isInert && typeof stamp.n === "number" ? { ...at, card: stamp.n } : undefined;
  });
  watchEffect(() => {
    if (reply?.value) press.load(reply.value.conversation);
  });
  const author = computed(() => sidecar.sessionOf(reply?.value?.conversation));
  const world = computed<PressWorld>(() => ({ catalogue: sidecar.catalogue, sessions: sidecar.sessions }));
  const version = computed(() => (spot.value ? press.versionOf(spot.value) : {}));
  const isReplaced = computed(() => !!version.value.replaced);
  const refuse = (line?: string): void => {
    refused.value = line ? { state: "failed", at: new Date().toISOString(), line } : undefined;
  };
  // A copy with no reply or post behind it, such as a quoted card, says so on the press instead of doing nothing.
  const send = async (more: PressSend): Promise<void> => {
    const stamp = toValue(stamped);
    if (!stamp || pressing.value) return;
    if (!spot.value) return refuse("this copy of the card cannot act, so press it where its agent wrote it");
    pressing.value = more;
    refuse(await press.press({ ...spot.value, name: stamp.name, ...more }));
    pressing.value = undefined;
  };
  // A row's press leaves the card asked, so only a press on the card itself shows as the card pressing.
  const shownOf = (outcome?: PressOutcome): PressShown => {
    if (pressing.value && typeof pressing.value.row !== "number") return "pressing";
    const shownBy: Record<PressState, PressShown> = {
      done: "sent",
      declined: "sent",
      failed: "failed",
      returned: "returned",
    };
    const shown = outcome ? shownBy[outcome.state] : "asked";
    return shown !== "sent" && isReplaced.value ? "replaced" : shown;
  };
  const record = computed((): PressRecord => {
    const got = spot.value ? press.of(spot.value) : { rows: {} };
    return refused.value ? { ...got, card: refused.value } : got;
  });
  const whenOf = (outcome?: PressOutcome): string | undefined =>
    clockOf(shownOf(outcome) === "replaced" ? version.value.replaced : outcome?.at);
  const lookOf = (outcome?: PressOutcome, state = shownOf(outcome)): PressLook => ({
    state,
    pressed: pressing.value?.act === "no" ? "dismiss" : "action",
    ...filled({
      earlier: clockOf(version.value.earlier),
      error: PressWorlds.failedOf(outcome),
      sent: outcome?.line,
      when: whenOf(outcome),
    }),
  });
  const seat = computed(() => author.value?.seat);
  const name = computed(() => (author.value ? Seated.nameOf(author.value) : "An agent"));
  return {
    record,
    outcome: computed(() => record.value.card),
    face: computed(() => (author.value ? PressWorlds.faceOfSession(author.value) : undefined)),
    seat,
    name,
    kickerOf: (does) => PressWorlds.kickerOf({ world: world.value, seat: seat.value, said: `${name.value} ${does}` }),
    world,
    pressing,
    pickedOf: (options) => {
      const at = pressing.value?.pick ? options.indexOf(pressing.value.pick) : -1;
      return at < 0 ? undefined : at;
    },
    send,
    shownOf,
    whenOf,
    lookOf,
  };
};
