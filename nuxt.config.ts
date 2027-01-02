import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import { eventHandler } from "h3";
import tailwindAutoReference from "vite-plugin-vue-tailwind-auto-reference";
import { Desktop } from "./lib/desktop.ts";
import { DesignCheckout } from "./lib/sidecar/design-checkout.ts";
import { Env } from "./lib/env.ts";

const require = createRequire(import.meta.url);
const sqliteVecPlatform = dirname(
  createRequire(require.resolve("sqlite-vec")).resolve(`sqlite-vec-${process.platform}-${process.arch}/vec0.dylib`),
);
// What Node would load of the two hides its imports from the bundler, and what they ship for a bundler doesn't.
const styleReaders = Object.fromEntries(
  ["css", "html"].map((name) => {
    const entry = require.resolve(`vscode-${name}-languageservice`);
    return [`vscode-${name}-languageservice`, entry.replace("/umd/", "/esm/")];
  }),
);
const filesIn = (folder: string, named: RegExp): string[] =>
  readdirSync(folder).flatMap((file) => (named.test(file) ? join(folder, file) : []));
const vuePlugin = require.resolve("@vue/typescript-plugin");
// The types that code is checked against are read as files, so following what the servers load doesn't find them.
const languageFiles = [
  ...filesIn(dirname(require.resolve("typescript")), /^(?:lib\..*\.ts|tsserver\.js|typesMap\.json|watchGuard\.js)$/),
  ...filesIn(join(dirname(createRequire(vuePlugin).resolve("@vue/language-core")), "types"), /\.d\.ts$/),
  join(dirname(require.resolve("typescript-language-server/package.json")), "lib", "cli.mjs"),
  vuePlugin,
];
const design = DesignCheckout.pick(fileURLToPath(new URL(".", import.meta.url)));
if (design.note) console.info(design.note);

export default defineNuxtConfig({
  compatibilityDate: "2026-09-01",
  ssr: false,
  // The log reads them to say where in the code a thing went wrong, once tools/log/module.ts has cut them down.
  sourcemap: { client: "hidden", server: true },
  // Its own port, so a dev server on the usual 3000 never takes it; read it at sidecar.localhost:4747.
  devServer: { port: 4747 },
  // Framed by another site, a page of ours would still run in our origin, with the API.
  routeRules: { "/**": { headers: { "content-security-policy": "frame-ancestors 'self'" } } },
  // <webview> is the desktop shell's real-page host, an Electron element Vue must leave as a native tag.
  vue: { compilerOptions: { isCustomElement: (tag: string) => tag === "webview" } },
  // A release deletes the old build's chunks, so a window on it reloads onto the new one at once, not at its next navigation.
  experimental: { emitRouteChunkError: "automatic-immediate" },
  // Nuxt allows one build per folder, so the gate's pnpm build has its own and never makes a restart's build fail.
  buildDir: Env.build.nuxtDir,
  modules: [
    "@comark/nuxt",
    "@nuxt/eslint",
    "@pinia/nuxt",
    "./modules/store/module",
    "./tools/icons/module",
    "./tools/framed-agent/module",
    "./tools/log/module",
    "./tools/mod/module",
  ],
  imports: {
    dirs: ["composables/*/index.ts", "utils/*/index.ts", "~~/shared/utils/*/index.ts", "~~/shared/types/*/index.ts"],
  },
  pinia: { storesDirs: ["./stores/*.ts", "./stores/*/index.ts"] },
  nitro: {
    alias: styleReaders,
    // The server imports its own code by name, or a name two files export reaches whichever one Nitro scanned last.
    modules: [
      ({ options }) => {
        if (options.imports) options.imports.dirs = [];
      },
    ],
    output: { dir: Env.build.outputDir },
    // The file icons are JetBrains' and some example chats are other people's, and both licences ask to be named wherever those go.
    publicAssets: [
      { baseURL: "licenses/chats", dir: fileURLToPath(new URL("licenses", import.meta.url)) },
      { baseURL: "licenses/ink", dir: fileURLToPath(new URL("node_modules/@cela/design/licenses", import.meta.url)) },
    ],
    // Listed first, so a second server on the live root exits before any sweep starts, and the log hears every other plugin.
    plugins: ["~~/server/plugins/server.ts", "~~/server/plugins/log.ts", "~~/server/plugins/transcripts.ts"],
    experimental: { websocket: true },
    // Ink's avatar puts itself on globalThis and exports nothing, which the bundler reads as unused.
    moduleSideEffects: ["@cela/design/utils/ink-avatar"],
    // Ink ships TypeScript, which the server's bundler leaves alone in a package unless it is told.
    esbuild: { options: { exclude: /node_modules\/(?!.*@cela\/design\/syntax\/)/ } },
    hooks: {
      // The CLI calls these with its own client, and TypeScript gives up on the app's typed $fetch past about 230 routes.
      "types:extend": ({ routes }) => {
        for (const route of Object.keys(routes)) {
          if (route.startsWith("/api/cli/")) Reflect.deleteProperty(routes, route);
        }
      },
      // The prompt names the program asking, so the helper is built under the app's own name, and a missing compiler fails the build.
      compiled: ({ options }) => {
        if (options.dev) return;
        const folder = join(options.output.dir, "native");
        mkdirSync(folder, { recursive: true });
        const source = fileURLToPath(new URL("native/owner-check.swift", import.meta.url));
        execFileSync("swiftc", ["-O", "-o", join(folder, "Sidecar"), source], { stdio: "inherit" });
      },
    },
    // node-pty and sqlite-vec find their native binaries by a computed path, and the search reader and the language servers run beside the server.
    externals: {
      inline: Object.keys(styleReaders),
      traceInclude: [
        ...["pty.node", "spawn-helper"].map((file) =>
          fileURLToPath(
            new URL(`node_modules/node-pty/prebuilds/${process.platform}-${process.arch}/${file}`, import.meta.url),
          ),
        ),
        ...["package.json", "vec0.dylib"].map((file) => join(sqliteVecPlatform, file)),
        fileURLToPath(import.meta.resolve("@huggingface/transformers")),
        ...languageFiles,
      ],
    },
  },
  css: ["~/assets/css/main.css"],
  // Each scoped <style> compiles alone, so it needs an @reference to main.css to @apply the theme.
  vite: {
    // @cela/design loads Monaco workers with ?worker, which Vite 8's dep pre-bundler cannot resolve.
    optimizeDeps: { exclude: ["@cela/design"] },
    plugins: [tailwindAutoReference(["./assets/css/main.css"]), tailwindcss()],
    ...(design.checkout && {
      resolve: { alias: design.checkout.aliases, dedupe: design.checkout.dedupe },
      server: { fs: { allow: [design.folder] } },
    }),
  },
  hooks: {
    // Nitro dev proxies to its worker over a Unix socket, losing the TCP peer, so the outer server signs and forwards it.
    "nitro:init": (nitro) => {
      const secret = Env.server.devPeerSecret;
      if (!nitro.options.dev || !secret) return;
      nitro.options.devHandlers.push({
        route: Desktop.hello.path,
        handler: eventHandler((event) => {
          Reflect.deleteProperty(event.node.req.headers, Desktop.hello.devPeer);
          const { remoteAddress, remotePort } = event.node.req.socket;
          if (!remoteAddress || !remotePort) return;
          const peer = `${remoteAddress}|${remotePort}`;
          const signature = createHmac("sha256", secret).update(peer).digest("base64url");
          event.node.req.headers[Desktop.hello.devPeer] = `${peer}|${signature}`;
        }),
      });
    },
  },
  app: {
    head: {
      title: "Sidecar",
      script: [
        {
          // Stamped before Vue mounts so a window never flashes the other theme first.
          innerHTML: `(function(){try{var t=localStorage.getItem("cela-theme");var l=t==="light"||(t==="auto"&&matchMedia("(prefers-color-scheme: light)").matches);document.documentElement.setAttribute("data-theme",l?"light":"dark");}catch(e){document.documentElement.setAttribute("data-theme","dark");}})();`,
        },
      ],
    },
  },
});
