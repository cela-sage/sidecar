import { request } from "./request.ts";

export interface IconAsked {
  name: string;
  now?: string;
  signal?: AbortSignal;
  told: string;
}

export const icon = {
  draw: async ({ signal, ...body }: IconAsked): Promise<string> =>
    (await request<{ icon: string }>("/api/icons/draw", { body, method: "POST", ...(signal ? { signal } : {}) })).icon,
};
