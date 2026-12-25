import type { Delivery } from "~~/shared/types/conversation/status";
import type { FastModelReply, FastModelRequest, ModelList } from "~~/shared/types/models";
import { request, route } from "./request.ts";

export const model = {
  fast: (body: FastModelRequest, signal?: AbortSignal): Promise<FastModelReply> =>
    request("/api/models/fast", { body, method: "POST", ...(signal ? { signal } : {}) }),
  list: (): Promise<ModelList> => request("/api/models"),
  pick: (key: string, name: string): Promise<Delivery> =>
    request(route`/api/sessions/${key}/model`, { body: { model: name }, method: "POST" }),
};
