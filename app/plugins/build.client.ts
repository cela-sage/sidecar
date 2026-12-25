import z from "zod";

const Latest = z.object({ id: z.string(), timestamp: z.number() });

// A restart can bring a newer build, whose server no longer holds the chunks this window still loads lazily.
export default defineNuxtPlugin((nuxtApp) => {
  const { app } = useRuntimeConfig();
  const { run: readLatest } = useAction(api.build.latest);
  useEvents().onReady(async () => {
    const latest = Latest.safeParse(await readLatest(app.buildAssetsDir).catch(() => undefined));
    if (latest.success && latest.data.id !== app.buildId) await nuxtApp.callHook("app:manifest:update", latest.data);
  });
});
