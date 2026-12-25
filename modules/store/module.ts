import { addVitePlugin, createResolver, defineNuxtModule } from "@nuxt/kit";
import { injectStoreId } from "./inject-id.ts";

// Nuxt scans only the top level of utils, so this folder registers its own defineStore in Pinia's place, and defineStores beside it.
export default defineNuxtModule({
  meta: { name: "define-store" },
  setup(_options, nuxt) {
    const { resolve } = createResolver(import.meta.url);

    nuxt.hook("imports:extend", (imports) => {
      const pinia = imports.findIndex((entry) => entry.name === "defineStore" && entry.from.includes("@pinia/nuxt"));
      if (pinia !== -1)
        imports.splice(
          pinia,
          1,
          ...["defineStore", "defineStores"].map((name) => ({ name, from: resolve("./define.ts") })),
        );
    });

    addVitePlugin({
      enforce: "pre",
      name: "define-store:id",
      transform(code, file) {
        if (!file.includes("/app/stores/")) return;
        const next = injectStoreId(code, file);
        if (next !== code) return { code: next, map: null }; // external contract: Rollup reads null as "keep the source map"
      },
    });
  },
});
