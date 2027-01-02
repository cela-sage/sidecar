import type { ExampleChat } from "./types.ts";

const lineOf = ({ reaction, reply, said }: ExampleChat): string =>
  [`- "${said}" →`, reaction, reply && `"${reply}"`].filter(Boolean).join(" ");

/** What an agent reads beside the user's text, which the chat never shows. */
export const noteOf = (chats: ExampleChat[]): string =>
  [
    "Sidecar adds this, and nobody in this chat said it. It shows how people write to each other, not what to answer:",
    ...chats.map(lineOf),
    "Write as short, loose and warm as they do, in your own voice, and leave out nothing the user needs. Their words and their facts stay theirs.",
  ].join("\n");
