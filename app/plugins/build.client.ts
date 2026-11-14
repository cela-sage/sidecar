import z from "zod";

const Latest = z.object({ id: z.string(), timestamp: z.number() });

// A restart can bring a newer build, whose server no longer holds the chunks this window still loads lazily.
export default defineNuxtPlugin((nuxtApp) => {
  const { app } = useRuntimeConfig();
  useEvents().onReady(async () => {
    const reply = await $fetch(`${app.buildAssetsDir}builds/latest.json`, { query: { at: Date.now() } }).catch(
      () => undefined,
    );
    const latest = Latest.safeParse(reply);
    if (latest.success && latest.data.id !== app.buildId) await nuxtApp.callHook("app:manifest:update", latest.data);
  });
});
