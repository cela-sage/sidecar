# Develop

The app is `pnpm dev`, `pnpm typecheck` and `pnpm build`. Its look is `@cela/design`, Ink, imported by name, with the few pieces Sidecar adds on top listed in the
Design section of `CLAUDE.md`. The mod is one hooks module,
`hooks/register.tsx`, with one file or folder per domain beside it
(`pick.ts`, `usage.ts`, `conversation/`, `question/`, `model/`).

`pnpm check:dead` runs knip in about two seconds and fails on a file, an export or a dependency nothing reaches. A file that
only a glob, a spawn or a read by name reaches needs an entry in `knip.jsonc`, because knip cannot follow those.

Each conversation's version history is a git repo in `~/.claude/sidecar/versions/<key>/tree`, made with an empty
template and `gc.auto` at 256, so git packs it by itself once a few hundred loose objects pile up.

## Back up and restore

`pnpm backup` copies the whole of Sidecar into a folder of its own in `~/.claude/sidecar-backups`, and `pnpm restore` puts one back. They work
from a checkout only, on the data of the Sidecar you use. Both leave your repositories alone.

A backup holds:

- `~/.claude/sidecar`, so every project, domain, team, rule, channel, ticket, page, comment, upload and setting. The log stays out, and so does what
  Sidecar makes again by itself, such as the search model and Jupyter.
- each agent's conversation, and the small record in `~/.claude/jobs` that lets Claude Code wake it.
- git work in an agent's scratch folder that is saved nowhere else, without its `node_modules`. The rest of the scratch folders stays out.

It runs beside a working Sidecar. An agent that is awake can lose the last thing it said, and the command tells you when one was. On APFS every
file is a clone, so a backup takes space only as the files change or go.

`pnpm restore` lists the backups, and `pnpm restore <name>` takes one without asking. It refuses while Sidecar is open or an agent is awake, so quit
with ⌘Q and Stop all and quit first. It stops the server, checks the backup, backs up what is there now, swaps the two and starts the server
again. Nothing is merged: projects made since the backup go into that second backup, which brings them back the same way. The agents come
back asleep.

What a restore does not bring back:

- the rest of the scratch folders, such as builds and clones whose work is pushed. One that is still on disk stays as it is.
- a worktree Sidecar removed since. Its agent wakes in the repository, where the branch still is unless `main` has its work.
- a change to your Claude Code settings.

`sidecar uninstall` leaves the backups. To delete one, delete its folder.
