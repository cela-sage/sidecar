export interface SignedRelayParts {
  by: string;
  words: string;
}

const SIDECAR = "Sidecar";

const HEAD = /^((?:[^\n:]+ )?[0-9a-f]{8}|Sidecar):\n/;

const format = ({ by, words }: SignedRelayParts): string => `${by}:\n${words}`;

const parse = (text: string): SignedRelayParts | undefined => {
  const [head, by] = HEAD.exec(text) ?? [];
  return head && by ? { by, words: text.slice(head.length) } : undefined;
};

export const SignedRelay = { format, parse, SIDECAR };
