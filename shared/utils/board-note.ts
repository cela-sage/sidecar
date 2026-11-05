const HEAD = "The user set these on your task board from the sidecar: ";

const format = (list: string): string =>
  `${HEAD}${list}. Their mark stands, so don't change it back unless they ask. This needs no reply.`;

const isNote = (text: string): boolean => text.startsWith(HEAD);

export const BoardNote = { format, isNote };
