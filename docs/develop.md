# Develop

The app is `pnpm dev`, `pnpm typecheck` and `pnpm build`. Its look is `@cela/design`, Ink, imported by name, with the few pieces Sidecar adds on top listed in the
Design section of `CLAUDE.md`. The mod is one hooks module,
`hooks/register.tsx`, with the review logic in `hooks/review/` and one file per other domain beside it
(`pick.ts`, `delivery.ts`, `asks.ts`, `effort.ts`, `report-usage.ts`).

`pnpm check:dead` runs knip in about two seconds and fails on a file, an export or a dependency nothing reaches. A file that
only a glob, a spawn or a read by name reaches needs an entry in `knip.jsonc`, because knip cannot follow those.

Each conversation's version history is a git repo in `~/.claude/sidecar/versions/<key>/tree`, made with an empty
template and `gc.auto` at 256, so git packs it by itself once a few hundred loose objects pile up. A store made
before 0.122.3 still holds its loose objects and git's sample hooks, and
`node tools/migrations/pack-version-stores.ts` packs every one of them once. It runs fsck on a store before it
touches it and again after, compares the commit count, HEAD, object count and how many of the hashes in its
`index.json` the store still holds, leaves a store that fails alone and exits 1. `--dry` shows the plan and `--home` points it at another Sidecar folder.

Removing a conversation in Sidecar also runs `mode forget` when the Mode
plugin is installed, found through `~/.claude/mode/plugin-root`, so mode's share of it goes too.
