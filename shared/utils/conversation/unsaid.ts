const PREFIX = "unsaid:";

const isUnsaid = (key: string): boolean => key.startsWith(PREFIX);

const keyOf = (project = ""): string => `${PREFIX}${project}`;

const projectOf = (key: string): string | undefined => key.slice(PREFIX.length) || undefined;

export const Unsaid = { is: isUnsaid, keyOf, projectOf };
