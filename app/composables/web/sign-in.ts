import type { ComputedRef } from "vue";
import type { WebPage } from "~~/lib/web/page/protocol";
import { useChromeCookies, type ChromeCookies } from "./cookies.ts";

export interface ChromeSignIn extends Pick<ChromeCookies, "copy" | "failure" | "isCopying"> {
  decline: () => Promise<void>;
  /** The site that wants a sign-in, while Sidecar may still ask for Chrome's. */
  host: ComputedRef<string | undefined>;
}

// A page of this Mac is the user's own, which they sign in to with an account made for it.
const siteOf = ({ isSignIn, url }: WebPage): string | undefined =>
  isSignIn && !Web.isLocal(url) ? new URL(url).hostname.replace(/^www\./, "") : undefined;

/** Chrome's cookies for a page that wants a sign-in, copied only on a yes. */
export const useChromeSignIn = (): ChromeSignIn => {
  const web = $web();
  const wanting = computed(() => web.page && siteOf(web.page));

  const { copy, failure, held, isCopying, reread } = useChromeCookies({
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

  return { copy, decline, failure, host, isCopying };
};
