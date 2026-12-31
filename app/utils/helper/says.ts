import type { Helper } from "../../../shared/types/helper.ts";
import { ROLE_NAME } from "../face.ts";

const NAME = ROLE_NAME.OA;

const homeOf = ({ doneAt }: Helper): string => `${NAME} ${doneAt ? "went home" : "was sent home"}`;

export const HelperSays = {
  ASK: `Ask ${NAME} about it`,
  NAME,
  ROOM: "Long jobs",
  WAITS: `${NAME} waits for you`,
  homeOf,
};
