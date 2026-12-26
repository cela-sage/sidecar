import { sortBy } from "es-toolkit";
import type { LiveSession } from "~~/shared/types/conversation/status";

export const useHolder = (
  rail: () => LiveSession[],
  lead: () => string | undefined,
): ComputedRef<string | undefined> => {
  const sidecar = $sidecar();
  return computed(() => {
    const oldest = sortBy(rail(), [({ startedAt }) => startedAt ?? 0]);
    const held =
      oldest.find((session) => nameOf(session) === lead()) ??
      oldest.find((session) => session.seat?.role === "IC") ??
      oldest[0];
    return held?.key ?? sidecar.sessionKey;
  });
};
