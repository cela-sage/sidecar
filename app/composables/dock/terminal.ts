import "@xterm/xterm/css/xterm.css";
import { FitAddon } from "@xterm/addon-fit";
import { Unicode11Addon } from "@xterm/addon-unicode11";
import { Terminal } from "@xterm/xterm";
import { useDebounceFn, useResizeObserver } from "@vueuse/core";
import type { ShallowRef } from "vue";

export interface DockTerminalOptions {
  host: Readonly<ShallowRef<HTMLElement | null>>; // external contract
  isShown: () => boolean;
  isReadOnly?: boolean;
}

// Each fit reflows the whole buffer, and one per drag frame overruns xterm's idle deadline.
// FitAddon takes the padding off the .xterm element and never off its host, so a host must carry none: the screen holds the
// gutter and the host sits at its bottom, which leaves the pixels short of a whole row above the first line.
export const useDockTerminal = ({
  host,
  isShown,
  isReadOnly = false,
}: DockTerminalOptions): { term: ShallowRef<Terminal | undefined> } => {
  const dock = $dock();
  const { theme } = useTheme();
  const term = shallowRef<Terminal>();
  const fit = new FitAddon();

  const settle = (): void => {
    if (!term.value || !isShown()) return;
    fit.fit();
    dock.size = { cols: term.value.cols, rows: term.value.rows };
  };

  const focus = (): void => {
    if (!isReadOnly && !dock.isQuiet) term.value?.focus();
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
