import { TeamBoards } from "~~/server/utils/team/board";
import type { BoardsRead } from "~~/shared/types/board";

export default defineEventHandler((): BoardsRead => TeamBoards.all());
