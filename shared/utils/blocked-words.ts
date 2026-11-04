const OPENING = 'Permission granted for this exact command only, as one whole string: "';
const CLOSING =
  '". This does not approve any other command, any part of this one, or running it with added options such as turning off the sandbox, extra network access, or running in the background. You may now retry this exact command if you would like.';

// The terminal's own words for an approval, which auto mode's classifier reads in the transcript as it reads the terminal's.
const grant = (command: string): string => `${OPENING}${command}${CLOSING}`;

const commandOf = (row: string): string | undefined =>
  row.startsWith(OPENING) && row.endsWith(CLOSING) ? row.slice(OPENING.length, -CLOSING.length) : undefined;

const told = (command: string): string =>
  `Told Claude it may retry ${command}. Auto mode checks it again; this adds no rule.`;

export const BlockedWords = { commandOf, grant, told };
