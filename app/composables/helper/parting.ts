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
const STILL_MS = 350;
const WAIT_MS = 5000;
const READ_MS = 2500;
const DRIFT = 2;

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
 * and going back once its result has been read. A film is laid over fixed places while the chat still settles, so it
 * starts once the card is still and is cut short if the card moves under it.
 */
export const useHelperParting = ({ at, card, face, helper }: HelperPartingOptions): HelperPartings => {
  const helpers = $helper();
  const isFocused = useWindowFocus();
  const film = shallowRef<HelperPartingFilm>();

  const isNew = (): boolean => {
    const { phase, startedAt } = helper();
    return phase === "working" && Date.now() - Date.parse(startedAt) < NEW_MS;
  };
  const isLanding = !Motion.isReduced() && isNew() && helpers.claim(HelperJob.keyOf(helper()));
  const hasFace = ref(!isLanding);
  const isOpen = ref(!isLanding);
  let still = { rect: new DOMRect(), since: 0 };
  let waitingSince = 0;

  const end = (): void => {
    pause();
    opening.stop();
    film.value = undefined;
    isOpen.value = true;
    hasFace.value = true;
  };

  const play = (kind: HelperPartingFilm["kind"]): void => {
    const chief = chiefFace();
    if (!chief || !face.value || !isOnTop(face.value)) return end();
    film.value = { chief: chief.getBoundingClientRect(), kind, little: face.value.getBoundingClientRect() };
    hasFace.value = false;
    if (kind === "leave") opening.start();
  };

  const opening = useTimeoutFn(() => (isOpen.value = true), LEAVE.hop * 1000, { immediate: false });

  const { pause, resume } = useRafFn(
    ({ timestamp }) => {
      if (!face.value) return;
      const rect = face.value.getBoundingClientRect();
      if (film.value) {
        if (isMoved(rect, film.value.little)) end();
        return;
      }
      waitingSince ||= timestamp;
      if (isMoved(rect, still.rect)) still = { rect, since: timestamp };
      if (timestamp - waitingSince > WAIT_MS) end();
      else if (timestamp - still.since > STILL_MS) play("leave");
    },
    { immediate: false },
  );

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
      if (was !== "done" || now !== "home" || Motion.isReduced() || !isLast()) return;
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
