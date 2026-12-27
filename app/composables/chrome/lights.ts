import { useElementBounding, useWindowFocus } from "@vueuse/core";

const LIGHTS = { height: 12, inset: 12, width: 52 };

/** macOS moves its buttons back when the window changes size, so they are placed again, where the bar stands and not where a move draws it. */
export const useTrafficLights = (bar: () => HTMLElement | undefined): void => {
  const { height, width, x, y } = useElementBounding(bar);
  const layout = $layout();
  const isFront = useWindowFocus();

  watch(
    [height, width, x, y, () => layout.width, () => layout.height, () => layout.isFullScreen, isFront],
    () => {
      const el = bar();
      if (!el || !width.value || layout.isFullScreen) return;
      const box = layoutBoxOf(el);
      sidecarShell().placeLights({
        height: LIGHTS.height,
        width: LIGHTS.width,
        x: box.x + LIGHTS.inset,
        y: box.y + (box.height - LIGHTS.height) / 2,
      });
    },
    { flush: "post" },
  );
};
