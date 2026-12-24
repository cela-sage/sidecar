import { useResizeObserver } from "@vueuse/core";

const LIGHTS = { height: 12, inset: 12, width: 52 };

/** The desktop shell draws macOS's buttons at the left of whichever bar is on top, and only the page knows where that sits. */
export const useTrafficLights = (bar: () => HTMLElement | undefined): void => {
  useResizeObserver(bar, ([entry]) => {
    const el = entry?.target;
    if (!(el instanceof HTMLElement) || el.closest<HTMLElement>(".shell")?.dataset.lights !== "true") return;
    const rect = el.getBoundingClientRect();
    sidecarShell().placeLights({
      height: LIGHTS.height,
      width: LIGHTS.width,
      x: rect.x + LIGHTS.inset,
      y: rect.y + (rect.height - LIGHTS.height) / 2,
    });
  });
};
