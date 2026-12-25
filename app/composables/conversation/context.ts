export interface ContextFill {
  percent: number;
  tokens?: number;
  window: number;
  line?: { tokens: number; percent: number };
}

export const useContextFill = (): ComputedRef<ContextFill | undefined> => {
  const usage = $usage();
  return computed(() => {
    const context = usage.front?.context;
    if (!context) return undefined;
    const { tokens, window } = context;
    const percent = Math.round(tokens ? (tokens / window) * 100 : (context.percent ?? 0));
    const line = usage.front?.line;
    return {
      percent,
      tokens,
      window,
      ...(line && tokens && line < window
        ? { line: { tokens: line, percent: Math.round((tokens / line) * 100) } }
        : {}),
    };
  });
};
