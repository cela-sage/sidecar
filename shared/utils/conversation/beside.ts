export interface Beside {
  of: string;
  came: string;
}

const headOf = (of: string): string =>
  `What came of ${of}. It is output that Sidecar adds, and not the user's words:\n\n`;

const textOf = ({ came, of }: Beside): string => `${headOf(of)}${came}`;

const cameOf = ({ of, text }: { of: string; text: string }): string | undefined =>
  text.startsWith(headOf(of)) ? text.slice(headOf(of).length) : undefined;

/** Sidecar's note beside a message of the user's, which holds what nobody typed. */
export const BesideNote = { cameOf, textOf };
