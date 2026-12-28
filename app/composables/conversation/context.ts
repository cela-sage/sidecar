export interface ContextFill {
  percent: number;
  tokens?: number;
  window: number;
  line?: { hard: number; percent: number; soft: number };
}

export const useContextFill = (keyOf: () => string): ComputedRef<ContextFill | undefined> => {
  const usage = $usage();
  return computed(() => {
    const own = usage.of(keyOf());
    if (!own) return undefined;
    const { context, line: hard, softLine: soft } = own;
    const { tokens, window } = context;
    const percent = Math.round(tokens ? (tokens / window) * 100 : (context.percent ?? 0));
    return {
      percent,
      tokens,
      window,
      ...(hard && soft && tokens && hard < window
        ? { line: { hard, percent: Math.round((tokens / soft) * 100), soft } }
        : {}),
    };
  });
};
