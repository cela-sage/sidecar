import { TeamBoards } from "~~/server/utils/sessions/team-boards";
import type { BoardsRead } from "~~/shared/types/turn";

export default defineEventHandler((): BoardsRead => TeamBoards.all());
