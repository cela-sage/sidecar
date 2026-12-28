import type { ComputedRef } from "vue";
import type { WebPage } from "~~/lib/web/page/protocol";
import { useChromeCookies, type ChromeCookies } from "./cookies.ts";

export interface ChromeSignIn extends Pick<
  ChromeCookies,
  "copy" | "failure" | "isBlocked" | "isCopying" | "openSettings"
> {
  decline: () => Promise<void>;
  host: ComputedRef<string | undefined>;
  open: () => void;
}

const siteOf = ({ isSignIn, url }: WebPage): string | undefined =>
  isSignIn && !Web.isLocal(url) ? new URL(url).hostname.replace(/^www\./, "") : undefined;

export const useChromeSignIn = (): ChromeSignIn => {
  const web = $web();
  const wanting = computed(() => web.page && siteOf(web.page));

  const { copy, failure, held, isBlocked, isCopying, openSettings, reread } = useChromeCookies({
    onCopied: () => {
      if (wanting.value) web.reopen();
    },
  });
  const host = computed(() => (held.value?.canAsk ? wanting.value : undefined));

  watch(wanting, () => {
    failure.value = undefined;
  });

  const decline = async (): Promise<void> => {
    await sidecarShell().declineCookies?.();
    await reread();
  };

  const open = (): void => {
    if (web.page) sidecarShell().openInChrome(web.page.url);
  };

  return { copy, decline, failure, host, isBlocked, isCopying, open, openSettings };
};
