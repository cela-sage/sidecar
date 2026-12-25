const PREFIX = "ticket:";

const keyOf = (slug: string): string => `${PREFIX}${slug}`;

const slugOf = (key: string): string | undefined => (key.startsWith(PREFIX) ? key.slice(PREFIX.length) : undefined);

/** The key of the chat on a ticket, beside the keys of the conversations. */
export const TicketKey = { keyOf, slugOf };
