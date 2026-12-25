/** Seconds from the moment the little one starts to leave. */
export const LEAVE = {
  bud: 0.3,
  wake: 0.8,
  hop: 1.55,
  end: 2.75,
} as const;

/** Seconds from the moment it starts home. */
export const RETURN = {
  crouch: 0.3,
  leap: 0.52,
  meet: 0.88,
  end: 2.3,
} as const;
