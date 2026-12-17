import type { FramedPage } from "./page.ts";
import { BROWSER_KEY } from "./keys.ts";

export interface BrowserFrameOptions {
  base: () => string | undefined;
  page: FramedPage;
}

export interface BrowserFrame {
  reset: () => void;
}

// A link is followed only on a press the user made, since the page's own script can post one at any time.
export const useBrowserFrame = ({ base, page }: BrowserFrameOptions): BrowserFrame => {
  const links = useLinks();
  const artifact = $artifact();
  const key = inject(BROWSER_KEY, undefined);

  const reset = (): void => {
    artifact.link = undefined;
  };

  page.on({
    key: ({ key: pressed }) => key?.(pressed),
    link: ({ href }) => {
      if (navigator.userActivation.isActive && links.owns(href)) void links.open(href, { base: base() });
    },
    over: ({ href }) => {
      artifact.link = href ? links.describe(href, { base: base() }) : undefined;
    },
  });

  onScopeDispose(reset);
  return { reset };
};
