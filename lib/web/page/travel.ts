import type { WebArrival } from "../../../shared/types/web.ts";
import { hasClosest } from "./blocks.ts";

interface Watched {
  busy: (isBusy: boolean) => void;
  moved: (isOtherPage?: boolean) => void;
}

const nav = "navigation" in window ? window.navigation : undefined;

let how: WebArrival = nav?.activation?.navigationType ?? "push";

/** How the page on screen was reached. */
const arrival = (): WebArrival => how;

// A new tab or the window above would take the page out of Sidecar, so those links open in place.
const leave = (event: MouseEvent): void => {
  const link = hasClosest(event.target) ? event.target.closest("a[href]") : undefined;
  if (!(link instanceof HTMLAnchorElement) || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
  const target = link.target || document.querySelector<HTMLBaseElement>("base[target]")?.target || "";
  if (!/^_(blank|parent|top)$/i.test(target) || !/^https?:$/.test(new URL(link.href, location.href).protocol)) return;
  event.preventDefault();
  location.assign(link.href);
};

// The frame's own entry when it is the page asked for, which keeps an app's state; a frame that forgot it loads it in place.
const step = (by: -1 | 1, to: string): void => {
  const index = nav?.currentEntry?.index ?? -1;
  const next = index < 0 ? undefined : nav?.entries()[index + by];
  if (!nav || next?.url !== to) {
    location.replace(to);
    return;
  }
  const { committed, finished } = nav.traverseTo(next.key);
  committed?.catch(() => undefined);
  finished?.catch(() => undefined);
};

// A page that intercepts its own navigations never loads a new document, so it says when it is done instead.
const watch = ({ busy, moved }: Watched): void => {
  for (const type of ["popstate", "hashchange"]) window.addEventListener(type, () => moved(true));
  nav?.addEventListener("currententrychange", (event) => {
    how = event.navigationType ?? "push";
    moved();
  });
  nav?.addEventListener("navigate", (event) => {
    if (!event.defaultPrevented && !event.destination.sameDocument && !event.hashChange) busy(true);
  });
  for (const type of ["navigatesuccess", "navigateerror"]) nav?.addEventListener(type, () => busy(false));
  for (const name of ["pushState", "replaceState"] as const) {
    const native = history[name];
    history[name] = function (this: History, ...args: Parameters<History["pushState"]>): void {
      native.apply(this, args);
      moved(true);
    };
  }
};

/** Where the page goes: its own links and history, and the back and forward Sidecar asks for. */
export const Travel = { arrival, leave, step, watch };
