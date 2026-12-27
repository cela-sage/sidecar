import type { Point } from "@cela/design/film";
import { useEventListener } from "@vueuse/core";
import { clamp } from "es-toolkit";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { TeamPlace } from "~/stores/project/hand";
import type { ChartPlaces, Size } from "~/utils/project";
import { scrolledIn } from "./list";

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
  scrolled: number;
}

const STARTS_PX = 5;

export const useTeamCarry = ({ places, room, scene }: TeamCarryOptions): TeamCarry => {
  const { chart, hand } = $project();
  let held: Held | undefined;

  const pointOf = ({ clientX, clientY }: PointerEvent): Point => {
    const { left, top, width } = scene()?.getBoundingClientRect() ?? new DOMRect();
    const scale = room().width / (width || 1);
    return [(clientX - left) * scale, (clientY - top) * scale];
  };

  const scrolledUnder = (id: string): number => scrolledIn(scene(), chart.find(id)?.domain.id ?? "");

  const homeOf = (id: string): TeamPlace => ({ at: chart.find(id)?.teamAt ?? 0 });

  const placeOf = ([x, y]: Point, id: string): TeamPlace => {
    const { lane, leads, pill, scale, step, teams } = places();
    const on = leads.findIndex(({ at: [middle, face], size }) => Math.abs(x - middle) <= lane / 2 && y > face - size);
    const [lead, domain] = [leads[on], chart.domains[on]];
    if (!lead || !domain) return homeOf(id);
    const others = domain.teams.filter((one) => one.id !== id).length;
    const under = (y - lead.at[1]) / scale - teams + scrolledUnder(domain.id);
    const row = Math.round((under - pill / 2) / step);
    return { at: clamp(row, 0, others), into: domain.id };
  };

  const lift = (event: PointerEvent, id: string): void => {
    if (event.button || hand.carried || !(event.currentTarget instanceof HTMLElement)) return;
    held = { from: pointOf(event), id, pill: event.currentTarget, scrolled: scrolledUnder(id) };
  };

  const carry = (event: PointerEvent): void => {
    if (!held) return;
    const { from, id, pill, scrolled } = held;
    const now = pointOf(event);
    const moved: Point = [now[0] - from[0], now[1] - from[1]];
    if (!hand.carried) {
      if (Math.hypot(...moved) < STARTS_PX) return;
      pill.setPointerCapture(event.pointerId);
      hand.isDragging = true;
    }
    const { scale } = places();
    const by: Point = [moved[0] / scale, moved[1] / scale - scrolled];
    hand.carried = { ...placeOf(now, id), by, id, isLanding: false, width: pill.offsetWidth };
  };

  const awayFrom = (id: string, { at, into = id }: TeamPlace): Point => {
    const { leads, scale, step } = places();
    const [from, to] = [chart.find(id), chart.find(into)];
    const [home, next] = [leads[from?.at ?? -1], leads[to?.at ?? -1]];
    if (!from || !home || !next) return [0, 0];
    return [(next.at[0] - home.at[0]) / scale, (at - from.teamAt) * step - scrolledUnder(into)];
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
