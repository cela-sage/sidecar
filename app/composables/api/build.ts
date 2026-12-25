import { request } from "./request.ts";

export const build = {
  latest: (): Promise<unknown> => {
    const { buildAssetsDir } = useRuntimeConfig().app;
    return request(`${buildAssetsDir}builds/latest.json`, { query: { at: Date.now() } });
  },
};
