import { useEventListener, useRafFn } from "@vueuse/core";
import type { Ref } from "vue";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { CarryList, OrgKept } from "~/utils/org";

type CarryPhase = "held" | "landing";

export interface OrgCarry {
  phase: Ref<CarryPhase | undefined>;
  press: (event: PointerEvent) => void;
}

interface Pressed {
  block: HTMLElement;
  kept: OrgKept;
  y: number;
}

interface Held {
  block: HTMLElement;
  from: number;
  grabbed: number;
  grip: number;
  home: string;
  kept: OrgKept;
  list: CarryList;
  places: number[];
  scroll: number;
  siblings: HTMLElement[];
  to: number;
}

// A press that moves less than this is still a click on the row.
const STARTS_PX = 5;

/** Takes a domain, a team or an IC to another place in its own list, where the others make room for it. */
export const useOrgCarry = (tree: () => HTMLElement | undefined): OrgCarry => {
  const org = useOrgTree();
  const order = $orgOrder();
  const phase = ref<CarryPhase>();
  let pressed: Pressed | undefined;
  let held: Held | undefined;
  let hand = 0;
  let isClickSpent = false;

  const press = ({ button, clientY: y, ctrlKey, target }: PointerEvent): void => {
    if (button || ctrlKey || phase.value || !(target instanceof Element)) return;
    const block = target.closest('[data-grip="true"]')?.closest<HTMLElement>("[data-list]");
    const kept = OrgList.keptOf(block?.dataset.list);
    if (block && kept) pressed = { block, kept, y };
  };

  const stand = ({ list, siblings }: Held, tops: number[]): void => {
    for (const [at, one] of siblings.entries()) OrgStage.move(one, (tops[at] ?? 0) - (list.blocks[at]?.top ?? 0));
  };

  const makeRoom = (now: Held): void => {
    stand(now, Carry.during(now.list, now.to));
    OrgStage.move(now.block, 0);
  };

  /** Closes the list around what is held. A team's domain and its lead stand over it, so they close up too. */
  const lift = (root: HTMLElement, { block, kept, y }: Pressed): void => {
    const { ahead, behind, home, siblings } = OrgStage.around(block, root);
    const isClosing = kept !== "seats";
    const blocks = siblings.map((one) => OrgStage.blockOf(one, isClosing));
    const from = siblings.indexOf(block);
    const list: CarryList = { blocks, from, isClosing };
    const { closed = 0, height = 0, top = 0 } = blocks[from] ?? {};
    held = {
      block,
      from,
      grabbed: y,
      grip: y - top,
      home,
      kept,
      list,
      places: Carry.places(list),
      scroll: root.scrollTop,
      siblings,
      to: from,
    };
    if (isClosing) for (const one of siblings) OrgStage.close(one);
    for (const one of siblings) one.dataset.beside = "true";
    if (kept === "streams") for (const one of ahead) OrgStage.move(one, Carry.shiftOf(list));
    for (const one of behind) OrgStage.move(one, Carry.tailOf(list));
    OrgStage.hold(block, isClosing ? closed : height);
    makeRoom(held);
    phase.value = "held";
    isClickSpent = true;
    resume();
  };

  const { pause, resume } = useRafFn(
    () => {
      const root = tree();
      if (!held || !root) return;
      const { block, from, grabbed, grip, list, places, scroll } = held;
      root.scrollTop += Carry.pull({
        grabbed,
        hand,
        list,
        places,
        slid: root.scrollTop - scroll,
        view: root.getBoundingClientRect(),
      });
      const free = hand - grip + root.scrollTop - scroll;
      const to = Carry.nearest(places, free);
      if (to !== held.to) makeRoom((held = { ...held, to }));
      OrgStage.follow(block, Carry.within(places, free) - (list.blocks[from]?.top ?? 0));
    },
    { immediate: false },
  );

  const settle = async (root: HTMLElement, { from, home, kept, siblings, to }: Held): Promise<void> => {
    if (to !== from) {
      const ids = siblings.map((one) => one.dataset.id ?? "");
      order.arrange({
        all: OrgList.idsIn(org.value, { home, kept }),
        home,
        kept,
        shown: Carry.moved(ids, { from, to }),
      });
    }
    phase.value = undefined;
    await nextTick();
    OrgStage.clear(root);
  };

  /** Opens everything again, and scrolls so that what was put down stays under the hand. */
  const land = (to: number): void => {
    const root = tree();
    pause();
    if (!held || !root) return;
    const was: Held = { ...held, to };
    const { block, from, list, places } = was;
    held = undefined;
    const tops = Carry.after(list, to);
    const wait = Motion.isReduced() ? 0 : Motion.duration("base");
    OrgStage.scroll(root, { by: (tops[from] ?? 0) - (places[to] ?? 0), ms: wait });
    OrgStage.open(root);
    stand(was, tops);
    OrgStage.hold(block, list.blocks[from]?.height ?? 0);
    phase.value = "landing";
    setTimeout(() => void settle(root, was), wait);
  };

  /** The click that follows a carry is part of it, so it opens nothing. */
  const release = (where: "from" | "to"): void => {
    pressed = undefined;
    if (held) land(held[where]);
    setTimeout(() => (isClickSpent = false));
  };

  useEventListener(window, "pointermove", ({ clientY }) => {
    hand = clientY;
    const root = tree();
    if (!pressed || !root || Math.abs(clientY - pressed.y) < STARTS_PX) return;
    lift(root, pressed);
    pressed = undefined;
  });

  useEventListener(window, "pointerup", () => release("to"));
  useEventListener(window, ["pointercancel", "blur"], () => release("from"));

  useEventListener(
    window,
    "click",
    (event) => {
      if (isClickSpent) event.stopPropagation();
    },
    { capture: true },
  );

  useShortcuts(
    {},
    { dismiss: () => held && land(held.from), layer: Layer.Overlay, when: () => phase.value === "held" },
  );

  return { phase, press };
};
