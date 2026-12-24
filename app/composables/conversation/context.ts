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
    const line = tokens ? usage.front?.line : undefined;
    return {
      percent,
      tokens,
      window,
      ...(line && tokens ? { line: { tokens: line, percent: Math.round((tokens / line) * 100) } } : {}),
    };
  });
};
