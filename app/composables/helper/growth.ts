import { until } from "@vueuse/core";

const WAIT_MS = 200;

type Holder = "chat" | "thread";

export interface ThreadGrowthOptions {
  cards: () => HTMLElement | undefined;
  chat: () => HTMLElement | undefined;
  isPlaced: () => boolean;
  isRead: () => boolean;
  key: () => string | undefined;
}

export interface ThreadGrowth {
  foldUp: (thread: Element, done: () => void) => Promise<void>;
  holder: Readonly<Ref<Holder>>;
  isMoving: Readonly<Ref<boolean>>;
  unfold: (thread: Element, done: () => void) => Promise<void>;
}

interface Pair {
  cards: HTMLElement;
  chat: HTMLElement;
  id: string;
  thread: HTMLElement;
}

interface Move {
  card: Keyframe;
  isExtra?: boolean;
  part: Element;
  thread: Keyframe;
}

interface Carried {
  card: Element;
  name: "face" | "title";
  thread: HTMLElement;
}

const nextFrame = (): Promise<number> => new Promise((resolve) => requestAnimationFrame(resolve));

const partOf = (whole: Element, name: Carried["name"]): Element | undefined =>
  whole.querySelector(`[data-thread="${name}"]`) ?? undefined;

const fieldOf = (prompt: HTMLElement): HTMLElement | undefined =>
  prompt.querySelector<HTMLElement>(".ink-composer") ?? undefined;

const carried = ({ card, name, thread }: Carried): Move[] => {
  const part = partOf(thread, name);
  const from = partOf(card, name)?.getBoundingClientRect();
  const to = part?.getBoundingClientRect();
  if (!part || !from || !to) return [];
  const scale = name === "face" ? `${from.width / to.width}` : "1";
  const translate = `${from.left - to.left}px ${from.top - to.top}px`;
  return [
    {
      card: { scale, transformOrigin: "0 0", translate },
      part,
      thread: { scale: "1", transformOrigin: "0 0", translate: "0 0" },
    },
  ];
};

const movesOf = ({ cards, chat, id, thread }: Pair): Move[] => {
  const card = cards.querySelector(`[data-helper="${id}"]`)?.closest('[data-thread="card"]');
  const from = card?.getBoundingClientRect();
  const under = fieldOf(chat);
  const over = fieldOf(thread);
  if (!card || !from?.width || !under || !over) return [];
  const now = over.getBoundingClientRect();
  const plate = getComputedStyle(card, "::before");
  const { borderRadius, paddingTop } = getComputedStyle(over);
  const taller = Math.max(0, under.offsetHeight - over.offsetHeight);
  const top = from.top - now.top + taller;
  const sides = `${now.right - from.right}px ${now.bottom - from.bottom}px ${from.left - now.left}px`;
  const extras = [
    ...over.querySelectorAll(":scope > :not(.ink-composer__tray, .ink-composer__start)"),
    ...over.querySelectorAll('[data-region="prompt-said"], [data-thread="back"]'),
  ];
  return [
    {
      card: {
        backgroundColor: plate.backgroundColor,
        clipPath: `inset(${top}px ${sides} round ${plate.borderRadius})`,
        paddingTop: `${Number.parseFloat(paddingTop) + taller}px`,
      },
      part: over,
      thread: {
        backgroundColor: getComputedStyle(over).getPropertyValue("--chat-ground"),
        clipPath: `inset(0px 0px 0px 0px round ${borderRadius})`,
        paddingTop,
      },
    },
    {
      card: { clipPath: `inset(0px 0px 0px 0px round ${borderRadius})` },
      part: under,
      thread: { clipPath: `inset(${taller}px 0px 0px 0px round ${borderRadius})` },
    },
    ...carried({ card, name: "title", thread }),
    ...carried({ card, name: "face", thread }),
    ...extras.map((part) => ({ card: { opacity: 0 }, isExtra: true, part, thread: { opacity: 1 } })),
  ];
};

const optionsOf = (isOpening: boolean, isExtra = false): KeyframeAnimationOptions => {
  const whole = { duration: Motion.duration(isOpening ? "slow" : "base"), easing: Motion.ease("out") };
  if (!isExtra) return { ...whole, fill: "both" };
  const delay = isOpening ? Motion.duration("instant") : 0;
  return { delay, duration: isOpening ? whole.duration - delay : Motion.duration("instant"), fill: "both" };
};

export const useThreadGrowth = ({
  cards: cardsOf,
  chat: chatOf,
  isPlaced,
  isRead,
  key,
}: ThreadGrowthOptions): ThreadGrowth => {
  const holder = ref<Holder>(key() ? "thread" : "chat");
  const isMoving = ref(false);
  let moves: Animation[] = [];
  let opened = key();
  let runs = 0;

  const pairOf = (thread: Element): Pair | undefined => {
    const [cards, chat] = [cardsOf(), chatOf()];
    const id = opened;
    if (!cards || !chat || !id || !(thread instanceof HTMLElement) || !isPlaced() || Motion.isReduced())
      return undefined;
    return { cards, chat, id, thread };
  };

  const play = (pair: Pair): Animation[] => {
    const isOpening = holder.value === "chat";
    return movesOf(pair).map(({ card, isExtra, part, thread }) =>
      part.animate(isOpening ? [card, thread] : [thread, card], optionsOf(isOpening, isExtra)),
    );
  };

  const turn = (): Animation[] => {
    const running = moves.filter((one) => one.playState === "running");
    for (const one of running) one.reverse();
    return running;
  };

  const settle = async (pair: Pair, next: Holder): Promise<void> => {
    const run = ++runs;
    const was = pair[holder.value].offsetHeight;
    const turned = next === "chat" ? turn() : [];
    const own = turned.length ? turned : play(pair);
    moves = own;
    holder.value = next;
    isMoving.value = own.length > 0;
    await nextTick();
    const by = was - pair[next].offsetHeight;
    const height = pair[next].animate([{ marginTop: `${by}px` }, { marginTop: "0px" }], optionsOf(next === "thread"));
    if (!own.length) height.cancel();
    await Promise.allSettled([...own, height].map((one) => one.finished));
    for (const one of [...own, height]) one.cancel();
    if (run === runs) isMoving.value = false;
  };

  return {
    foldUp: async (thread, done) => {
      const pair = pairOf(thread);
      if (pair && holder.value === "thread") await settle(pair, "chat");
      else {
        runs += 1;
        holder.value = "chat";
      }
      done();
    },
    holder: readonly(holder),
    isMoving: readonly(isMoving),
    unfold: async (thread, done) => {
      const run = ++runs;
      opened = key();
      const pair = pairOf(thread);
      if (pair) {
        await until(isRead).toBe(true, { timeout: WAIT_MS });
        await nextFrame();
        if (run === runs) await settle(pair, "thread");
      } else holder.value = "thread";
      done();
    },
  };
};
