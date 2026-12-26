const PREFIX = "unsaid:";

const isUnsaid = (key: string): boolean => key.startsWith(PREFIX);

const keyOf = (project = ""): string => `${PREFIX}${project}`;

const projectOf = (key: string): string | undefined => key.slice(PREFIX.length) || undefined;

/** The key of a chat before its first message, which is what starts its conversation, so its draft and what Sidecar says there are kept under whose chat it is. */
export const Unsaid = { is: isUnsaid, keyOf, projectOf };
