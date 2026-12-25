import type { BoardsRead, BoardStatus } from "~~/shared/types/board";
import { request, route } from "./request.ts";

export interface BoardMark {
  id: string;
  key: string;
  status: BoardStatus;
}

export const board = {
  list: (): Promise<BoardsRead> => request("/api/boards"),
  mark: ({ id, key, status }: BoardMark): Promise<void> =>
    request(route`/api/sessions/${key}/board/${id}`, { body: { status }, method: "POST" }),
};
