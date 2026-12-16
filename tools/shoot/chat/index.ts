import { composer } from "./composer.ts";
import { conversation } from "./conversation.ts";
import { editor } from "./editor.ts";
import { reader } from "./reader.ts";

export const chat = [conversation, composer, reader, editor];
