import type { Delivery } from "../types/conversation/status.ts";
import type { FastModelReply, FastModelRequest, ModelList } from "../types/models.ts";
import { request, route } from "./request.ts";

export const model = {
  fast: (body: FastModelRequest, signal?: AbortSignal): Promise<FastModelReply> =>
    request("/api/models/fast", { body, method: "POST", ...filled({ signal }) }),
  list: (): Promise<ModelList> => request("/api/models"),
  effort: (key: string, effort: string): Promise<Delivery> =>
    request(route`/api/sessions/${key}/effort`, { body: { effort }, method: "POST" }),
  pick: (key: string, name: string): Promise<Delivery> =>
    request(route`/api/sessions/${key}/model`, { body: { model: name }, method: "POST" }),
};
