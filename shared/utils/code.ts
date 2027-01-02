const PREFIX = "code:";

const of = (project: string): string => `${PREFIX}${project}`;

const projectOf = (key: string): string | undefined => (key.startsWith(PREFIX) ? key.slice(PREFIX.length) : undefined);

/** A project's Code reads files and git the way a conversation does, under a key of its own. */
export const CodeKeys = { of, projectOf };
