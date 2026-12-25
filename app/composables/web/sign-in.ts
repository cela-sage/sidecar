import type { ComputedRef, Ref } from "vue";
import type { WebPage } from "~~/lib/web/page/protocol";

export interface ChromeSignIn {
  accept: () => Promise<void>;
  decline: () => void;
  failure: Ref<string | undefined>;
  /** The site that wants a sign-in, while Sidecar may still ask for Chrome's. */
  host: ComputedRef<string | undefined>;
  isAsking: Ref<boolean>;
}

// A page of this Mac is the user's own, which they sign in to with an account made for it.
const siteOf = ({ isSignIn, url }: WebPage): string | undefined =>
  isSignIn && !Web.isLocal(url) ? new URL(url).hostname.replace(/^www\./, "") : undefined;

/** Chrome's cookies for a page that wants a sign-in, copied only on a yes. The View menu copies them too, so the page follows the copy and not the press. */
export const useChromeSignIn = (): ChromeSignIn => {
  const web = $web();
  const { canAskForCookies, declineCookies, importCookies, onCookies } = sidecarShell();
  const isOpen = ref(false);
  const isAsking = ref(false);
  const failure = ref<string>();

  const wanting = computed(() => web.page && siteOf(web.page));
  const host = computed(() => (isOpen.value ? wanting.value : undefined));

  watch(
    wanting,
    async (site) => {
      failure.value = undefined;
      isOpen.value = !!site && !!(await canAskForCookies?.());
    },
    { immediate: true },
  );

  const accept = async (): Promise<void> => {
    failure.value = undefined;
    isAsking.value = true;
    try {
      await importCookies?.();
    } catch {
      failure.value = "Chrome's cookies could not be read. Try again and press Allow when macOS asks.";
    } finally {
      isAsking.value = false;
    }
  };

  const decline = (): void => {
    isOpen.value = false;
    declineCookies?.();
  };

  const off = onCookies?.(() => {
    isOpen.value = false;
    if (wanting.value) web.reopen();
  });
  onScopeDispose(() => off?.());

  return { accept, decline, failure, host, isAsking };
};
