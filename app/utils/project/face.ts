const NAMED = /^(?:(?:let'?s\s+)?(?:call|name)\s+it\s+(.+)|(.+)\s+it\s+is)$/i;
const OURS =
  /^(?:please\s+|(?:can|could)\s+(?:i|we|you)\s+)?(?:add|get|grab|put|take|use)\s+(?:its|my|our|the)\s+(?:current\s+|existing\s+|own\s+)?(?:app\s+icon|favicon|logo)(?:\s+(?:as|for|from|in|instead|on)\b.*)?[\s.!?]*$/i;

const nameOf = (told: string): string | undefined => {
  const [, called, named] = NAMED.exec(told) ?? [];
  return (called ?? named)?.replace(/[.!]+$/, "").trim() || undefined;
};

/** They want the picture that their folders hold already. */
const isLogo = (told: string): boolean => OURS.test(told.trim());

/** What plain words ask of the project's name and its picture. */
export const FaceAsks = { isLogo, nameOf };
