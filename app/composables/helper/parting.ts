import { useElementVisibility, useRafFn, useTimeoutFn, useWindowFocus } from "@vueuse/core";
import type { Ref, ShallowRef, TemplateRef } from "vue";
import type { HelperPartingFilm } from "~/components/helper/parting.vue";
import type { Helper } from "~~/shared/types/helper";
import { LEAVE } from "~/utils/helper/timing";

export interface HelperPartingOptions {
  /** When the message that carries the card was sent. */
  at: () => number | undefined;
  card: TemplateRef<HTMLElement>;
  face: TemplateRef<HTMLElement>;
  helper: () => Helper;
}

export interface HelperPartings {
  end: () => void;
  film: ShallowRef<HelperPartingFilm | undefined>;
  hasFace: Ref<boolean>;
  /** The card is there to read, and not yet waiting for its little one to land. */
  isOpen: Ref<boolean>;
}

const NEW_MS = 60_000;
const STILL_MS = 120;
const WAIT_MS = 5000;
const READ_MS = 2500;
const DRIFT = 0.5;

const CHIEF = '[data-region="chief-face"]';

const isOnTop = (el: Element): boolean => {
  const { height, left, top, width } = el.getBoundingClientRect();
  const hit = width ? document.elementFromPoint(left + width / 2, top + height / 2) : undefined;
  return !!hit && (el.contains(hit) || hit.contains(el));
};

const chiefFace = (): Element | undefined => [...document.querySelectorAll(CHIEF)].find(isOnTop);

const isMoved = (a: DOMRect, b: DOMRect): boolean => Math.abs(a.x - b.x) > DRIFT || Math.abs(a.y - b.y) > DRIFT;

/**
 * Plays a little one splitting off Chief of Staff into its card, which stays closed from its first frame until it lands,
 * and going back when it is sent home. The chat goes on under a film, so the film follows both faces to its end.
 */
export const useHelperParting = ({ at, card, face, helper }: HelperPartingOptions): HelperPartings => {
  const helpers = $helper();
  const isFocused = useWindowFocus();
  const film = shallowRef<HelperPartingFilm>();
  const key = (): string => HelperJob.keyOf(helper());

  const isNew = (): boolean => {
    const { startedAt } = helper();
    return HelperJob.isOpen(helper()) && Date.now() - Date.parse(startedAt) < NEW_MS;
  };
  const isLanding = !Motion.isReduced() && isNew() && helpers.claim(key());
  const hasFace = ref(!isLanding);
  const isOpen = ref(!isLanding);
  let still = { rect: new DOMRect(), since: 0 };
  let waitingSince = 0;
  let chief: Element | undefined;

  const end = (): void => {
    pause();
    opening.stop();
    helpers.leaveStage(key());
    film.value = undefined;
    isOpen.value = true;
    hasFace.value = true;
  };

  const play = (kind: HelperPartingFilm["kind"]): void => {
    chief = chiefFace();
    if (!chief || !face.value || !isOnTop(face.value)) return end();
    film.value = { chief: chief.getBoundingClientRect(), kind, little: face.value.getBoundingClientRect() };
    hasFace.value = false;
    if (kind === "leave") opening.start();
  };

  const opening = useTimeoutFn(() => (isOpen.value = true), LEAVE.hop * 1000, { immediate: false });

  const follow = (now: HelperPartingFilm, little: DOMRect): void => {
    const at = chief?.isConnected ? chief.getBoundingClientRect() : now.chief;
    if (!isMoved(little, now.little) && !isMoved(at, now.chief)) return;
    if (face.value && isOnTop(face.value)) film.value = { ...now, chief: at, little };
    else end();
  };

  const { pause, resume } = useRafFn(
    ({ timestamp }) => {
      if (!face.value) return;
      const rect = face.value.getBoundingClientRect();
      if (film.value) return follow(film.value, rect);
      if (!helpers.takeStage(key())) return;
      waitingSince ||= timestamp;
      if (isMoved(rect, still.rect)) still = { rect, since: timestamp };
      if (timestamp - waitingSince > WAIT_MS) end();
      else if (timestamp - still.since > STILL_MS) play("leave");
    },
    { immediate: false },
  );
  onScopeDispose(() => helpers.leaveStage(key()));

  onMounted(() => {
    if (isLanding) resume();
  });

  const isLast = (): boolean => {
    const faces = [...document.querySelectorAll(`[data-helper="${CSS.escape(helper().id)}"]`)].filter(isOnTop);
    return !!face.value && faces.at(-1) === face.value;
  };

  watch(
    () => helper().phase,
    (now, was) => {
      if (now !== "home" || was === "home" || Motion.isReduced() || !isLast() || !helpers.takeStage(key())) return;
      play("return");
      resume();
    },
  );

  const isResult = computed(() => {
    const { doneAt, phase } = helper();
    return phase === "done" && !!doneAt && (at() ?? 0) >= Date.parse(doneAt);
  });
  const isInView = useElementVisibility(card);
  const reading = useTimeoutFn(() => void helpers.see(helper()), READ_MS, { immediate: false });
  watch(
    () => isResult.value && isInView.value && isFocused.value,
    (isRead) => (isRead ? reading.start() : reading.stop()),
    { immediate: true },
  );

  return { end, film, hasFace, isOpen };
};
