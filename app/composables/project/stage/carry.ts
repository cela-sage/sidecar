import type { Point } from "@cela/design/film";
import { useEventListener } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { TeamPlace } from "~/stores/project/team";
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

/** Takes a team to a place under any lead, and back where it stood when no lead is under the pointer. */
export const useTeamCarry = ({ places, room, scene }: TeamCarryOptions): TeamCarry => {
  const chart = $projectChart();
  const hand = $projectTeam();
  let held: Held | undefined;

  const pointOf = ({ clientX, clientY }: PointerEvent): Point => {
    const { left, top, width } = scene()?.getBoundingClientRect() ?? new DOMRect();
    const scale = room().width / (width || 1);
    return [(clientX - left) * scale, (clientY - top) * scale];
  };

  const homeOf = (id: string): TeamPlace => ({ at: chart.find(id)?.teamAt ?? 0 });

  const placeOf = ([x, y]: Point, id: string): TeamPlace => {
    const { lane, leads, most, pill, step, teams } = places();
    const on = leads.findIndex(({ at: [middle, face], size }) => Math.abs(x - middle) <= lane / 2 && y > face - size);
    const [lead, domain] = [leads[on], chart.domains[on]];
    if (!lead || !domain) return homeOf(id);
    const others = domain.teams.filter((one) => one.id !== id).length;
    const row = Math.round((y - lead.at[1] - teams - pill / 2) / step);
    const last = others > most ? most - 1 : others;
    return { at: Math.max(0, Math.min(row, last)), into: domain.id };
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
    hand.carried = { ...placeOf(now, id), by, id, isLanding: false, width: pill.offsetWidth };
  };

  const awayFrom = (id: string, { at, into = id }: TeamPlace): Point => {
    const { leads, step } = places();
    const [from, to] = [chart.find(id), chart.find(into)];
    const [home, next] = [leads[from?.at ?? -1], leads[to?.at ?? -1]];
    if (!from || !home || !next) return [0, 0];
    return [next.at[0] - home.at[0], (at - from.teamAt) * step];
  };

  const land = (place?: TeamPlace): void => {
    held = undefined;
    const was = hand.carried;
    if (!was || was.isLanding) return;
    const { id, width } = was;
    const { at, into } = place ?? homeOf(id);
    hand.carried = { at, by: awayFrom(id, { at, into }), id, into, isLanding: true, width };
    setTimeout(hand.put, Motion.isReduced() ? 0 : Motion.duration("base"));
  };

  const letGo = (place?: TeamPlace): void => {
    land(place);
    setTimeout(() => (hand.isDragging = false));
  };

  useEventListener(window, "pointermove", carry);
  useEventListener(window, "pointerup", () => letGo(hand.carried));
  useEventListener(window, "pointercancel", () => letGo());
  useShortcuts({}, { dismiss: () => land(), layer: Layer.Overlay, when: () => !!hand.carried });

  return { lift };
};
