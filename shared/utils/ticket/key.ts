const PREFIX = "ticket:";

const keyOf = (slug: string): string => `${PREFIX}${slug}`;

const slugOf = (key: string): string | undefined => (key.startsWith(PREFIX) ? key.slice(PREFIX.length) : undefined);

export const TicketKey = { keyOf, slugOf };
