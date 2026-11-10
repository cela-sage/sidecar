import { TeamBoards } from "~~/server/utils/sessions/team-boards";
import type { TeamBoard } from "~~/shared/types/turn";

export default defineEventHandler((): Record<string, TeamBoard> => TeamBoards.all());
