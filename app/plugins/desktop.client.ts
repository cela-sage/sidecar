const READS = new Set(["GET", "HEAD", "OPTIONS"]);

// The app's token goes stale when the server restarts, so a write refused with 401 goes once more, after the app's new hello.
export default defineNuxtPlugin(() => {
  globalThis.$fetch = globalThis.$fetch.create({
    onRequest: ({ options }) => {
      if (READS.has((options.method ?? "GET").toUpperCase())) return;
      options.retry = 1;
      options.retryStatusCodes = [401];
    },
  });
});
