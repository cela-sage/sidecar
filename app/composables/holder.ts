import { sortBy } from "es-toolkit";
import type { LiveSession } from "~~/shared/types/conversation/status";

// Notes on the document go to whoever runs it, and with nobody on it yet to the conversation already in front.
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
