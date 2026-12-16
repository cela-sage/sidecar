export const useContextPercent = (): ComputedRef<number | undefined> => {
  const usage = $usage();
  return computed(() => {
    const context = usage.front?.context;
    if (!context) return undefined;
    const line = context.tokens ? usage.front?.line : undefined;
    return Math.round(line ? ((context.tokens ?? 0) / line) * 100 : (context.percent ?? 0));
  });
};
