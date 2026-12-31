import { omit } from "es-toolkit";
import type { ComputedRef, MaybeRefOrGetter } from "vue";
import type { BubbleTick } from "~/components/conversation/bubble/index.vue";
import type { PressLink, PressOutcome, PressRecord } from "~~/shared/types/press";
import type { Seat } from "~~/shared/types/conversation/status";
import { PressSays, type PressStamp } from "~~/shared/utils/press/index.ts";
import type { PressPick, PressWorld } from "~/utils/press";

export interface PressLook {
  at?: string;
  earlier?: string;
  error?: string;
  isBusy: boolean;
  said?: string;
  state?: string;
  tick: BubbleTick;
}

/** Sends an answer, which grows into the user's own message from where it was pressed. */
export type PressSend = (pick: PressPick, from: Element) => Promise<void>;

export interface PressSending extends PressPick {
  at: string;
}

export interface PressCardState {
  name: ComputedRef<string>;
  closes: ComputedRef<PressLink[]>;
  record: ComputedRef<PressRecord>;
  outcome: ComputedRef<PressOutcome | undefined>;
  seat: ComputedRef<Seat | undefined>;
  kickerOf: (does: string) => string;
  world: ComputedRef<PressWorld>;
  pressing: Ref<PressSending | undefined>;
  send: (pick: PressPick) => Promise<void>;
  askHelper: () => Promise<void>;
  lookOf: (outcome?: PressOutcome) => PressLook;
}

const isKept = (outcome?: PressOutcome): boolean => !!outcome && outcome.state !== "failed";

export const usePressCard = (stamped: MaybeRefOrGetter<PressStamp | undefined>): PressCardState => {
  const reply = inject(ProseKeys.reply, undefined);
  const frame = useChatFrame();
  const press = $press();
  const sidecar = $sidecar();
  const pressing = ref<PressSending>();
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
  const name = computed(() => (author.value ? Seated.nameOf(author.value) : "An agent"));
  const world = computed<PressWorld>(() => ({ catalogue: sidecar.catalogue, sessions: sidecar.sessions }));
  const version = computed(() => (spot.value ? press.versionOf(spot.value) : {}));
  const refuse = (line?: string): void => {
    refused.value = line ? { state: "failed", at: new Date().toISOString(), line } : undefined;
  };
  const send = async (pick: PressPick): Promise<void> => {
    const stamp = toValue(stamped);
    if (!stamp || pressing.value) return;
    if (!spot.value) return refuse("this copy of the card cannot act, so press it where its agent wrote it");
    pressing.value = { ...pick, at: new Date().toISOString() };
    const asked = omit(pick, ["asks", "description", "label", "reason", "svg", "tone"]);
    refuse(await press.press({ ...spot.value, name: stamp.name, ...asked }));
    pressing.value = undefined;
  };
  const askHelper = async (): Promise<void> => refuse(spot.value && (await press.askHelper(spot.value)));
  const record = computed((): PressRecord => {
    const got = spot.value ? press.of(spot.value) : { rows: {} };
    return refused.value ? { ...got, card: refused.value } : got;
  });
  const stateOf = (outcome?: PressOutcome): string | undefined => {
    if (!isKept(outcome)) {
      const instead = spot.value && press.insteadOf(spot.value);
      return version.value.replaced ? "Asked again below" : instead && PressSays.instead(instead);
    }
    const isTold = toValue(stamped)?.card.kind === "question" && outcome?.line !== outcome?.said;
    return !outcome?.said || isTold ? outcome?.line : undefined;
  };
  const lookOf = (outcome?: PressOutcome): PressLook => {
    const now = pressing.value;
    if (now)
      return { isBusy: true, tick: "sent", ...(typeof now.row === "number" ? {} : { at: now.at, said: now.label }) };
    return {
      isBusy: false,
      tick: frame?.value.tick ?? "read",
      ...filled({
        at: outcome?.at,
        earlier: version.value.earlier && When.clock(version.value.earlier),
        error: PressWorlds.failedOf(outcome),
        said: isKept(outcome) ? outcome?.said : undefined,
        state: stateOf(outcome),
      }),
    };
  };
  const seat = computed(() => author.value?.seat);
  return {
    name,
    closes: computed(() => (spot.value ? press.linksOf(spot.value) : [])),
    record,
    outcome: computed(() => record.value.card),
    seat,
    kickerOf: (does) => PressWorlds.kickerOf({ world: world.value, seat: seat.value, said: `${name.value} ${does}` }),
    world,
    pressing,
    askHelper,
    send,
    lookOf,
  };
};
