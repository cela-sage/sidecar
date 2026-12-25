# Install

You need an Apple silicon Mac and a Pro, Max or Ultra login for Claude Code, which Sidecar installs and signs in on the first open where the Mac has none. Download the newest disk image from [sidecar.madong.me/download](https://sidecar.madong.me/download), open it and drag Sidecar to Applications. The app is signed with an Apple Development certificate rather than a Developer ID, so the first open is refused, and Open Anyway in System Settings, Privacy & Security, lets it through once.

The first launch is the install. The app links `~/.claude/skills/sidecar` to the plugin inside its bundle, which makes it a Claude Code plugin, writes the command `~/.local/bin/sidecar`, which runs whichever plugin that link points at, and installs the LaunchAgent that keeps its server on localhost from every login, and its first screen is the New project flow. Every later launch checks the same three and repairs what moved, so dragging a newer app over the old one is the update, and a link that points at a checkout is left alone. Your data stays in `~/.claude/sidecar`, in `sidecar.db` and the document folders beside it. Run `claude` in your first project once to accept its trust prompt, because Claude Code starts no agent in a folder it does not trust.

`disableAllHooks` in a project's settings, or in yours while [your global Claude config](what-claude-is-told.md) is let in, or an admin's `allowManagedHooksOnly`, `allowManagedModsOnly` or a marketplace allowlist without `skills-dir`, would stop every delivery after 60 s. On a Team or Enterprise login the mod's own hooks are skipped too, so a permission prompt shows no card and has to be answered by attaching.

`pnpm app:dmg` builds that image into `desktop/out/Sidecar.dmg`, compressed with LZMA: the app with the server's build, the plugin's files, and the CLI and the versions script bundled in place, since the bundle carries no `node_modules`.

`pnpm release` ships the commit at HEAD in one command. It stops before building when that commit is not on GitHub's `main`, when its version, the one in `package.json`, already has a GitHub release, or when the keychain holds no Apple signing identity. Then it builds the disk image in a copy of that commit, as a restart does, checks that the app is signed by the team the server pins, publishes the image to [sidecar.madong.me/download](https://sidecar.madong.me/download) through the `pnpm release` of a fresh clone of the landing repo, and makes the GitHub release `v<version>` with `Sidecar.dmg` attached. It needs `gh` signed in, and wrangler signed in to the Cloudflare account that holds the site. Right after cloning the landing repo it asks wrangler for the bucket behind /download, so a missing login opens wrangler's sign-in in the browser, and any other failure stops it in seconds rather than after the build. Only a disk image past the 315 MB that Cloudflare's API takes also needs the three R2 keys the landing repo's README names under Downloads and updates. Each step prints one line, and a step's own output, such as the build's, scrolls in a few lines and prints in full only when it fails. Each upload, to Cloudflare and then to GitHub, shows a live bar with the share sent, the speed and the time left, and a broken connection tries the file again, up to three tries. The GitHub release stays a draft until `Sidecar.dmg` is up.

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
