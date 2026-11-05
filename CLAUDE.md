# Sidecar repo

**Purpose:** conventions for working in the sidecar: the Nuxt app, its CLI, the Electron shell and the Claude Code mod that ship as one plugin.
**Loads:** when you touch any file under `projects/Cela/sidecar`.
**Never put here:** global behaviour goes to `~/.claude/CLAUDE.md` · code and TS style go to `~/.claude/rules/code-style.md` · the modes system goes to the mode plugin's own repo · the Cela product domain goes to `projects/Cela/CLAUDE.md`.

GitHub `cela-sage/sidecar`.

---

## Naming · fires: on every user-facing string and new code

The product, its CLI and its plugin are **the sidecar**, never "Mode". Mode is a separate plugin the sidecar only talks to through `mode forget` when a conversation is removed.

## The two surfaces · fires: when the sidecar's desktop-versus-web behaviour matters

A Web artifact renders one of two ways, and which one is the surface chosen in `sidecar setup`, stored in `~/.claude/sidecar/config.json` as `{ surface: "desktop" | "web" }`:

- **desktop** is the Electron shell in `desktop/`, where a Web artifact is a real top-level Chromium page signed in with imported Chrome cookies, heavier because it is a separate Chromium but with no framing refusals.
- **web** is a tab in Chrome against the sidecar, where a Web artifact is framed through the rewriting proxy, light but broken on framing-hostile sites.

The running app knows which it is through `window.sidecarShell`, injected by the desktop shell's preload and absent in a plain browser. The user agent cannot be used, because the shell strips its Electron token on purpose so framed pages see plain Chrome.

## Live tests · fires: before a test stops, starts or points a server

The shared server on 4747 is where the user works and what every agent's page and CLI talk to, so a test never restarts it, never posts to its `/api/follow`, which moves their window, and never runs `sidecar task` without `SIDECAR_URL`, which with no session writes as the user there. A release restarts it once. `tools/render-check/isolated-server.ts` runs a checkout's build on a free port with its own config folder, a fake `claude` and a fake Terminal. In your own worktree, `pnpm build && pnpm check:restart` and `pnpm check:windows` drive it in headless Chrome, `pnpm check:origin` tries the API from a foreign page and a framed one, `pnpm check:dock` proves the dock's three tools and how a run ends, and `pnpm check:restart:cli` runs the real `sidecar restart` against a fake `launchctl`. `pnpm check:lifecycle` proves a clear, a stop or a wake through real `claude` conversations on that server, with a stub Messages API, no login and no tokens. `pnpm check:dialog` proves the same way that a command's screen opens in the dock. `pnpm check:sheet` draws a live page, the sheet and a comment picked on a live page, an `.html`, a nested frame and a `.md`, and `pnpm check:door` the ask door. `pnpm check:idle` reads the main thread and the heap of a quiet page with a large tree. `pnpm check:leaks` proves a check leaves nothing running, and no test runs `claude daemon stop --any`, which ends every agent. A test that runs a real `/model` uses its own `CLAUDE_CONFIG_DIR`, as `isolated-server.ts` does, because `/model` writes the real `settings.json`. A fresh folder is not logged in, so that session needs its own credentials or a stub API before it has a reply, and Claude Code's switch confirm only opens once it has one.

## Names · fires: when writing a test, a fixture, a doc or a user-facing string

Nothing in the tree names a client, a ticket, a person or a private path, because every old commit stays readable to anyone given access. A fixture uses invented text and never a pasted message, which is how real review text got in once. What the CLI and the notes call the user comes from `SidecarConfig.user()`. `pnpm check:names` scans every tracked file and fails on any hit, and the owner's name is allowed only in `LICENSE` and `plugin.json`.

## Releases · fires: when a release adds or changes a dependency

A release that adds a dependency runs `git merge --ff-only <branch> && pnpm install --frozen-lockfile` as one command in the shared checkout, because every agent's `sidecar` CLI runs from it and fails with a missing module from the fast-forward until the install lands.

## The mod · fires: when touching `hooks/`, `types/` or `rules/sidecar.md`

`hooks/` is the Claude Code mod, one hooks module in `hooks/register.tsx`, and the repo root is the plugin, so `$.plugin.root` is the checkout and `bin/sidecar` is found from it. A change there is live in the next session, and `pnpm test:mod` validates and tests it.
