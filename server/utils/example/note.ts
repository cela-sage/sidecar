import type { ExampleChat } from "./types.ts";

const lineOf = ({ reaction, reply, said }: ExampleChat): string =>
  [`- "${said}" →`, reaction, reply && `"${reply}"`].filter(Boolean).join(" ");

/** What an agent reads beside the user's text, which the chat never shows. */
export const noteOf = (chats: ExampleChat[]): string =>
  [
    "Sidecar adds this, and nobody in this chat said it. How other people text in a moment like this one:",
    ...chats.map(lineOf),
    "Take how short and how warm they are, in your own voice, and never their words or their facts.",
  ].join("\n");
