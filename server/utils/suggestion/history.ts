import { uniq } from "es-toolkit";

const MASK = "<redacted>";
const MOST_LINES = 30;
const MOST_CHARS = 400;

// A header's or a flag's value goes with it, or the token would stay beside a masked scheme.
const SECRETS: [RegExp, string][] = [
  [/\bsk-[\w-]{16,}/g, MASK],
  [/\bgh[opsur]_[A-Za-z0-9]{16,}/g, MASK],
  [/\bgithub_pat_\w{20,}/g, MASK],
  [/\bglpat-[\w-]{16,}/g, MASK],
  [/\bAIza[\w-]{20,}/g, MASK],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, MASK],
  [/\bAKIA[0-9A-Z]{16}\b/g, MASK],
  [/\beyJ[\w-]{20,}\.[\w-]+\.[\w-]+/g, MASK],
  [/-----BEGIN[^-]*-----/g, MASK],
  [
    /\b([a-z_]\w*(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIALS?|AUTH|DSN)\w*)\s*=\s*("[^"]*"|'[^']*'|\S+)/gi,
    `$1=${MASK}`,
  ],
  [/\b((?:proxy-)?authorization|(?:x-)?api-key)\s*:\s*(?:(?:bearer|basic|token)\s+)?[^"'\s]+/gi, `$1: ${MASK}`],
  [/\bbearer\s+[^"'\s]+/gi, `Bearer ${MASK}`],
  [/(\w+:\/\/)[^\s:@/]+:[^\s@/]+@/g, `$1${MASK}@`],
  [/(-u|--user)\s+\S+:\S+/g, `$1 ${MASK}`],
  [/(--?\w*(?:password|token|secret|api-?key)\w*)[= ]("[^"]*"|'[^']*'|\S+)/gi, `$1 ${MASK}`],
  [/\b[\w+-]{32,}={0,2}/g, MASK],
];

const redacted = (line: string): string => {
  let safe = line;
  for (const [shape, instead] of SECRETS) safe = safe.replace(shape, instead);
  return safe;
};

const isTelling = (line: string): boolean => !!line && line.length <= MOST_CHARS;

const told = (seen: string[]): string[] =>
  uniq(
    seen
      .map((line) => line.trim())
      .filter(isTelling)
      .map(redacted),
  ).slice(-MOST_LINES);

export const SuggestionHistory = { told };
