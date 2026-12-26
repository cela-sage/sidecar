const PREFIX = "unsaid:";

const isUnsaid = (key: string): boolean => key.startsWith(PREFIX);

const keyOf = (project = ""): string => `${PREFIX}${project}`;

/** The key of a chat before its first message, which is what starts its conversation, so its draft is kept under whose chat it is. */
export const Unsaid = { is: isUnsaid, keyOf };
