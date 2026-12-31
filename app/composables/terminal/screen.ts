import "@xterm/xterm/css/xterm.css";
import { FitAddon } from "@xterm/addon-fit";
import { Unicode11Addon } from "@xterm/addon-unicode11";
import { Terminal } from "@xterm/xterm";
import { useDebounceFn, useResizeObserver } from "@vueuse/core";
import type { ShallowRef } from "vue";
import type { TerminalSize } from "~~/shared/types/terminal";

export interface TerminalScreenOptions {
  canFocus: () => boolean;
  host: Readonly<ShallowRef<HTMLElement | null>>; // external contract
  isReadOnly?: boolean;
  isShown: () => boolean;
  onFit?: (size: TerminalSize) => void;
  rows?: number;
}

export interface TerminalScreen {
  term: ShallowRef<Terminal | undefined>;
}

// One fit per drag frame overruns xterm's idle deadline, and FitAddon ignores the host's padding, so a host carries none.
export const useTerminalScreen = ({
  canFocus,
  host,
  isReadOnly = false,
  isShown,
  onFit,
  rows,
}: TerminalScreenOptions): TerminalScreen => {
  const { theme } = useTheme();
  const term = shallowRef<Terminal>();
  const fit = new FitAddon();

  const settle = (): void => {
    if (!term.value || !isShown()) return;
    const { cols } = fit.proposeDimensions() ?? {};
    if (!rows) fit.fit();
    else if (cols) term.value.resize(cols, rows);
    onFit?.({ cols: term.value.cols, rows: term.value.rows });
  };

  const focus = (): void => {
    if (!isReadOnly && canFocus()) term.value?.focus();
  };

  const paint = (): void => {
    if (term.value && host.value) term.value.options.theme = TerminalPage.themeOf(host.value);
  };

  onMounted(() => {
    const el = host.value;
    if (!el) return;
    const next = new Terminal({
      allowProposedApi: true,
      cursorBlink: !isReadOnly,
      disableStdin: isReadOnly,
      fontFamily: getComputedStyle(el).fontFamily,
      fontSize: 12,
      macOptionIsMeta: true,
      minimumContrastRatio: 4.5,
      ...filled({ rows }),
      theme: TerminalPage.themeOf(el),
    });
    next.loadAddon(fit);
    next.loadAddon(new Unicode11Addon());
    next.unicode.activeVersion = "11";
    next.open(el);
    next.attachCustomKeyEventHandler((event) => !TerminalPage.isDockKey(event));
    if (isReadOnly) next.write("\x1b[?25l");
    term.value = next;
    settle();
    if (isShown()) focus();
  });

  watch(isShown, async (now) => {
    if (!now) return;
    await nextTick();
    settle();
    focus();
  });

  watch(theme, paint);

  useResizeObserver(host, useDebounceFn(settle, 80));

  onBeforeUnmount(() => term.value?.dispose());

  return { term };
};
