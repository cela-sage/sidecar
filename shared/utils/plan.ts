const HOUR = 3_600_000;

/** The plan's own limits, by the names Claude Code gives them. */
export const LimitKind = ["five_hour", "seven_day"] as const;
export type LimitKind = (typeof LimitKind)[number];

export const LIMIT_MS: Record<LimitKind, number> = { five_hour: 5 * HOUR, seven_day: 7 * 24 * HOUR };

/** From how much of a limit on, in percent, there is little left of it. */
export const LIMIT_TIGHT = 90;

export const isLimitKind = (kind: string): kind is LimitKind => Object.hasOwn(LIMIT_MS, kind);
