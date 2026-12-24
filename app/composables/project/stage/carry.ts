import type { Point } from "@cela/design/film";
import { useEventListener } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { ChartPlaces, Size } from "~/utils/project";

export interface TeamCarryOptions {
  places: () => ChartPlaces;
  room: () => Size;
  scene: () => HTMLElement | undefined;
}

export interface TeamCarry {
  lift: (event: PointerEvent, id: string) => void;
}

interface Held {
  from: Point;
  id: string;
  pill: HTMLElement;
}

// A press that moves less than this is still a click on the name.
const STARTS_PX = 5;

/** Takes a team to another lead under the pointer, and back where it stood when no lead takes it. */
export const useTeamCarry = ({ places, room, scene }: TeamCarryOptions): TeamCarry => {
  const chart = $projectChart();
  const hand = $projectTeam();
  let held: Held | undefined;

  const pointOf = ({ clientX, clientY }: PointerEvent): Point => {
    const { left, top, width } = scene()?.getBoundingClientRect() ?? new DOMRect();
    const scale = room().width / (width || 1);
    return [(clientX - left) * scale, (clientY - top) * scale];
  };

  const takerOf = ([x, y]: Point, id: string): string | undefined => {
    const { lane, leads } = places();
    const at = leads.findIndex(({ at: [middle, face], size }) => Math.abs(x - middle) <= lane / 2 && y > face - size);
    const into = chart.domains[at]?.id;
    return into === chart.find(id)?.domain.id ? undefined : into;
  };

  const lift = (event: PointerEvent, id: string): void => {
    if (event.button || hand.carried || !(event.currentTarget instanceof HTMLElement)) return;
    held = { from: pointOf(event), id, pill: event.currentTarget };
  };

  const carry = (event: PointerEvent): void => {
    if (!held) return;
    const { from, id, pill } = held;
    const now = pointOf(event);
    const by: Point = [now[0] - from[0], now[1] - from[1]];
    if (!hand.carried) {
      if (Math.hypot(...by) < STARTS_PX) return;
      pill.setPointerCapture(event.pointerId);
      hand.isDragging = true;
    }
    hand.carried = { by, id, into: takerOf(now, id), isLanding: false, width: pill.offsetWidth };
  };

  const slotOf = (id: string, into?: string): Point => {
    const { leads, most, step } = places();
    const [from, to] = [chart.find(id), chart.find(into ?? "")];
    const [home, next] = [leads[from?.at ?? -1], leads[to?.at ?? -1]];
    if (!from || !to || !home || !next) return [0, 0];
    return [next.at[0] - home.at[0], (Math.min(to.domain.teams.length, most - 1) - from.teamAt) * step];
  };

  const land = (into?: string): void => {
    held = undefined;
    const was = hand.carried;
    if (!was || was.isLanding) return;
    hand.carried = { ...was, by: slotOf(was.id, into), into, isLanding: true };
    setTimeout(hand.put, Motion.isReduced() ? 0 : Motion.duration("base"));
  };

  const letGo = (into?: string): void => {
    land(into);
    setTimeout(() => (hand.isDragging = false));
  };

  useEventListener(window, "pointermove", carry);
  useEventListener(window, "pointerup", () => letGo(hand.carried?.into));
  useEventListener(window, "pointercancel", () => letGo());
  useShortcuts({}, { dismiss: () => land(), layer: Layer.Overlay, when: () => !!hand.carried });

  return { lift };
};
