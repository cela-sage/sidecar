import { useElementBounding, useWindowFocus } from "@vueuse/core";

const LIGHTS = { height: 12, inset: 12, width: 52 };

/** The shell draws macOS's buttons in whichever bar is on top. macOS moves them back when the window changes size, so they are placed again. */
export const useTrafficLights = (bar: () => HTMLElement | undefined): void => {
  const { height, width, x, y } = useElementBounding(bar);
  const layout = $layout();
  const isFront = useWindowFocus();

  watch(
    [height, width, x, y, () => layout.width, () => layout.height, () => layout.isFullScreen, isFront],
    () => {
      if (!bar() || !width.value || layout.isFullScreen) return;
      sidecarShell().placeLights({
        height: LIGHTS.height,
        width: LIGHTS.width,
        x: x.value + LIGHTS.inset,
        y: y.value + (height.value - LIGHTS.height) / 2,
      });
    },
    { flush: "post" },
  );
};
