# The CLI

`bin/sidecar` runs the CLI in `cli/` on the Node the app ships for its server. Agents reach Sidecar through it, and it reaches the server over HTTP, kicking the LaunchAgent once when the server does not answer. Every `/api/cli` call carries the secret in `~/.claude/sidecar/cli-secret`, a file only the user reads that the first caller makes, because the server refuses any `/api/cli` call without it, so a page on Sidecar's own origin cannot act as the user. Run by an agent, it reads the session's id from `CLAUDE_CODE_SESSION_ID` and sends it as `x-sidecar-session`, and the server refuses a call from a session that is no agent of Sidecar's. With no session it is your own terminal:

```sh
sidecar             # print every command
sidecar comments <slug>  # a page's threads; --reply <n> "..." answers one, --resolve <n> "..." closes it
sidecar check <slug|path>  # run a page in headless Chrome and print its script, console and request failures
sidecar task new "<title>" [--domain <project-domain>]  # a new task, printing its slug; a Domain Lead's lands in its own domain's backlog, --domain in that domain's, and any other in the domain the router picks among the domains of the project whose folder holds the shell, or of every project from a folder none holds, unassigned only when it cannot tell
sidecar task <slug> [verb]  # a task's lane: state, assign, escalate, hire, judge, decide, done; bare prints where it stands
sidecar domain new "<name>" --project <key> --scope <file|-> [--note "<line>"]  # open a domain and its channel, #<project>-<domain>, with its scope as its rule; rename, emoji, icon and draw too, yours or your project's lead's
sidecar domain color <project>-<domain> <color>  # give everyone in a domain another of the twelve colors, and the domain that had it takes the old one
sidecar domain wear <project>-<domain> "<plant>"  # have Claude draw the plant that the domain's lead is, such as "a cherry tree"
sidecar domain list --project <key>  # each domain and team with its seats and the Owns line of its saved scope, or no scope yet while it has none
sidecar domain dismiss <project-domain>... --reason "<why>" [--project <key>]  # ask you on one Touch ID to remove domains with their teams and everyone in them, and archive them and their channels; a team moved to another domain first stays; a Project Lead's on its own project, and yours at once with no reason
sidecar team new "<name>" --domain <d> --scope <file|-> [--project <key>]  # rename and move too; a Domain Lead's in its own project and a Project Lead's in its own, each a yes or no raised in the domain's channel that lands on your ✅; new is refused without a scope that holds **Owns:** and **Leaves to others:**, shown under the question and written as the team's rule under "# <name>"
sidecar team dismiss <slug>... --reason "<why>" [--project <key>]  # ask you on one Touch ID to remove teams' Accountable Leads and Individual Contributors and archive them; a Project Lead's on its own project and a Domain Lead's on its own domain, and yours at once with no reason
sidecar agent dismiss <@name|key>... --reason "<why>" [--project <key>]  # ask you on one Touch ID to remove conversations; a Project Lead's on its own project, a Domain Lead's in its own domain, an Accountable Lead's on its own team's Individual Contributors, and yours at once with no reason
sidecar agent offline|stop|resume|restart <@name|key> [--reason "<why>"] [--project <key>]  # a seated agent's ask to press that button of the page, which runs on your Touch ID naming the agent, the act, the conversation and its reason and waits for it; a no refuses that act on that conversation from that agent for 5 minutes with no prompt, or until you write to it, and your own terminal is pointed to the page
sidecar agent respawn <@name|key> --reason "<why>" [--model <m>] [--effort <e>] [--project <key>]  # a Domain Lead's ask to start an Individual Contributor of its own domain fresh on your Touch ID, on --model and --effort over what it started on; refused for any other caller or target and while the member works on a turn, checked again after your touch; yours at once from your own terminal, with no reason
sidecar agent tier <@name|key> [--model <m>] [--effort <e>] [--reason "<why>"] [--project <key>]  # a Project Lead's ask to change the model, the effort or both that an online conversation of its own project runs on, in place on your Touch ID, so it keeps its context and takes them from its next turn; refused with neither flag and for a model that is not an id or alias; an Accountable Lead turns the effort of its own team's Individual Contributors, and a Domain Lead of its domain's, to low, medium or high with no Touch ID, until its report is confirmed
sidecar agent clean <@name|key>... [--reason "<why>"] [--project <key>]  # a Project Lead's ask to delete what sleeping agents of its own project left in their scratch folders, on one Touch ID for all, and to have their worktrees removed; the agents, their chats and any folder with work saved nowhere else stay, and the answer names those folders; refused while one is awake or a program runs in its folder; yours at once from your own terminal
sidecar agent wrap [<@name|key>...] [--resume] [--project <key>]  # ask agents at work, or everyone at work where none is named, to finish the step they are on and save it, after which Sidecar puts them to sleep; --resume wakes them when the plan's limit starts again; yours, Chief of Staff's, and a Project Lead's in its own project, when you want it
sidecar relay [<key|name> "<text>"]  # list the live agents or message one; --project <key> "<text>" lands an ask on that project's Project Lead, who starts with it when nobody leads it yet; --domain <project-domain> "<text>" lands an ask on that domain's Domain Lead; --new "<text>" --team s|--domain <project-domain>|--ticket s [--agent a] [--cwd d] [--raised] starts one seated there, which names itself, refusing an Accountable Lead or Individual Contributor outside a team, a Domain Lead off a domain, a QA agent outside its domain's QA team and a Domain Lead's Individual Contributor, on the raised seat with --raised
sidecar helper [start "<title>" "<brief>" | done ["<result>"] | home <post>]  # the little ones of Chief of Staff or a Project Lead: alone it lists them with their threads; start gives one long job to a new one and prints the thread to attach to a message; done is the little one's own word that its result is in the thread; home sends the one on that post home whatever became of its job and deletes its conversation, for whoever started it alone
sidecar wait [<event> <what> | --run "<command>" | stop <id>]  # have Sidecar wait for this agent and tell it once it is over, which wakes it if it sleeps: pull.merged, pull.closed and pull.checked take a pull request as owner/repo#64, ticket.done a ticket and agent.done an agent; --run starts a long command in the agent's folder, which the chat shows with its output and Stop, and brings back what it printed and its exit code; alone it lists what waits
sidecar probe -- <command> [args...]  # run a check in a throwaway folder under ~/.claude/sidecar/probes, which owns every conversation the check starts, then remove them and the folder, whatever the exit
sidecar brief [--since <yyyy-mm-dd>] [--json]  # one card per project, or for a Project Lead its own project's card and the unassigned tickets: purpose, accountables, workstreams, what waits on you, your decisions, a digest of each channel since its project's lead last read it
sidecar seat [<key>] [--team s|--domain <project-domain>|--ticket s] [--agent a]  # print where an agent sits, or move it, which only you, its Domain Lead inside the domain or its Project Lead inside the project may
sidecar title "<name>"  # name this conversation; the name says nothing about where it sits
sidecar settings [<name> [<value>]]  # your settings and what each takes, or change one, which the open window follows at once; yours, and Chief of Staff's when you ask
sidecar run <project> [add|remove]  # a project's run configurations, and the ones written for it
sidecar rule <project> [--domain d | --team t] [--from <file|-> | --from-folders]  # read or write a rule of the store; --from-folders has Opus xhigh write a project's that has none from its folders' CLAUDE.md files
sidecar remember ["<line>" --as fact|lesson|commitment --source "<where>"]  # an agent's own memory, loaded into every session of it: print it numbered, or add a dated, sourced line, refused past 6,000 characters with nothing written
sidecar forget <n> --reason "<why>"  # take line n out of your memory, and your history keeps the line and the reason
sidecar soul [<key>] --from <file|->  # write this conversation's personality, or the one at <key>, on its person record; past 2,000 characters it is refused and nothing is written, and within them the history keeps the old text and you get one notice holding both
sidecar profile [propose "<line>" --source "<where>" [--in <slug>] | drop <n> --reason "<why>"]  # your profile, loaded into every agent: print it numbered, or from an agent ask you yes or no in its channel, or the one --in names, to add an Always, Never or Prefer line, which lands on your ✅ and is refused past 4,000 characters with nothing posted; from your own terminal, with no session, a line lands at once and drop takes line n out, and the profile's history keeps each line added and each line dropped with its reason
sidecar project new  # open New project in the window; yours, and Chief of Staff's when you ask
sidecar project onboard <key> [--told "<the user's words>"]  # onboard a project again, keeping what it has; an agent needs --told
sidecar project rename|tag|icon|image|color <key> <value>  # change a project's name, tag or face, or the color its Project Lead wears, as auto for the logo's, #rrggbb or one of the twelve; yours, or Chief of Staff's and its own Project Lead's when you ask
sidecar project draw <key> "<what it shows>"  # have Claude draw the project an icon of its own in Ink's style, or change the one it drew
sidecar project folder <key> [--add|--remove <path>]  # add or remove one of a project's folders, which keeps at least one; with both, the new one takes the old one's place, for a folder that was renamed or moved; with no path, open the folder picker in the window
sidecar project remove <key> --reason "<why>"  # ask you to remove a project on one Touch ID, which opens at once: its conversations stop, its lanes and rules go to the trash, its folders stay
sidecar uninstall  # remove Sidecar from this Mac, or everything but the app, after a list of what goes and your Touch ID; only yours, in your own terminal
sidecar search "<words>" [in:#channel] [from:@name] [--json]  # agents, channels and threads, by their words and what they mean; --rebuild refills the index
```

Working on Sidecar from a checkout, the server and the app have their own scripts:

```sh
pnpm server:status   # whether it is up or only slow to answer, where, whether launchd runs it in your login session, and whether the fingerprint prompt can ask
pnpm server:start    # build it, then hand it to launchd in your login session, waiting until it answers
pnpm server:stop     # wherever it was started from, a terminal's pnpm dev included, and keep it down
pnpm server:restart  # build beside the running one, then swap them, which is how a change to Sidecar goes live
pnpm app:install     # build the desktop app from this checkout, install it and open it
pnpm try [17|branch] # open a pull request, a branch or this checkout as a second Sidecar, empty or with --chats made-up ones in it
pnpm release         # build the commit at HEAD into a signed disk image and publish it to /download and GitHub Releases
```

It runs from a production build in `.output`, because `nuxt dev` holds about 2.5 GB more for its
bundler, so an edit to Sidecar shows up only after `pnpm server:restart`. To work on it with hot
reload, run `pnpm server:stop` and then `pnpm dev`, and `pnpm server:restart` brings the build back. A restart builds the
commit at HEAD and never the working tree, so a file modified or untracked in the checkout never goes live: it copies that
commit with `git archive` into `~/.claude/sidecar/head-build` beside the checkout's `node_modules`, prints
`building 460004d8 feat(dock): …, the commit at HEAD`, and removes the copy after. It builds into
`.output-next` while the old server keeps running, and only then stops it and swaps the folders, so the page is covered
for a second or two and a failed build changes nothing, with its log at `~/.claude/sidecar/build.log`. A build that
crashes at boot and does not answer within 30 seconds is swapped back, the old server starts, and the restart exits 1.
Two restarts never build at once: the second waits, then says `waited 12 s for another sidecar restart`, and gives up after 5 minutes.
Every build of a checkout reads `.nuxt` through the root tsconfig, and a build in `.nuxt` clears it first, so `pnpm build` and the two steps of `pnpm check` that read or write `.nuxt`, ESLint and `pnpm typecheck`, take one lock per checkout, in `node_modules/.cache`. The second prints `waiting for pnpm check in this checkout, pid 85041`, naming `pnpm build` or `pnpm check`, then how long it waited, and gives up after 5 minutes. A check holds the lock only for those two steps, so a build waits seconds on it and not its whole run. A restart builds in its copy with a `.nuxt` of its own, so it takes no part in that lock and never waits on either. A bare `nuxt build` takes no part in that lock, so either one also waits on Nuxt's own lock in `.nuxt`, printing `waiting for another Nuxt build in this checkout, pid 85041`. A dev server holds that lock for as long as it runs, so a build never waits on one. `pnpm build` builds in `.nuxt-check` and `.output-check`, so `pnpm check` and ESLint keep reading the `.nuxt` the last release built.

At most two Nuxt builds of Sidecar run at once on the whole Mac, from any checkout, worktree or throwaway copy, because a burst of them pushes the Mac into swap. `pnpm build` and a restart's build each take a slot in one queue at `~/.claude/sidecar/build-queue`, a path read from the user's passwd entry, so a throwaway with its own `CLAUDE_CONFIG_DIR` still shares it. A build asked for while two run waits with no give-up and prints `waiting for a build slot, number 3 in the queue while pnpm build in /path/to/checkout, pid 85041 and pnpm build in /path/to/worktree, pid 85102 run`, again whenever its place changes, then how long it waited. A restart goes ahead of every queued build, because it carries a live fix, and a holder that died frees its slot at the next look. A build takes its slot before the checkout's lock, so a queued build never keeps `pnpm check` waiting, and `pnpm check` takes no slot. `SIDECAR_BUILD_SLOTS` changes the count, and nothing moves the folder, so no process leaves the one queue.
Whatever listens on the port counts as Sidecar when it answers its manifest or runs this checkout's own `.output/server/index.mjs`, so one too busy to answer is still stopped and swapped, and `pnpm server:status` calls it up and slow to answer, with its pid. Anything else on the port stays, and the hold that `stop` writes first is let go, since launchd would not start a server that later died while the file is there.

Sidecar's server answers at `http://sidecar.localhost:4747` unless `SIDECAR_URL` says otherwise and logs to
`~/.claude/sidecar/server.log`. Stop only signals a server that answers as Sidecar, so another app
on the port is left alone.

The server runs as the LaunchAgent `local.sidecar.server` in `~/Library/LaunchAgents`, so launchd starts
it in your login session at every login, unless the last quit closed it, and stops it at logout. That matters because the server's
terminals, its Run tabs and the Claude Code daemon it starts all inherit its session, and a process
that outlives its login loses the user database, the Keychain and file watching, so `git fetch` says
"No user exists for uid 501" and Sidecar stops updating live. `start` and `restart` never run the
server as their own child: they build it and let launchd start it. `stop` writes
`stopped` to `~/.claude/sidecar/server.held`, which launchd reads as keep it down, and `start` removes it, so a
conversation or a shell that outlived your login can still restart Sidecar even though launchd
answers nothing there. The CLI reaches the server on `localhost` rather than `sidecar.localhost`, since
such a shell cannot resolve a `.localhost` name. Only a process launchd answers can install or change the LaunchAgent, so the
first `pnpm server:start` runs once in your own terminal, and the script prints that command when it is
missing, or when the LaunchAgent on disk is out of date. The desktop app asks launchd for the server when
the LaunchAgent is installed, and runs its own copy only when it is not. It does so when it opens and again when the server
stops answering, except that it leaves a server held down by `stop` alone until you press Start it again. A quit after which
[nothing needs the server](desktop-app.md) writes `closed` to the same file, and opening the app removes it. A `sidecar` command starts a
closed server too, and a Claude Code of your own goes on at once without it.

With the desktop app installed, launchd starts the server through `Sidecar Server`, a small helper inside
`Sidecar.app/Contents/Helpers`, which runs the Node it carries, with `--disable-sigusr1`, through your interactive
login shell as its own child. macOS takes code inside an app for that app, so the server, its terminals and the agents
under the daemon it starts all ask for privacy access as Sidecar, with one entry in System Settings ([what macOS asks](desktop-app.md#what-macos-asks)), and the
shell gives the server your PATH. A grant survives a restart and an app update when the build
finds a Developer ID Application or an Apple Development identity in your keychain and signs with it, Developer
ID first, because the designated requirement then names the certificate. Without one the app is signed ad hoc,
and macOS asks again after each build. Every piece is signed with the hardened runtime, and the server's Node
skips library validation so it can load a checkout's native modules. With Developer ID, `pnpm app:dmg`
notarizes the disk image with the notarytool profile `sidecar-notary`, or the one `SIDECAR_NOTARY_PROFILE`
names, and staples the ticket to it.
Without the desktop app, launchd runs the login shell directly and the prompts name `node`.

| It resolves            | In this order                                                           |
| ---------------------- | ----------------------------------------------------------------------- |
| Where artifacts live   | `NOTES_ARTIFACTS`, then `~/.claude/sidecar/artifacts`                   |
| Who a comment is from  | The `user` key in `~/.claude/sidecar/config.json`, defaulting to "User" |
| What the CLI and an agent's notes call you | The same key, defaulting to "the user", except the review notes in `server/utils/review/keep/apply.ts`, which always say "the user" |
| Which Claude Code runs | `CLAUDE_BIN`, then `claudeBinary` in `~/.claude/sidecar/config.json`, which is where you said it is, then `~/.local/bin/claude`, then `claude` on the `PATH` |
| What runs a notebook   | `SIDECAR_PYTHON`, then the venv `~/.claude/sidecar/python`              |
| When an unheard specialist's open turn reads idle | `SIDECAR_SPECIALIST_STALE_MS`, then ten minutes with no write |
| What a workstream's on | `projects` in `~/.claude/sidecar/config.json`                           |
| Which `@cela/design` a build reads | `designCheckout` in `~/.claude/sidecar/config.json`, a local checkout of the package that holds the commit `pnpm-lock.yaml` pins, then the installed package. A checkout that is missing or lacks that commit prints one line and falls back, and a restart whose build fails on the checkout prints one line naming its log and builds again from the installed package |
