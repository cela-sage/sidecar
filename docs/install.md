# Install

You need an Apple silicon Mac and a Pro, Max, Ultra, Team or Enterprise login for Claude Code, which Sidecar installs and signs in on the first open where the Mac has none. Download the newest disk image from [sidecar.madong.me/download](https://sidecar.madong.me/download), open it and double-click Sidecar, which asks to move into Applications and does it by itself. The app is signed with an Apple Development certificate rather than a Developer ID, so the first open is refused, and Open Anyway in System Settings, Privacy & Security, lets it through once.

The first launch is the install. The app links `~/.claude/skills/sidecar` to the plugin inside its bundle, which makes it a Claude Code plugin, writes the command `~/.local/bin/sidecar`, which runs whichever plugin that link points at, and installs the LaunchAgent that keeps its server on localhost up for as long as something needs it, and its first screen is the New project flow. Every later launch checks the same three and repairs what moved, and a link that points at a checkout is left alone. From then on Sidecar downloads its next version by itself and asks for the restart. Dragging a newer app over the old one does the same by hand. Your data stays in `~/.claude/sidecar`, in `sidecar.db` and the document folders beside it. Run `claude` in your first project once to accept its trust prompt, because Claude Code starts no agent in a folder it does not trust.

`disableAllHooks`, or an admin's `allowManagedHooksOnly`, `allowManagedModsOnly` or a marketplace allowlist without `skills-dir`, would stop every delivery after 60 s. On a Team or Enterprise login, or a Mac with managed settings, Claude Code passes over some events of a mod, so what Sidecar needs from those comes from the plain hooks in `hooks/hooks.json`, which run on every login.

## Uninstall

Run `sidecar uninstall` in your own terminal, while the app is still in Applications. `~/.local/bin/sidecar uninstall` is the same command for a shell that does not find `sidecar`. It lists what goes and what stays, then looks through every agent's scratch files for work saved nowhere else, where S skips an agent that takes long, and asks which you want: everything, or everything but the app, which then opens like new. Your Touch ID starts it.

| It removes | It leaves |
| --- | --- |
| The projects in Sidecar, their rules and pages, your profile and the settings, all in `~/.claude/sidecar` | Your project folders, with their code and git history |
| Every agent, with its chats in `~/.claude/projects`, its folder in `~/.claude/jobs` and the programs it left running there | Your own Claude Code conversations and settings |
| The LaunchAgent, the plugin link, the `sidecar` command, the app and what macOS keeps for it in `~/Library` | A checkout of Sidecar, the backups in `~/.claude/sidecar-backups`, and an app that another user of the Mac put in `/Applications` |

An agent's worktree inside your repository goes when it is clean and its commits are on a branch. The command names each one git kept. Ctrl+C stops it between two agents, and running it again goes on from there. The agents' scratch files, which can be millions, move to the Mac's temporary folder and are deleted from there in the background, so your disk goes on emptying for some minutes after the command is done. An agent that runs it is refused.

## Notebooks

The first run of a notebook builds a Python of its own at `~/.claude/sidecar/python`, which takes about a minute and needs the network. Install what a notebook imports with `~/.claude/sidecar/python/bin/pip install`, or point `SIDECAR_PYTHON` at a Python of your own that has `jupyter_server` and `ipykernel`.

## From a checkout

You need Node 24 or newer. Claude Code loads any directory under `~/.claude/skills/` as a plugin, so point that name at a clone and set it up:

```bash
git clone git@github.com:cela-sage/sidecar.git ~/src/sidecar
ln -s ~/src/sidecar ~/.claude/skills/sidecar
cd ~/src/sidecar
pnpm install
pnpm app:install
```

`pnpm app:install` builds the desktop app, installs it at `~/Applications/Sidecar.app`, starts the server and opens the app. From then on the CLI and the server run on the Node the app ships for them, so a Claude Code started outside an nvm shell still reaches them.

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
