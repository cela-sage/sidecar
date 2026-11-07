# Sidecar repo

**Purpose:** conventions for working in the sidecar: the Nuxt app, its CLI, the Electron shell and the Claude Code mod that ship as one plugin.
**Loads:** when you touch any file under `projects/Cela/sidecar`.
**Never put here:** global behaviour goes to `~/.claude/CLAUDE.md` · code and TS style go to `~/.claude/on-demand/code-style.md` · the modes system goes to the mode plugin's own repo · the Cela product domain goes to `projects/Cela/CLAUDE.md`.

GitHub `cela-sage/sidecar`.

---

## Naming · fires: on every user-facing string and new code

The product, its CLI and its plugin are **the sidecar**, never "Mode". Mode is a separate plugin the sidecar only talks to through `mode forget` when a conversation is removed.

## The app · fires: when code asks where the sidecar runs

The sidecar runs only as the Electron shell in `desktop/` around the Nuxt app, so `window.sidecarShell` is always there and code never branches on a browser. A Web artifact is a real top-level page in a `<webview>`, signed in with imported Chrome cookies.

## Names · fires: when writing a doc or a user-facing string

Nothing in the tree names a client, a ticket, a person or a private path, because every old commit stays readable to anyone given access. What the CLI and the notes call the user comes from `SidecarConfig.user()`.

## Tests · fires: on every change, before writing a test

The sidecar has no tests and no test runner, so never add a test file, a fixture or a runner, even where a style or mode asks for tests. A change is proven by `pnpm typecheck`, `pnpm build` and running it for real.

## Dependencies · fires: when a commit adds or changes a dependency

Work happens on `main` in this checkout, and every agent's `sidecar` CLI runs from it, so a commit that adds or changes a dependency runs `pnpm install --frozen-lockfile` straight after, or the CLI fails with a missing module until it does.

## The mod · fires: when touching `hooks/`, `types/` or `rules/sidecar.md`

`hooks/` is the Claude Code mod, one hooks module in `hooks/register.tsx`, and the repo root is the plugin, so `$.plugin.root` is the checkout and `bin/sidecar` is found from it. A change there is live in the next session.
