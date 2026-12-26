import type { Helper } from "../../../shared/types/helper.ts";
import { ROLE_NAME } from "../face.ts";

const NAME = ROLE_NAME.OA;

const homeOf = ({ doneAt }: Helper): string => `${NAME} ${doneAt ? "went home" : "was sent home"}`;

/** What stands beside the face of a little one in its card and in its thread. */
export const HelperSays = { NAME, ROOM: "Long jobs", WAITS: `${NAME} waits for you`, homeOf };
