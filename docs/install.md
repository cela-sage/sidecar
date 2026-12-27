# Install

You need an Apple silicon Mac and a Pro, Max, Ultra, Team or Enterprise login for Claude Code, which Sidecar installs and signs in on the first open where the Mac has none. Download the newest disk image from [sidecar.madong.me/download](https://sidecar.madong.me/download), open it and double-click Sidecar, which asks to move into Applications and does it by itself. The app is signed with an Apple Development certificate rather than a Developer ID, so the first open is refused, and Open Anyway in System Settings, Privacy & Security, lets it through once.

The first launch is the install. The app links `~/.claude/skills/sidecar` to the plugin inside its bundle, which makes it a Claude Code plugin, writes the command `~/.local/bin/sidecar`, which runs whichever plugin that link points at, and installs the LaunchAgent that keeps its server on localhost up for as long as [something needs it](desktop-app.md), and its first screen is the New project flow. Every later launch checks the same three and repairs what moved, and a link that points at a checkout is left alone. From then on Sidecar downloads its next version by itself and asks for the restart, and [The desktop app](desktop-app.md#updates) says how it replaces itself. Dragging a newer app over the old one does the same by hand. Your data stays in `~/.claude/sidecar`, in `sidecar.db` and the document folders beside it. Run `claude` in your first project once to accept its trust prompt, because Claude Code starts no agent in a folder it does not trust.

`disableAllHooks`, or an admin's `allowManagedHooksOnly`, `allowManagedModsOnly` or a marketplace allowlist without `skills-dir`, would stop every delivery after 60 s. On a Team or Enterprise login, or a Mac with managed settings, Claude Code passes over some events of a mod, so what Sidecar needs from those comes from the plain hooks in `hooks/hooks.json`, which run on every login.

`pnpm app:dmg` builds that image into `desktop/out/Sidecar.dmg`, compressed with LZMA, with the picture and the Finder layout of `desktop/disk/`: the app with the server's build, the plugin's files, and the CLI and the versions script bundled in place, since the bundle carries no `node_modules`.

`pnpm release` ships the commit at HEAD in one command. It stops before building when that commit is not on GitHub's `main`, when its version, the one in `package.json`, already has a GitHub release, or when the keychain holds no Apple identity of the newest team in `lib/signers.json`. Then it builds the disk image and the update's zip in a copy of that commit, as a restart does, checks that the app is signed by that team, publishes the image to [sidecar.madong.me/download](https://sidecar.madong.me/download) and the zip to the installed apps through the `pnpm release` of a fresh clone of the landing repo, and makes the GitHub release `v<version>` with `Sidecar.dmg` attached. It needs `gh` signed in, and wrangler signed in to the Cloudflare account that holds the site. Right after cloning the landing repo it asks wrangler for the bucket behind /download, so a missing login opens wrangler's sign-in in the browser, and any other failure stops it in seconds rather than after the build. Only a file past the 315 MB that Cloudflare's API takes also needs the three R2 keys the landing repo's README names under Downloads and updates. Each step prints one line, and a step's own output, such as the build's, scrolls in a few lines and prints in full only when it fails. Each upload, to Cloudflare and then to GitHub, shows a live bar with the share sent, the speed and the time left, and a broken connection tries the file again, up to three tries. The GitHub release stays a draft until `Sidecar.dmg` is up.

## Uninstall

Run `sidecar uninstall` in your own terminal, while the app is still in Applications. `~/.local/bin/sidecar uninstall` is the same command for a shell that does not find `sidecar`. It lists what goes and what stays, then looks through every agent's scratch files for work saved nowhere else, where S skips an agent that takes long, and asks which you want: everything, or everything but the app, which then opens like new. Your Touch ID starts it.

| It removes | It leaves |
| --- | --- |
| The projects in Sidecar, their rules and pages, your profile and the settings, all in `~/.claude/sidecar` | Your project folders, with their code and git history |
| Every agent, with its chats in `~/.claude/projects`, its folder in `~/.claude/jobs` and the programs it left running there | Your own Claude Code conversations and settings |
| The LaunchAgent, the plugin link, the `sidecar` command, the app and what macOS keeps for it in `~/Library` | A checkout of Sidecar, the backups in `~/.claude/sidecar-backups`, and an app that another user of the Mac put in `/Applications` |

An agent's worktree inside your repository goes when it is clean and its commits are on a branch. The command names each one git kept. Ctrl+C stops it between two agents, and running it again goes on from there. The agents' scratch files, which can be millions, move to the Mac's temporary folder and are deleted from there in the background, so your disk goes on emptying for some minutes after the command is done. An agent that runs it is refused.

## Signing with a paid Apple account

Today's releases are signed with an Apple Development certificate, which a free Apple account gives. The paid Apple Developer Program adds a Developer ID certificate, whose apps Apple notarizes, so they open with no Open Anyway. Make one in Xcode, Settings, Accounts, Manage Certificates, + Developer ID Application, keep the old certificate in the keychain, and run `pnpm release` as always. It finds the new certificate by itself and:

1. asks whether Sidecar is signed with it from now on,
2. adds its team to `lib/signers.json`, the list of teams Sidecar trusts with the newest last, and pushes that commit to `main`,
3. asks in the terminal for the Apple login that notarizes, and keeps it in the keychain,
4. builds, notarizes and publishes the release as always, and gives the apps already installed the same version signed by the old certificate.

That last build is the bridge. macOS lets an app take only an update its own signature allows, and the installed apps allow the old team alone, so this one is still signed by the old team and allows both. From the release after it they follow the new one, and nobody downloads anything by hand. When the old certificate is gone, the release says so and stops, unless you accept that everyone downloads that version by hand once. macOS may ask for its privacy permissions again after the switch, since they belong to the signature.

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
