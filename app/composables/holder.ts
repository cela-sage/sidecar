import type { LiveSession } from "~~/shared/types/session";
import { Titles } from "~~/shared/utils/titles";

// Notes on the document go to whoever runs it, and with nobody on it yet to the conversation already in front.
export const useHolder = (
  rail: () => LiveSession[],
  lead: () => string | undefined,
): ComputedRef<string | undefined> => {
  const sc = useSidecar();
  return computed(() => {
    const oldest = [...rail()].sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0));
    const held =
      oldest.find((session) => nameOf(session) === lead()) ??
      oldest.find((session) => Titles.parse(nameOf(session))?.role === "IC") ??
      oldest[0];
    return held?.key ?? sc.sessionKey.value;
  });
};
