# sidecar

**A local app beside a Claude Code conversation, where you read what Claude makes, comment on any block of it and send the notes back.**

It is two things in one plugin. The Nuxt app at the root of this repo is the sidecar itself: the conversations, the Artifacts face with its comment layer, Web artifacts, Review, Files and History. The Claude Code mod in `hooks/` keeps the sidecar on the conversation you are in, keeps the review that Review shows, and tells Claude the sidecar is there.

---

## Install

You need an Apple silicon Mac and Claude Code signed in with a Pro, Max or Ultra login. Download `Sidecar.dmg` from this repo's newest release, open it and drag Sidecar to Applications. The app is signed with an Apple Development certificate rather than a Developer ID, so the first open is refused, and Open Anyway in System Settings, Privacy & Security, lets it through once.

The first launch is the install. The app links `~/.claude/skills/sidecar` to the plugin inside its bundle, which makes it a Claude Code plugin, writes the command `~/.local/bin/sidecar`, which runs whichever plugin that link points at, and installs the LaunchAgent that keeps its server on localhost from every login, and its first screen is the New project flow. Every later launch checks the same three and repairs what moved, so dragging a newer app over the old one is the update, and a link that points at a checkout is left alone. Your data stays in `~/.claude/sidecar`, in `sidecar.db` and the document folders beside it. Run `claude` in your first project once to accept its trust prompt, because Claude Code starts no agent in a folder it does not trust.

`disableAllHooks`, or an admin's `allowManagedHooksOnly`, `allowManagedModsOnly` or a marketplace allowlist without `skills-dir`, would stop every delivery after 60 s. On a Team or Enterprise login the mod's own hooks are skipped too, so a permission prompt shows no card and has to be answered by attaching.

`pnpm app:dmg` builds that image into `desktop/out/Sidecar.dmg`: the app with the server's build, the plugin's files, and the CLI and the versions script bundled in place, since the bundle carries no `node_modules`.

### From a checkout

You need Node 24 or newer. Claude Code loads any directory under `~/.claude/skills/` as a plugin, so point that name at a clone and set it up:

```bash
git clone git@github.com:cela-sage/sidecar.git ~/src/sidecar
ln -s ~/src/sidecar ~/.claude/skills/sidecar
cd ~/src/sidecar
pnpm install
pnpm app:install
```

`pnpm app:install` builds the desktop app, installs it at `~/Applications/Sidecar.app`, starts the server and opens the app. From then on the CLI and the server run on the app's own binary as Node, so a Claude Code started outside an nvm shell still reaches them.

## What Claude is told

While the plugin is installed, `hooks/rule.sh`, a `SessionStart` hook, adds `rules/sidecar.md` to the start of every conversation, because a hook on the system prompt never reaches a session started with `--agent` and a Team or Enterprise login skips it. A start, a `/clear` and a `/compact` each add one copy, and a resume adds one only when the transcript holds none. The rule stays under 9,500 characters, because past 10,000 Claude Code gives the model a path and the first 2,000, so a line added there may need another taken out, and `pnpm build` fails past it. It says: the sidecar is installed, pages and documents written for you to read go into `~/.claude/sidecar/artifacts/` as `<slug>.html` or `<slug>.md`, an answer picks its format by what it carries (text under about 120 words by default, a `mermaid` fence for a flow, an order, states or a relation, a table for a comparison, a page with its path alone on a line for interaction, real data or more than a screen, sent only after `sidecar check` runs it clean), a plan or anything to keep and comment on goes there as a `.md`, a message opening on a `[[sidecar]]` line is you writing from the sidecar, a page's open threads are read with `sidecar comments <slug>` before it changes, a task's channel is read with `sidecar task <slug> channel --new` and spoken in with `post`, where an @ reaches a member, every member or you, a reaction with `react <id> :emoji:` says it without a post, another conversation is named by its key alone in backticks, a conversation working on a part of a task is titled under that task's slug so the tree groups it there, and one titled outside its task is retitled from any session through `PATCH /api/sessions/<key>` with `{"title"}`, a code block that quotes a file names the file and its lines after the fence's language, as in `ts [src/menu.ts:3-9]`, and an image, video or audio file is named by its path in backticks. Uninstalling the plugin takes the section away, and nothing is written into anyone's `CLAUDE.md` or rules.

Beside it, one `SessionStart` hook per level, `sidecar claude plugin layer project|domain|team|agent|profile`, adds the rules on the conversation's path, which the store in *Projects and their rules* keeps, the agent's own record and your profile, so each has Claude Code's limit to itself, and they land in the order the hooks finish. The hook asks the server, `POST /api/cli/layer`, because the seat says the path: every seat of a project gets its project rule, a DL, SL, AL or IC of a domain its domain rule, an AL or IC of a team its team rule, and a Chief of Staff the card of its own project instead. Every seated conversation, a Chief of Staff too, also gets an `<agent>` block: the six lines on how to use memory, then its person's numbered memory, its career and, once it has one, its personality under the line that the job wins when voice and job disagree. Every seated conversation also gets a `<profile>` block once your profile holds a line. A conversation with no seat belongs to the project holding its folder and gets neither block. A new conversation's hooks run before `claude --bg` prints its key, so the server waits out the launches in flight before it reads a seat it does not have yet. An empty rule or a draft adds nothing. A start, a `/clear` and a `/compact` each add them, and a resume adds a rule only when the transcript holds none and the agent or profile block only when its record changed since the newest copy the transcript holds, which the block's `at`, the record's last write, tells. A conversation seated after it started gets them at its next `/clear` or `/compact`. With your own rules, the seat's file and the repo's `CLAUDE.md`, which Claude Code loads itself, an IC of a team reads eight layers, and no repo file is ever touched.

## The CLI

`bin/sidecar` runs the CLI in `cli/` on the app's own binary as Node. Agents reach the sidecar through it, and it reaches the server over HTTP, kicking the LaunchAgent once when the server does not answer. Every `/api/cli` call carries the secret in `~/.claude/sidecar/cli-secret`, a file only the user reads that the first caller makes, because the server refuses any `/api/cli` call without it, so a page on the sidecar's own origin cannot act as the user. Run inside a Claude Code session, it reads the session's id from `CLAUDE_CODE_SESSION_ID`:

```sh
sidecar             # same as open
sidecar open [key]  # point it at the conversation, and open the desktop app or bring it to the front
sidecar open --artifact <slug|url>  # the same, showing that page or address in Artifacts
sidecar comments <slug>  # a page's threads; --reply <n> "..." answers one, --resolve <n> "..." closes it
sidecar check <slug|path>  # run a page in headless Chrome and print its script, console and request failures
sidecar task new "<title>" [--domain <project-domain>]  # a new task, printing its slug; a Domain Lead's lands in its own domain's backlog, --domain in that domain's, and any other in the domain the router picks among the domains of the project whose folder holds the shell, or of every project from a folder none holds, unassigned only when it cannot tell
sidecar task <slug> [verb]  # a task's lane: state, assign, escalate, hire, judge, decide, done; bare prints where it stands
sidecar domain new "<name>" --project <key> --scope <file|-> [--note "<line>"]  # open a domain and its channel, #<project>-<domain>, with its scope as its rule; rename and emoji too, all yours alone
sidecar domain list --project <key>  # each domain and team with its seats and the Owns line of its saved scope, or no scope yet while it has none or only a draft
sidecar domain dismiss <project-domain>... --reason "<why>" [--project <key>]  # ask you to remove empty domains' Domain Lead and Solution Lead and archive them and their channels; refused while a team sits in one; a Chief of Staff's on its own project, and yours at once with no reason
sidecar team new "<name>" --domain <d> --scope <file|-> [--project <key>]  # rename and move too; a Domain Lead's in its own project and a Chief of Staff's in its own, each a yes or no raised in the domain's channel that lands on your ✅; new is refused without a scope that holds **Owns:** and **Leaves to others:**, shown under the question and written as the team's rule under "# <name>"
sidecar team dismiss <slug>... --reason "<why>" [--project <key>]  # ask you to remove teams' Accountable Leads and Individual Contributors and archive them; a Chief of Staff's on its own project and a Domain Lead's on its own domain, and yours at once with no reason
sidecar agent dismiss <@name|key>... --reason "<why>" [--project <key>]  # ask you to remove conversations; a Chief of Staff's on its own project, a Domain Lead's in its own domain, an Accountable Lead's on its own team's Individual Contributors, and yours at once with no reason
sidecar agent offline|stop|resume|restart <@name|key> [--reason "<why>"] [--project <key>]  # a seated agent's ask to press that button of the page, which runs on your Touch ID naming the agent, the act, the conversation and its reason and waits for it; a no refuses that act on that conversation from that agent for 5 minutes with no prompt, a conversation with no role gets 403, and your own terminal is pointed to the page
sidecar agent respawn <@name|key> --reason "<why>" [--model <m>] [--effort <e>] [--project <key>]  # a Domain Lead's ask to start an Individual Contributor of its own domain fresh on your Touch ID, on --model and --effort over what it started on; refused for any other caller or target and while the member works on a turn, checked again after your touch; yours at once from your own terminal, with no reason
sidecar agent tier <@name|key> [--model <m>] [--effort <e>] [--reason "<why>"] [--project <key>]  # a Chief of Staff's ask to change the model, the effort or both that an online conversation of its own project runs on, in place on your Touch ID, so it keeps its context and takes them from its next turn; refused for any other caller, with neither flag, and for a model that is not an id or alias
sidecar relay [<key|name> "<text>"]  # list the live conversations or message one; --domain <project-domain> "<text>" lands an ask on that domain's Domain Lead; --new "<text>" --team s|--domain <project-domain>|--ticket s [--agent a] [--cwd d] [--raised] starts one seated there, which names itself, refusing an Accountable Lead or Individual Contributor outside a team, a Domain Lead or Solution Lead off a domain, a QA agent outside its domain's QA team and a Domain Lead's Individual Contributor, on the raised seat with --raised
sidecar probe -- <command> [args...]  # run a check in a throwaway folder under ~/.claude/sidecar/probes, which owns every conversation the check starts, then remove them and the folder, whatever the exit
sidecar brief [--since <yyyy-mm-dd>] [--json]  # one card per project, or for a Chief of Staff its own project's card and the unassigned tickets: purpose, accountables, workstreams, what waits on you, your decisions, a digest of each channel since its project's Chief of Staff last read it
sidecar stamp <slug> [--title t] [--project p] [--state s]  # write the stamp a workstream's lane reads
sidecar seat [<key>] [--team s|--domain <project-domain>|--ticket s] [--agent a]  # print where any conversation sits, or move it, which only you, its Domain Lead inside the domain or its Chief of Staff inside the project may
sidecar title "<name>"  # name this conversation; the name says nothing about where it sits
sidecar run <project> [add|remove]  # a project's run configurations, and the ones written for it
sidecar rule <project> [--domain d | --team t] [--from <file|-> | --draft]  # read or write a rule of the store; --draft has Opus xhigh draft the project's from its folders' CLAUDE.md files
sidecar remember ["<line>" --as fact|lesson|commitment --source "<where>"]  # an agent's own memory, loaded into every session of it: print it numbered, or add a dated, sourced line, refused past 6,000 characters with nothing written
sidecar forget <n> --reason "<why>"  # take line n out of your memory, and your history keeps the line and the reason
sidecar soul [<key>] --from <file|->  # write this conversation's personality, or the one at <key>, on its person record; past 2,000 characters it is refused and nothing is written, and within them the history keeps the old text and you get one notice holding both
sidecar profile [propose "<line>" --source "<where>" [--in <slug>] | drop <n> --reason "<why>"]  # your profile, loaded into every agent: print it numbered, or from any conversation, seated or not, ask you yes or no in its channel, or the one --in names, to add an Always, Never or Prefer line, which lands on your ✅ and is refused past 4,000 characters with nothing posted; from your own terminal, with no session, a line lands at once and drop takes line n out, and the profile's history keeps each line added and each line dropped with its reason
sidecar project onboard <key> [--told "<the user's words>"]  # onboard a project again, keeping what it has; an agent needs --told
sidecar search "<words>" [in:#channel] [from:@name] [--json]  # agents, channels and threads, by their words and what they mean; --rebuild refills the index
sidecar terminal    # run once in the terminal you use for Claude Code, so Attach opens a conversation there while the dock is hidden
sidecar claude plugin config  # the events the mod forwards to the CLI, which the mod reads at every session start
sidecar claude plugin heard turn|message  # the mod's forward of a turn or a prompt, its text on stdin
sidecar claude plugin review  # the mod's forward of an edit, a turn or a Review action, as JSON on stdin
```

Working on the sidecar from a checkout, the server and the app have their own scripts:

```sh
pnpm server:status   # whether it is up or only slow to answer, where, whether launchd runs it in your login session, and whether the fingerprint prompt can ask
pnpm server:start    # build it, then hand it to launchd in your login session, waiting until it answers
pnpm server:stop     # wherever it was started from, a terminal's pnpm dev included, and keep it down
pnpm server:restart  # build beside the running one, then swap them, which is how a change to the sidecar goes live
pnpm app:install     # build the desktop app from this checkout, install it and open it
```

It runs from a production build in `.output`, because `nuxt dev` holds about 2.5 GB more for its
bundler, so an edit to the sidecar shows up only after `pnpm server:restart`. To work on it with hot
reload, run `pnpm server:stop` and then `pnpm dev`, and `pnpm server:restart` brings the build back. A restart builds the
commit at HEAD and never the working tree, so a file modified or untracked in the checkout never goes live: it copies that
commit with `git archive` into `~/.claude/sidecar/head-build` beside the checkout's `node_modules`, prints
`building 460004d8 feat(dock): …, the commit at HEAD`, and removes the copy after. It builds into
`.output-next` while the old server keeps running, and only then stops it and swaps the folders, so the page is covered
for a second or two and a failed build changes nothing, with its log at `~/.claude/sidecar/build.log`. A build that
crashes at boot and does not answer within 30 seconds is swapped back, the old server starts, and the restart exits 1.
Two restarts never build at once: the second waits, then says `waited 12 s for another sidecar restart`, and gives up after 5 minutes.
Every build of a checkout reads `.nuxt` through the root tsconfig, and a build in `.nuxt` clears it first, so `pnpm build` and the two steps of `pnpm check` that read or write `.nuxt`, ESLint and `pnpm typecheck`, take one lock per checkout, in `node_modules/.cache`. The second prints `waiting for pnpm check in this checkout, pid 85041`, naming `pnpm build` or `pnpm check`, then how long it waited, and gives up after 5 minutes. A check holds the lock only for those two steps, so a build waits seconds on it and not its whole run. A restart builds in its copy with a `.nuxt` of its own, so it takes no part in that lock and never waits on either. A bare `nuxt build` takes no part in that lock, so either one also waits on Nuxt's own lock in `.nuxt`, printing `waiting for another Nuxt build in this checkout, pid 85041`. A dev server holds that lock for as long as it runs, so a build never waits on one. `pnpm build` builds in `.nuxt-check` and `.output-check`, so `pnpm check` and ESLint keep reading the `.nuxt` the last release built.

At most two Nuxt builds of the sidecar run at once on the whole Mac, from any checkout, worktree or throwaway copy, because a burst of them pushes the Mac into swap. `pnpm build` and a restart's build each take a slot in one queue at `~/.claude/sidecar/build-queue`, a path read from the user's passwd entry, so a throwaway with its own `CLAUDE_CONFIG_DIR` still shares it. A build asked for while two run waits with no give-up and prints `waiting for a build slot, number 3 in the queue while pnpm build in /path/to/checkout, pid 85041 and pnpm build in /path/to/worktree, pid 85102 run`, again whenever its place changes, then how long it waited. A restart goes ahead of every queued build, because it carries a live fix, and a holder that died frees its slot at the next look. A build takes its slot before the checkout's lock, so a queued build never keeps `pnpm check` waiting, and `pnpm check` takes no slot. `SIDECAR_BUILD_SLOTS` changes the count, and nothing moves the folder, so no process leaves the one queue.
Whatever listens on the port counts as the sidecar when it answers its manifest or runs this checkout's own `.output/server/index.mjs`, so one too busy to answer is still stopped and swapped, and `pnpm server:status` calls it up and slow to answer, with its pid. Anything else on the port stays, and the hold that `stop` writes first is let go, since launchd would not start a server that later died while the file is there.

The conversation `open` points at is the key given, else the Claude Code session it runs in, read
from `CLAUDE_CODE_SESSION_ID`; from a plain terminal it just opens the app. It serves
`http://sidecar.localhost:4747` unless `SIDECAR_URL` says otherwise and logs to
`~/.claude/sidecar/server.log`. Stop only signals a server that answers as the sidecar, so another app
on the port is left alone.

The server runs as the LaunchAgent `local.sidecar.server` in `~/Library/LaunchAgents`, so launchd starts
it in your login session at every login and stops it at logout. That matters because the server's
terminals, its Run tabs and the Claude Code daemon it starts all inherit its session, and a process
that outlives its login loses the user database, the Keychain and file watching, so `git fetch` says
"No user exists for uid 501" and the sidecar stops updating live. `start` and `restart` never run the
server as their own child: they build it and let launchd start it. `stop` writes
`~/.claude/sidecar/server.held`, which launchd reads as keep it down, and `start` removes it, so a
conversation or a shell that outlived your login can still restart the sidecar even though launchd
answers nothing there. The CLI reaches the server on `localhost` rather than `sidecar.localhost`, since
such a shell cannot resolve a `.localhost` name. Only a process launchd answers can install or change the LaunchAgent, so the
first `pnpm server:start` runs once in your own terminal, and the script prints that command when it is
missing, or when the LaunchAgent on disk is out of date. The desktop app asks launchd for the server when
the LaunchAgent is installed, and runs its own copy only when it is not.

With the desktop app installed, launchd starts the server through `Sidecar Server`, a small helper inside
`Sidecar.app/Contents/Helpers`, which runs the app's own binary as Node through your interactive login shell
as its own child. macOS takes code inside an app for that app, so the server, its terminals and the agents
under the daemon it starts all ask for privacy access as Sidecar, with one entry in System Settings, and the
shell gives the server your PATH. A grant survives a restart and an app update when the build
finds an Apple Development identity in your keychain and signs with it, because the designated requirement
then names the certificate. Without one the app is signed ad hoc, and macOS asks again after each build.
Without the desktop app, launchd runs the login shell directly and the prompts name `node`.

| It resolves            | In this order                                                           |
| ---------------------- | ----------------------------------------------------------------------- |
| Where artifacts live   | `NOTES_ARTIFACTS`, then `~/.claude/sidecar/artifacts`                   |
| Who a comment is from  | The `user` key in `~/.claude/sidecar/config.json`, defaulting to "User" |
| What the CLI and an agent's notes call you | The same key, defaulting to "the user", except the review notes in `server/utils/review/keep/book.ts`, which always say "the user" |
| What runs a notebook   | `SIDECAR_PYTHON`, then the venv `~/.claude/sidecar/python`              |
| When an unheard specialist's open turn reads idle | `SIDECAR_SPECIALIST_STALE_MS`, then ten minutes with no write |
| What a workstream's on | `projects` in `~/.claude/sidecar/config.json`                           |
| Which `@cela/design` a build reads | `designCheckout` in `~/.claude/sidecar/config.json`, a local checkout of the package that holds the commit `pnpm-lock.yaml` pins, then the installed package. A checkout that is missing or lacks that commit prints one line and falls back, and a restart whose build fails on the checkout prints one line naming its log and builds again from the installed package |

## Artifacts and their comments

Every page in the artifacts folder lists in the Artifacts face, a `.html`, a `.md` or a `.ipynb` notebook, and
each conversation shows the pages it wrote, read off `~/.claude/artifacts/session-<key>`, the list a
conversation's writes are recorded in. A `.md` that list records under `~/.claude/jobs` is a job's scratch and
never lists. A page that list records for the first time while the sidecar is running gets a toast that opens it. A page carries a comment layer, and a `.md` is commented in the sidecar,
which keeps its threads in one trailing `<!-- rv:seed -->` comment, or in the sidecar's database for a
`.md` outside the folder and for a notebook or an image anywhere. `sidecar comments <slug>` prints the threads
and answers them, and picks up a page's Save from `~/Downloads` when no sidecar is running.

An open artifact follows its file. The sidecar keeps one watch per open file and draws the page again when
what it renders changes, putting the block that was at the top of the pane back where it was, so Claude
rewriting a plan you are reading leaves you on the same paragraph. A comment written into a page's own seed,
or a write the sidecar made itself, never reloads it.

The list keeps one watch on the whole folder too, so `GET /api/artifacts` reads again only the files that
watch reported, or that a `task.changed` or `artifact.created` names, and never lists the folder on each call.
It and `GET /api/sessions` send an `ETag`, and a read whose `If-None-Match` still matches gets a 304 with no
body, which the app's browser cache answers from what it already holds.

Every artifact sits in the same browser frame. The address island in the middle shows a site's title and
host, or a file's name and folder, and ⌘L edits it: an address or a search opens a site, and `~/…`, `/…` or
`file:///…` opens the file, which Open a URL above the list takes as well. Back, forward and reload show only
for a site, since a file refreshes itself, and ⌘R reads either again. Hovering a link shows where it goes in
the bottom left corner, the path as `~/…` for a file, cut in the middle when it is long so the host and the
file name both stay in view. Resting on a web link for a moment grows that address into a card with the
page's title, description, image and site, read off its head by `/api/web/preview`, which a remote page's
link to this machine never reaches. The open-outside action sends a site to your browser and a file to its own app.

## Notebooks

A `.ipynb` renders as a page: Markdown cells through the sidecar's Markdown, code highlighted, and the outputs
Jupyter would draw, tables, images, text and tracebacks in their colours. A bar above it shows the kernel with
Run all, Interrupt and Restart, and each code cell has its own run button. The first run builds a venv at
`~/.claude/sidecar/python` from `python3` with `jupyter_server` and `ipykernel` in it, which takes about a minute and
needs the network, then starts `jupyter_server` from it on 127.0.0.1 with a random token, and then one kernel per
notebook in the notebook's own folder. The venv is there because Jupyter creates `etc/jupyter` under its Python's
prefix, and on a Mac whose `python3` is Xcode's that is inside Xcode.app, where macOS refuses the write or asks for
App Management. Install what a notebook imports with `~/.claude/sidecar/python/bin/pip install`, or point
`SIDECAR_PYTHON` at a Python of your own that has `jupyter_server` and `ipykernel`. Outputs stream into the page as they arrive, and each finished cell's outputs and count are written back
into the `.ipynb` the way Jupyter saves, so they survive a reload and Claude can read what ran. A failing cell
cancels the cells queued after it. The Jupyter server stops with the sidecar, which ends the kernels' sessions,
signals the server and waits for it to exit, killing it after five seconds if it ignores the signal. It stops itself
after an hour idle if the sidecar died first. In Files a notebook previews without its run buttons.

`sidecar open --artifact localhost:3000/guide`, or any http or https address, opens a live site the same
way: the desktop app shows it as a real page in a webview with the comment layer injected, keeps the Web
artifact in the sidecar's database, and `sidecar comments` answers its threads like a page's. A Web artifact
is a tab, and every Web artifact is a tab of the same browser session. Open a URL always makes a new one, and
inside it links, redirects, forms and the address bar go to any site in place, with back and forward walking
through all of them. Every webview shares one session, so a sign-in, a solved captcha or anything a site stores
carries from one Web artifact to the next, and cookies and storage last across conversations and restarts. Text that isn't an address searches Google, in Open a URL and in the address
bar alike. `sidecar open --artifact <url>` and a link clicked in the sidecar reuse the conversation's
artifact already opened on or showing that address, so Claude opening localhost:3000 every turn doesn't
pile up copies. Each artifact keeps its own back and forward history in its record, so ⌘[ and ⌘]
step through it after a switch or a reload, and ⌘L edits the address. A link clicked in the sidecar opens
there too, a web address as a Web entry and a local file the sidecar can draw, a page, a `.md`, a notebook, an
image, a video, audio or a PDF, as a File entry, which the sidecar's database remembers until you
remove it, so the sidecar serves only files someone opened. A file it cannot draw opens in Files.

A conversation also lists what its turns hand over. The reply that ends Claude's turn lists every web
address it writes outside code as a Web entry, and every path to a file the sidecar can draw, written bare,
in inline code or as a `file://` link from `/` or `~`, as a File entry as if its link were clicked. Narration
along the way never lists, so a rule or a README Claude only reads or edits stays out, and neither do the web
addresses of a reply whose turn searched or fetched the web, since those are its sources. A message of yours
lists its web addresses and the pages in the artifacts folder it names, but no other local file, because a
handover another session writes reads the same as yours and its "read this first" is not for you. Each lands
once per conversation, so an entry you remove stays removed, as the turn ends, whichever conversation is on
screen, with the toast a new page gets, and one said while the sidecar was stopped lands quietly once it is back.

## Workstreams

A workstream is a `.md` in the artifacts folder whose stamp holds a state, which the Mode plugin writes with
`sidecar stamp <slug> --project cela --state running`. The state is one of unassigned, backlog, todo,
running, blocked, waiting, review, finished and archived, and a workstream is unassigned exactly while its project is empty.
Archived is your mark alone: an Individual Contributor's work ends in finished, and only you archive it. A workstream picked
in the tree opens its channel in the main panel in place of the conversation, and the channel's Document tab holds the sheet, which shows where the workstream is in its
life, its four parts, and the conversations on it: a conversation is the workstream's when its seat sits in that team or on
that ticket, and it lists with
the state `claude agents` gives it and the subagents running inside it. A comment on the document goes to the
conversation the stamp's `lead` names, else the first Individual Contributor on it. The selected Individual Contributor row, that one
unless you click another, has a message field that sends what you write through `/api/sessions/:key/message`,
and anything the sidecar sends an Individual Contributor that way lands in the workstream's history as your message. The field is the
chat's composer, so `/` lists the Individual Contributor's commands, which run as commands and not as a message, and `@` points
at the project's other conversations.

Edit, or E, puts the markdown in an editor beside the page it renders, and saves as you type unless the file
changed on disk since you opened it. A pasted image is saved to `~/.claude/sidecar/uploads/<slug>/` and linked
as `../uploads/<slug>/<name>`, which resolves from the artifacts folder on disk and from `/uploads/` in the
sidecar, and shows as a captioned figure. ⌘⇧K tunes the paragraph around the selection with the fast model, and
the proposal is written into the file between `<del data-sc-edit>` and `<ins data-sc-edit>`, struck and
highlighted until Keep or Discard, so a reload or the read view still offers it. Outside edit mode ⌘⇧K stays
Comment, and holding C comments in either.

### The workspace

Every screen is one window on the frame of `@cela/design`. A 46px title bar runs over it, with the traffic lights in the desktop app, Back on ⌘[ (⌘] goes forward), the chip of the project in the bar, which opens a menu of every project, the search on ⌘⇧F, the run widget and, at its right end, the Chief of Staff, whose count says how many things wait on you and whose press opens or closes the assistant's door. What the bar holds belongs to the project in the bar and never to the conversation in front. A 32px rail runs down each side. The left one holds Org, the tree with the conversation in front, and Board, the project's ticket board, with Terminal at its foot, which opens the dock on the terminal and closes it again, while ⌥F12 opens the dock where you left it, and Run and Claude are tabs of the dock, where Claude needs a conversation in front, since it attaches that one. The right rail holds Artifacts with its count, and the Board assistant and Review while a ticket is open. Every rail button names itself and its key in a tooltip. A 30px status bar runs along the bottom, with More at its left and the week's usage at its right. More holds Light or Dark, Files, Review and History for the conversation in front, the chat detail, Answers, Default or Verbose, the Claude Code version with Update or Check, and Stop all agents, which asks first. The tree resizes from its edge between 256 and 480px, remembered as `sc:tree`. Opening a face shows it beside the chat, opening another swaps the face, and opening the one in front again closes it. The sidebar is one width for every face, 560 by default and 320 at least, remembered as `sc:sidebar` beside the open face as `sc:sidebar-face`, and the handle between it and the chat resizes both while the chat keeps 360. Dragging past that floor, or a room under 680 for both, folds the chat to a 36px Conversation stripe with a violet dot while Claude works and a red one while it waits on you, and the stripe brings the chat back, closing the sidebar when both do not fit. The notes end at the handle, the door sits over the sidebar's corner so the prompt keeps its width, and opening, closing and the fold take 180ms with `--ease-drawer`, where a swap between faces takes none and reduced motion makes it all instant. A face's list, the artifacts, the files to review, the turns or the file tree, docks on the
right as a tool window once the sidebar is 840px wide, resized from its edge as `sc:pane`. `?face=review` picks a face and `?task=<slug>` opens a
workstream, and there is no jump palette and no `/desk` or `/tasks/<slug>` route any more, so an old link lands on Listening.

The window reads its own width, so it fits a narrow browser tab as well as a desktop window, down to 760 by 560:
the tree is at most 296px under 1280 and 264px under 1100, the faces drop their counts under 1320, and a face's list
folds to a 36px stripe with its icon, its name and its count while the sidebar is under 840px, which opens it over the
face until a click outside or esc.

The status bar's usage is the week's share of your plan, a thin bar and its percent, read from `GET /api/usage`, and hovering it gives the week's share and Fable's, which may use at most half of the weekly allowance. The limits are the account's, so it answers with the newest reading any conversation gave, less a window that has already reset, and the usage is absent off a subscription, where the engine reports none. The 5-hour window is read but not on screen.

The tree is built from the conversations agent view lists, which the server reads with
`claude agents --json --all`, since without `--all` the CLI returns only the running ones, placed by their seats and never by their titles. Each project lists its domains,
each domain its Domain Lead and Solution Lead conversations, the ones whose seat names that domain, and then its teams, each team the Accountable Lead and
Individual Contributors seated in it and, under each one, the specialists it hired. A seat with a role and no domain or team for it shows nowhere until it is
placed, and a project with no domains shows only your own conversations. A running conversation takes the
latest title in its transcript, because agent view keeps the name it started with, often its first prompt, until its
turn ends, and the title is only what the row says.
A ticket has no row, since it lives on its project's board and is talked about in its team's channel, where a
`#<slug>` naming it opens the ticket. The Chiefs of Staff, seated as EA, live
in the door rather than the tree. No conversation is ever done: an Individual Contributor is online or offline, and an
offline one stays under its workstream after the online ones, each group sorted by name. A conversation whose agent has a name shows its icon and that
name in place of its subject, with `Name · subject · online` or `offline` in the tip. Wherever the icon draws, a dot at
its corner says its presence, filled with the `success` green while its process runs and a gray ring with no fill once
it is offline, and gray itself belongs to a removed conversation alone, so an offline icon keeps its colour. A project starts folded
unless something in it waits on you, a workstream is raised to you, or it holds the open workstream or the conversation in front, and a fold you
open or close stays that way across conversations and reloads, kept in the browser as `sc:org-folds`. Drag a project
by its row to put it above or below another, or an open workstream to move it within its project, and a line shows
where it lands. The order is kept in the browser as `sc:org-order`, a project or workstream it does not name yet
follows the ones you placed, and a project keeps its colour wherever it goes. Your own
conversations, whose seats hold no role, list under the project their seat names, or the one whose folder holds them
when they have no seat, after its domains, and one that neither places shows nowhere. Each project row shows its image
or icon, and each row carries its mark: a
breathing dot while it works, red when a workstream or
its Individual Contributor waits on you, amber when a conversation outside a workstream does, a clock while it waits on someone
else, a small dot once its turn ended until you open it, then a check that reads Idle, and a gray ring once its process is gone,
which reads Offline and wins over every other mark until it resumes, left out on a row whose icon already carries the
ring, and a red @ with a red name on a workstream whose
channel holds an `@boss` waiting on you, which wins over every mark but a turn open, counts for its project's row too
and goes back to the workstream's own mark once you answer. A conversation works only while the turn bus says it has a
turn open, through `conversation.changed`, so a session `claude agents` still calls busy shows a check once its turn
ended, and a workstream in progress breathes only while one of its Individual Contributors works. A turn open wins over
the workstream's own marks, so a blocked, finished or raised workstream breathes while its Individual Contributor works and
its red mark comes back when the turn ends, and a conversation with an escalation open breathes while its turn runs. A
question or a permission prompt holds the turn, so that conversation still reads as waiting on you, and so does its
workstream, as it does when another of its Individual Contributors waits on you with no turn open. A question reaches
the turn bus, and a permission prompt never does, so the prompt is read from the session registry's `waiting` status. Each specialist under an Individual
Contributor is a chip with the same marks, a breathing dot while its turn is open, the check once it ends and the gray
ring once it was stopped or its lead is offline, and its tip names it and what it works on. A conversation
with a specialist working reads working even with its own turn closed, and its tip says which, `Working: its own turn
and 2 of 7 specialists`, while a question or a wait on you still wins. The mod tells the server each specialist's turn
start and end, published as `agent.changed`, and a conversation on an older mod, or one the server has not heard since
it started, reads the specialist's own `subagents/agent-<id>.jsonl`, whose turn stays open until the model's last
message ends without asking for a tool, so an open turn with no write for ten minutes reads idle. The dot clears when the conversation comes in front, by a click on its
row or any other road, and a turn that ends while it is in front in a visible window never draws it. The sidecar
keeps which turns nobody opened in `~/.claude/sidecar/seen.json` with each turn's end time, so a reload, the desktop
app and Chrome agree. A question open or a wait keeps its red, amber or clock mark over the dot, and a project or a
workstream shows the dot while one of its conversations does and nothing waits on you. A workstream with an Individual Contributor working under it reads In progress
whatever its state, and its own status comes back when the turn ends. A row has no Attach, and the row in front has an ink bar. Clicking a conversation brings it in front, and clicking a
workstream opens it in the main panel in place of the conversation, on any screen, until you pick a conversation again.

The workstream's Document tab is its sheet with Document and History, Edit, Comment, Fullscreen and the conversations toggle in
its bar, and esc closes it back to the conversation. The document renders like any `.md` in Artifacts, under the workstream's title and its strip, Inbox,
Backlog, Todo, In progress and Archived, where clicking a step moves the workstream there through the same lane once
it is on a project, and an escalation that settles puts a blocked workstream back in progress. A finished workstream shows a red
Finished step before Archived, and clicking Archived there is your mark, filed in the history as your decision, which
the strip holds off with "Take its agents offline first" while any of its Individual Contributors is online. The conversations on
the workstream sit in a rail on the right that the toggle hides, remembered as `sc:task-rail`.
Agents move the same states through the lane's verbs. An unassigned ticket is routed only from Chief of Staff's route
ask, which sends nothing before your press and offers only its own project's domains, teams and agents as places. A ticket `sidecar task new` files outside a domain gets its domain from the
router, Haiku through `Agent.haikuShaped`, a `claude -p` in safe mode at medium effort with no tools on your Claude Code
login, given each domain with what its rule says it owns and its teams, and the home Chief of Staff's `CLAUDE.md` as the map
of which project owns what, which answers through `--json-schema` with one home out of the listed domains and `none`,
which zod parses again, cached until the workstream changes, and the ticket stays unassigned when it says too little to
tell. `PATCH /api/tasks/:slug` with a project assigns a task through the lane, so it lands in the history and on the bus.
Eight seconds after, unless it went back to the inbox, the project's Domain Lead, its newest live conversation
seated as a Domain Lead of that domain, gets the workstream to assess, told it is that project's Domain Lead. With no
Domain Lead running, the sidecar starts one, `claude --bg --agent domain-lead` seated on that domain in
the project's folder, with the same message, and `agents` in `~/.claude/sidecar/config.json` renames the agent
for any role.

The More menu's first item is Stop all agents. It reads who is online from `GET /api/sessions/stop-all`, and it asks first,
with the count and Cancel in focus. `POST /api/sessions/stop-all` runs `claude daemon stop --any` once, from the server, and
answers who went offline and who did not, which every row and a toast show at once. That ends every background conversation
on the Mac, in every project, the Chiefs of Staff and the leads included, and a turn in progress stops where it is, while terminal
sessions stay. The server stays up, and an @ or Resume brings a conversation back.

Under it the More menu shows the Claude Code version the server runs, read from `claude --version`, with the day its link
was last repointed. The server asks the registry for `@anthropic-ai/claude-code` once an hour and on `POST /api/claude/check`,
from `SIDECAR_CLAUDE_REGISTRY` (the npm `latest` document by default), `SIDECAR_CLAUDE_CHECK_MS` and
`SIDECAR_CLAUDE_SWEEP_MS`. A newer version turns the first item into Update Claude Code with both versions in its tip, and adds
one to the Chief of Staff's count. Nothing updates on its own. `POST /api/claude/update` runs `claude update` from the server, refuses a
second press while one runs, and `claude.changed` carries its output line by line. A failure shows Claude Code's own words
and changes nothing. A running conversation keeps the binary it started on, so its row and top bar read Restarts on 2.1.322.
It restarts through the wake path (stop, then `claude respawn`) when it is idle with no question, no permission prompt and no
turn open, once per version, or at once on `POST /api/sessions/:key/restart`, which is the Restart button. Only background
conversations restart, since a terminal session has no job to respawn. The config screen lists the version, with a note
until a conversation has started on it and the mod has answered.

Everything that waits on you is an ask, one row of the `asks` table in `sidecar.db`: a raise, an escalation, a hire, a
question, a permission prompt, a plan prompt, a blocked command, a finished workstream, a stopped turn, a missing login, a
Claude Code update and a dismissal. A row holds only the waiting, its kind and the line a card shows, and points at its
source, so a post, a question or a prompt keeps its one home. `server/utils/asks/sources/` lists what each source has open,
and `server/plugins/asks.ts` syncs a source when the bus says it changed, sweeps the ones with no event every 3 seconds
(`SIDECAR_ASKS_SWEEP_MS`) and syncs them all at boot. A row the source no longer lists closes, as answered when the source
says how, so an answer typed in the conversation closes its card too, and a closed row never opens again. The Chief of Staff's count and the
door read only this table, and every answer from them goes through `POST /api/asks/:id/answer` with a `pick`, your own
`text` or a question's `answers`, which asks for your fingerprint first when the option needs one and then runs that kind's
own code.

The Chief of Staff's count in the title bar is what waits on you: an unanswered `@boss` raise, an open escalation or hire, a
conversation on a question or a permission prompt, a dismissal, a temporary workstream that is finished, and the conversations a
connection error stopped. `GET /api/notices` answers the open asks, the ones closed in the last 7 days and the hidden ids, and the
count follows the bus, with no poll of its own. Pressing it opens the door, a 520px panel over the right of the window, which
takes the place of the bell and of the notice stack that drew those cards over the window. It lists what blocks an agent first,
under Blocking an agent, one card each with the asker's face, where and when it asked, the question and its options as lettered
rows, then Finished, waiting for your sign-off, one row for each ticket that is finished or in review with you as its reviewer,
which opens the ticket, and then the Chief of Staff's own thread above its field. A raised `@boss` post is a card with Yes, which
reacts ✅, No, which reacts ❌, and Something else, which answers in words, and Open thread opens it in its channel. `POST /api/notices/hidden {ids, hidden}`
hides a card or brings it back in every window, since the server keeps the ids in `sidecar.db`, and a hidden raise still counts
until a reply or a reaction answers it.

⌘K opens the quick prompt from any screen, a conversation, a page, a Web artifact, the Files editor and the terminal
included, since it is caught before any field, editor or page can take it. It floats one empty prompt, 680 wide, over
the whole window dimmed by `--scrim`, with Chief of Staff's face beside it, and carries nothing from the screen you
are on: no context, no earlier thread and no draft from the last time it opened. Under the prompt, an empty one lists
the three tags under Tag anything, @ Someone, # A conversation and ! A ticket, each a row that types its symbol. After
@, # or ! it lists the matches in place, grouped by project or by the ticket's column, with ↑ and ↓ to move and ↵ or Tab
to pick, through the same `useMentionMenu` the composer's menus use, and a ! opens the ticket menu even as the first
word, since the quick prompt has no shell. Once something is tagged it lists the tags under Goes with it, which
Chief of Staff reads with the prompt. The bottom bar says where the prompt goes, To Chief of Staff, in your room, with
⇧↵ for a new line and Send, off while the prompt is empty. ↵ sends the words the way the door does, through
`deliver` on `$door`, which wakes Chief of Staff with `POST /api/sessions/:key/message`, or starts one with `POST
/api/assistant` when there is none, and never touches the door's own draft or attachments. The panel then closes and
the answer lands in Your room. A prompt that does not get through keeps the panel open with its words, a Failed pill
and the reason, Chief of Staff's face in its error state and the button reading Wake and send. With a tag menu
open, Esc closes the menu. Otherwise Esc closes the panel and drops the draft, and so does a click on the dimmed window
around it. Search stays on ⌘⇧F.

What stops an agent is a card too, and it waits in the count and on the tree until it is answered. A question from the door is a card with its options as lettered rows, ending on a free text row, and
several questions come one at a time. Under it, Reject answers every question with a no, so the agent goes on without your
pick, and Close takes the card away and tells the agent the question was dismissed. Close is `POST
/api/questions/:ref/dismiss`, which the hook's poll hears as a 410. A permission prompt has neither, because No already
says it. A permission prompt shows the tool and its whole input, which the door carries as
`tool` on the question because the question line cuts at 600 characters, with three lines of it and Read all. Allow once and
Allow always sleep until a clipped command is read, and No stays live. An escalation or a hire shows its options from its
ask and decides through the answer route, which runs the Document's decide, and a plan approval is an Open-only card. A turn that
failed with no login held is one card for every conversation it stopped: the mod tells the server through
`POST /api/logins/<key>` on the failure and on every check while it waits, and `DELETE` once the ask is answered or the
login lands, `GET /api/logins` lists them and `login.changed` carries them whole. Claude account and Console start the
login through the answer route, the card waits on the browser with no buttons, and it goes when the login lands, because the
server clears it and the conversations send their ask again. The design login has no card, because nothing detects it
failing. A card never shows for the conversation in view, an answer anywhere takes it away through
`question.changed`, and its buttons wake 400 ms after it lands or moves.

A dismissal is a card too. `sidecar team dismiss`, `domain dismiss` and `agent dismiss` from a conversation take several
targets and a `--reason`, check every target against the role table in `server/utils/tasks/dismissal/reach.ts` and refuse
the whole ask when one is out of reach or would remove the caller, then file one ask and return at once, so no agent waits
on a sheet. The card names who asks and why, then what goes, a team with its count of conversations and an agent with its
role and place, four rows and then a fold. Approve, with the fingerprint glyph, checks every target again first: one that
was removed or left the caller's reach meanwhile is struck with a line and you approve again for exactly what goes, and an
ask with nothing left closes void. Otherwise one Touch ID covers the whole list, and the conversations go one at a time
through `removeSession`, the card counting them, each team or domain archived once its conversations are gone. A cancelled
touch changes nothing, and a conversation that does not stop keeps the ask open with what is left and Try again. No closes
it. The asker hears the outcome as a message, done with what went, no, void or stopped, and your own terminal, a call with
no session, lands at once with no ask and no reason.

Right-click on a workstream row, in the backlog or under a project, opens its menu. Rename turns the row into the New
workstream field with the title in it, and Enter writes it through `PATCH /api/tasks/:slug {title}`, which rewrites the stamp
title and the heading and keeps the file name, so every link by slug holds. Describe, under it, does the same for the
workstream's optional one-line description, through `PUT /api/tasks/:slug/description`, where an empty answer clears it. It
lands in the stamp as `description:`, at most 140 characters with no line break or `-->`, and the channel's topic and the
row's tip show it. Mode's `artifact stamp` keeps the same line, since each stamp writer drops a field it does not list. Under a project, closing a workstream takes two
steps. Take its N agents offline, in red and there only while some are online, runs `POST /api/tasks/:slug/kill`, which stops
the workstream's Individual Contributors alone and names them in its tip, and the toast's Undo, or ⌘Z, runs
`POST /api/tasks/:slug/resume` with exactly the keys it took offline, while a conversation that would not stop or start is
named in a toast with its reason, and then the strip's Archived step archives it. On an archived row Restore, in
its menu and as a button on the row, moves it back to the state its history says it left, finished when the history
never recorded it, with an Undo that archives it again, and its agents stay offline. A workstream's menu has no Mark done and
no Remove. A backlog row's trash goes through
`DELETE /api/tasks/:slug`: it stops every live conversation titled as one of the workstream's Individual Contributors,
the way a conversation's own delete does, writes one history entry naming them, and moves the `.md` and its
history into `~/.claude/sidecar/trash/`. Undo, or ⌘Z, moves those two back through
`POST /api/tasks/:slug/restore`, and the toast says the stopped Individual Contributors stay stopped, since their transcripts
remain but their processes are gone.

Right-click on a conversation row, or on a conversation chip, opens the same conversation menu under its title
and key. Open brings it in front, Mention in
the prompt adds it to the chat's prompt as the door's `@<title> (<key>)`, Reveal in the tree opens its project,
scrolls to its row and lights it, Copy id copies the key, Rename turns the menu into a field with the full title
in it, and Enter writes it through `PATCH /api/sessions/<key>`, and Remove stops it through
`DELETE /api/sessions/<key>` with the transcript staying on disk. A background session the daemon owns ends
through `claude stop` and then `claude rm` on the job's own id, because the daemon resumes one that only got a signal,
and the row goes once `claude agents` no longer lists it. Any other process still gets SIGTERM.

Every session carries `presence`, `online` or `offline`, read from the registry's process in
`server/utils/sessions/presence.ts`, with a job's pid covering the moment before its registry file is written. Take
offline, on the row's menu and on the menu behind the ellipsis beside the conversation's faces, runs
`POST /api/sessions/<key>/kill`, which is Remove's first half: `claude stop`, with the transcript, the job and the
title staying. Resume, in the same two menus and beside the Offline note at the right of the faces, runs
`POST /api/sessions/<key>/resume`, the wake below without a message, answering once the inbox is up. Both answer
`{ key, presence }`, or 409 with a reason when the state already holds. Both, Remove's `DELETE /api/sessions/<key>` and
`POST /api/sessions/stop-all` take only the sidecar's own page, so a process that sends no Origin is refused with 403. A stop on a key a move left stops the process where
it went. A stop Claude Code accepted that has not ended after 5 seconds answers `stopping: true`, which the page says as still
stopping, and the channel writes its offline line when the process ends. The routes and the CLI keep the verbs kill and
resume while every word you read says offline and online. A kill or a wake announces itself as `conversation.changed`
with the new `presence`, so every open page agrees at once, and a process that dies on its own shows within the poll.
A conversation removed with Remove has no session left, so it leaves the tree, and wherever it still shows, in a
channel or a DM, it keeps its name and icon from `~/.claude/sidecar/agents.jsonl` and draws gray. While a conversation is offline its context
meter, model picker and permission mode picker open on a one-line reason and a Resume instead of asking a process
that is gone, and Stop does not show, since no turn runs. The prompt, the door and the notes stay usable, because a
message resumes it.

Clear context, in the same menu for a conversation that is online, gives an agent a fresh context and keeps it the same
agent. `POST /api/sessions/<key>/clear` stops a running turn the way an @name interrupts it, runs `/clear` in that
session and answers `{ from, to }` once the process has moved to its new session id. A clear moves a conversation to a
new id, and the sidecar keys everything on the first eight hex of the current one, so the move carries the agent's name
and icon in `agents.jsonl`, its artifact list and its tree row to the new key, and each channel it belongs to gets a
clear entry that moves its membership, posts and DMs and reads "You cleared Eva's context". The title travels in the
transcript by itself. `~/.claude/sidecar/moving.json` holds every running process on the id the server last followed, for
the server, the agents' CLI and `relay` alike, so nothing ever sees it unnamed. The move is recorded in `moves.jsonl` and
published as `session.moved`, which turns an open view to the new key. A delivery, a relay, a wake or an `@<key>` to a
key that moved goes where it went, and the old transcript never wakes as a copy. The mod reports every clear from its
session end hook to `POST /api/sessions/<key>/clearing`, so a `/clear` typed in a terminal or sent from the prompt
moves the identity too, and once the move lands the agent gets a note it reads with the user's next message: who it is,
its title and where to read its workstream and channel. Undo, or ⌘Z, runs `POST /api/sessions/<to>/unclear` with
`{ back: from }`, which sends `/resume <old id>` to the same process, moves everything back and drops the channel line.

One clear moves one conversation. A clear while one is in flight sends no second command and answers the first move, a
clear on a key that already moved answers that move, and the menu shows Clearing context with a toast until it lands,
because a compact can hold it for 36 seconds. A `/clear` typed on top can still land a few milliseconds later, so the server
follows the pid until its session id has held still for a second, records each hop in `moves.jsonl` and carries the name,
row, channels and lists to the last key, with one clear line in the channel. A key a move left is no conversation unless a
process holds it.

`Lifecycle.respawn(key)` starts an agent fresh in a new process and keeps who it is. It stops the job with `claude stop`,
a busy turn and its shells included, waits up to a minute for the process to go, then runs `claude --bg`
with the job's name as its title, which a rename changes, the agent, model and effort from the job's `respawnFlags`
in its `state.json`, or the seat's terms where a flag is missing, with a model and an effort the respawn names over both, and
with a note naming who respawned it and saying its context is fresh and its memory holds what it kept as its first message, so the new process reads the role file and seat file as
they are now. Claude Code ties a job to its first session id, so the fresh process is a new job, and the move to its key
is carried at once the way a followed clear's is: name, icon, lists, channels, `moves.jsonl` and `session.moved`, where
each channel it sits in gets one respawn line naming who asked, you or the Domain Lead you approved. The
board Claude Code keeps in `tasks/session-<key>` is copied to the folder of the session id the new job's `state.json` holds, which
`claude --bg` writes before it prints the key, since it picks that id itself whatever `--session-id` says,
`.highwatermark` included so new tasks number on, which keeps an Accountable Lead's team board. The old
job stays stopped with its folder, scratch and transcript, and since a key a move left shows only while a process holds
it, the tree keeps one row and a wake or an @name reaches the new job. A start that fails leaves the agent stopped on its
old job, and a job in worktree isolation or a conversation in a terminal is refused.

The server follows the process, whichever command moved it, including one Claude Code adds later. Every 250 ms it compares
the registry with `moving.json`, and a process on a new id with no move in flight is followed as a clear is, with no command
name in that path, which also catches a move made while the server restarted, and the transcript says what kind of move it
was, since a branch names the session it forked from and a clear has no turn. The mod's clear report stays, because it sees
a hop shorter than a poll and it is what earns a clear its note, so a clear made while the server is down gets its line and
its Undo but no note. After a `/branch` the agent keeps its one member, its name
and its title, each hop goes in `moves.jsonl`, the old key resolves to the new one, and the channel reads "Eva branched · it
keeps what it knew, and an @ still reaches it". A move onto a conversation with its own name merges nothing: that key comes
online with its own name and title, the old key goes offline, and no hop is recorded. A named agent that moves onto a
conversation with no name takes its name there, and the channel reads "Eva moved to another conversation · it keeps its
name, and an @ still reaches it". Two plain conversations stay two rows.
A job keeps Claude Code's own id beside its key, since `claude stop`, `rm` and `attach` take only that one.

A conversation named by its key alone in backticks, as the sidecar's rule asks, or as `@<key>` or the door's
`@<title> (<key>)`, in the chat, an answer in the door, a comment thread or a side question, draws as its tree
row inline: the project's avatar, the row's mark, role, icon and name, and a terminal mark while your terminal holds
it. Clicking the name brings it
in front, and hovering it shows a card with the full title, its current step and its key, project and workstream,
while its row in the tree lights up. Every form resolves by key against every conversation the tree lists, so an
ended one shows its check, while a key the tree does not list stays code or plain text, and a key inside a link
or other code stays as it is.

Your own conversations drag. Dropped on another project it is renamed `[<project token>] <subject>`, and on an
open workstream it becomes one of its Individual Contributors, renamed `[<project token>] IC <slug> <subject>`, while a
folded project opens as the row passes over it. Either keeps a leading deadline, and its tickets while the
project stays the same, through `PATCH /api/sessions/<key>`. That appends a title record to the transcript and writes the name, marked as yours,
into the job's state file, which is where the job list and the running process read it. A drop on a workstream goes
through `POST /api/tasks/:slug/lead`, and eight seconds later the conversation is told it now leads that workstream,
with the path of the individual-contributor agent's file to read as its role, since it was never started as that agent, and
the message lands in the workstream's history. Undo, or ⌘Z, cancels that message with `DELETE` on the same route and
puts the old title back when it had one.

Moving to another conversation keeps the page, so the tree, its folds and every face already opened stay put
while they follow the new key.

### The conversation as a chat

An answer can draw three things beside its text. A closed ` ```mermaid ` fence draws as the SVG a `.md` page draws, from
`POST /api/diagram`, which runs the page's one renderer and answers 422 for a fence that does not draw. The SVG sits in
a shadow root so its bare `svg` and `text` rules stay inside it, and the theme's tokens inherit through, so both themes
come from one draw. The drawing sits in the chat with no card, border, background or padding, and a small overlay at its top right, shown while the pointer is over it or focus is inside it, holds Show the source and Copy. Show the source swaps in the code card with its bar, whose toggle goes back to the drawing. A fence with no closing line stays code, and
so does a type the renderer lacks, an empty drawing and a flowchart cut off mid-line or written with a glued `A-->B`,
because the renderer draws those wrong instead of failing. A closed ` ```svg ` or ` ```html ` fence runs live in an
iframe with `srcdoc` and `sandbox="allow-scripts"`, never `allow-same-origin`, so its script cannot reach the sidecar, and
a CSP meta with `default-src 'none'` keeps it off the network. It takes the theme on `<html data-theme>`, sizes to its
content, draws a top-level `<svg>` with no `width` at its `viewBox` width, centred and never wider than the frame, and gets `sendPrompt(text)`, which sends the text as your next message in that conversation, only after a press
inside the frame. A part with `data-prompt="<text>"`, or an `onclick` that calls `sendPrompt` with a plain string, sends
on a click or on Enter, and on hover or focus it shows the sidecar's own tip over it, `Ask:` and the text on one line.
A bare `<svg>` block between blank lines draws the same way, and a fence that names its file stays
code. The path or slug of a page, a markdown document or a notebook
in the artifact folder, alone on its own line of a paragraph, draws a frame under that line with its title, a fixed
height and Open. It runs sandboxed, as [Who reaches the API](#who-reaches-the-api) says, it mounts when it first scrolls into view,
it follows the sidecar's theme, and it takes the pointer only after a press, so a wheel over it scrolls the chat. A path in a sentence or a bullet
stays a link, so the agent chooses by where it writes the path. Today a text block reaches the chat whole, so an open
fence is an answer that was cut off.

An answer takes comments the way a page does, and no other words in the chat do. Its row carries `data-cmt-blocks`, so
comment mode finds the block under the pointer with the page's `blockAt`: a paragraph, a list item, a heading or a quote
rings alone, a cell rings its table row, and a code block, a shell block or a drawn visual rings whole, since its frame
lets the pointer through while comment mode is armed. ⌥ rings what holds it, the list, the table or the whole answer, and
a click on a link, Copy, Run or Show the source while armed picks the block instead. With comment mode off, a selection
in an answer offers Note for Claude. The note joins the prompt as a piece, `“quote” · your answer at 10:02`, and goes with the prompt's Send, and since an
answer has no slug it is never kept as a thread.

Conversation is the session as a chat, read from `/api/sessions/:key/conversation` and its live stream. With
`?page=newest` the read answers the last ten exchanges with `before`, the cursor of the page older than them, and the
offset the stream goes on from, and `?before=<cursor>` answers that older page with its own `before`, absent at the
start. A page always starts on a prompt, the server picks every cursor and reads back from the end only as far as the
page reaches, and a call with neither answers the whole conversation. The chat has
two inputs: the prompt at its foot and your terminal. A message typed in the prompt goes through
`/api/sessions/:key/message`, the inbox the door uses, shows at once and gives way to its own copy when the
transcript holds it, and one typed in the terminal says so under it with the time, told apart by the origin
Claude Code stores on the row. A message that joins a turn already running, yours or a relay from another session,
gets no user row, only a `queued_command` attachment stamped with when it arrived, which the server reads as a user
turn marked `joined` that leaves the running turn open, so it stays in the chat after a reload. Claude Code writes
it only when the turn next reads its inbox, so the mod also tells the sidecar the moment it takes the message
(`POST /api/sessions/:key/landed`, published as `message.landed`) and the chat draws it from then on, with its
picture cards and chips, instead of captioning it queued, and the transcript's row keeps that place. A queued copy
never hides the row that delivers it, and the two compare trimmed, as the transcript keeps it. A message of notes, read
by `QuoteNotes.parse` in `app/utils/composer.ts`, draws each quote as muted words on a bar with its note under it, the
first two pairs with Show more for the rest, and the words after its last `---` line below them, never folded, in the
sent bubble and its queued copy alike. The chat is Simple unless you switch it, and Simple shows only words: your
messages, your commands with what they printed, the Compacted note with its summary and Claude's answer. The answer is
the last text of a turn, and the chat tells it from the narration before it only once the turn has ended, on its `end`
turn or when the registry stops calling the session busy, so a reply lands whole. Narration, tool calls and their
results, and notes such as a task notification, a hook receipt or the interruption mark stay out, and a running turn
is only the agent's face, how long it has run and one phase word that names nothing of its content: Reading your message while it starts,
Thinking while it thinks and Working otherwise. That is Answers, one of three views. Verbose brings every run back, and Default folds
what lies between two answers, the tool calls and the narration between them, into one line that counts what Claude did
the way the Claude Code terminal reads, Read 2 files, ran 1 shell command, edited 1 file, with the step that runs in a
shimmer beside it while the turn goes. A click on the line opens the group with its narration as prose and its calls
as the rows described next, and a group that holds no call stays plain narration. The answer, the last thing Claude
says before your next message, stays outside the group. In Verbose the narration draws as it is written,
and the last one becomes the answer in its own row when the turn ends. Each run of tool calls is one list of folded
rows, a call paired to its result by the provider's id: Read folds consecutive reads into one row whose files open in
Files at the lines read, Edited and Wrote carry the change's `+` and `−` counts, unfold to the diff with each side's
line numbers and open the file in Review, Ran shows the command with its description beside it and unfolds to the
output, and a failed call says so in red. The notes draw too, and the busy line says what the turn is doing. The
server clips what it carries, a run's output to its head and tail and a diff to 240 lines, and leaves a read's file
and an edit's receipt out. The switch is the three-way control beside the theme toggle in the tree's header, one setting for
every conversation, remembered in the browser as `cela-chat-view` and starting on Default, and the open conversation
redraws at once. A pending AskUserQuestion or permission prompt draws under the newest row while it waits on you in
Answers, and in Default and Verbose where its call sits, as the door draws it, with its header, options and picks, and a click answers it through
the same `POST /api/asks/question:<ref>/answer`. Every run stays in History in both, where a turn opens with its tools, and
every edit in Review.

Claude's prose renders as everywhere else, with more in the chat, and leaves one blank line below every block, a
paragraph, a list, a quote, a fence or a table, as the terminal does. It reads the way the terminal draws it too: a
table is a full grid with a line around every cell and centred headers in `--border-strong`, and it scrolls inside itself
when wide, and inline code is colored mono in `--primary-deep` with no box, where a fence keeps its box. These rules live
in `prose.vue`, so they reach the chat, a post, a thread and a Markdown page. `@cela/design` makes every `p` inline with a
block `::after`, so `prose.vue` makes its own paragraphs blocks, which is what lets their margin draw.

A note from a channel renders through the same `Prose`, in a bubble, with its two commands as small code below the words,
scrolling on one line each. It is told from what a person typed by the row's origin: the server sends a note with
`from_plugin: "sidecar-channel"` on the socket message, which Claude Code stores on the row as `origin.plugin`. A relay through
the socket stores `from: "unknown"` and nothing else, and so did a note before the mark, so a note already in a transcript stays
a plain bubble. A note reaching a running turn shows at once, because the mod
passes the mark along with its receipt. The chat never scrolls sideways: a command row, what it printed and a typed bubble wrap an unbroken
link inside their own row, a long table cell wraps inside its table, a code block scrolls inside itself, and the chat's scroll
area clips what is left.

A fence named as `ts [src/menu.ts:3-9]`, or
with the path bare after the language, gets a caption that opens Files at those lines with them selected, and
every fence a Copy. A fence tagged sh, bash, zsh or shell, or whose text starts with `!`, and an inline code span that
starts with `! `, get a Run in an answer, as described under Running a command from the chat. An image, video or audio file named by its path in backticks stays a link to Files in the
sentence and renders under its paragraph in the order named, the picture on the canvas, the video with its own
glass controls, the audio with a waveform decoded from the file, each with the path and its type and size, and a
path that is not on disk draws nothing, which `GET /api/sessions/:key/files/stat` answers with a 200 either
way. A web link previews on hover with the page's image, title and host from `/api/web/preview`, which answers
204 when it finds nothing, and a local one offers Open in Artifacts.

A file path in a reply draws as a file chip when the file is on disk: an absolute path or a `~/` one, bare or in
backticks, or in backticks a path relative to the conversation's folder, where a bare name such as `package.json`
counts only with a known extension, and a path with no file behind it stays code. Hovering the chip shows a card
with the picture of an image or the first lines of a text file, its folder and its size. A click is
`POST /api/files/open`, which lists the file in Artifacts when the sidecar knows its kind (a page, a notebook,
markdown, an image, a video, audio or a PDF) and opens Files for anything else, refuses a file the sidecar keeps for
itself, and a right-click offers Open, Copy
path and Copy filename. The chat reads such a file through `files/stat`, `files/raw` and `files/content` for a path
it touched, sits under, or names in a message of its own, never one the sidecar keeps for itself, and writes through none of them. A markdown quote draws with a grey bar
at its left, a lighter background and a text a size smaller. A conversation's title in backticks draws as that
conversation's chip like its key does, when exactly one conversation in the tree has it. In a sentence the chip is the
agent's icon with its presence dot, or the status mark when the conversation has no agent, then the role token and the
name, capped in width and no taller than the line, so it stays one token of its
paragraph. Hovering it shows a card with the title, what it is doing, and its project and workstream. An `@name`
that reaches an agent draws its icon with the presence dot before the name, and when it reaches a conversation in the
tree it shows the same card on hover, while `@all`, `@boss` and a removed agent keep their one-line tip. A `#slug`
that names a workstream draws as its channel's tag, the same pill with the emoji its domain's stamp carries, a # and
the slug, and a click opens that channel. Hovering it reads the channel through `GET /api/tasks/:slug/channel` and
shows the workstream's title, its description, the members as faces with a count, the newest post, and its project,
its domain and what kind of channel it is. A # that names no workstream stays text, and so does one inside a word, a
link or code.

An image you paste into Claude Code's own prompt draws in the chat where you sent it. Claude Code writes it as two
user messages, your words with an `[Image #2]` marker and a second one that holds only
`[Image: source: <path>]`, so the first shows the marker as a chip that opens the file in Files and the second
draws the same picture the prose uses for an image path, under your message. The path is the picture: when
the file is gone, `files/raw` and `files/stat` answer from the base64 block
sent beside it. A marker with no source line to match, such as one queued mid-turn, stays a chip that opens nothing.
An image you attached through the sidecar's prompt or the door draws the same way: the `Attached: <path>` lines
ending the message leave its bubble for the picture, and a file that is not an image or a page keeps its line.
A picture is the picture: it draws at the column's width, or at its own size when that is smaller, with no card or file
chip, each on its own row, and a click opens it in Files. An `.svg` is a picture too, drawn through `<img>` so a script
inside it never runs. An `Attached: <path>` of an `.html` file draws as a frame under the message, the way a page's path
alone on its line does, served by the conversation's own `files/raw`, and a file beside it needs Open to load. A diagram scales down to the column and never
clips, and a click opens it at its own size.

The prompt attaches files, from the paperclip, a paste or a drop, and blocks of text that another part of the
sidecar hands it through `$prompt().attach({ label, text })`, each a removable chip that goes into the message
under its label. An image shows as a thumbnail in its chip, and hovering the chip previews the picture, while the
message still carries `Attached: <path>` for the model. Enter sends, a message sent mid-turn queues behind it, and with the field empty Stop, or esc,
ends the running turn through `POST /api/sessions/:key/stop`. Stop and the Working line show as soon as the turn bus
has the turn open, before its first block lands, and only while a model turn runs, so a `/clear`, a `/fork` or a note
the sidecar appended never shows them, and a `/compact` shows Compacting in the Working line's place, with no Stop, since a compaction is no turn for Stop to end. The model picker shows the session's model, read from its newest turn, and
lists the newest model of each family Claude Code offers, with the rest as Older models by family. The server asks the installed Claude Code for that list through `GET /api/models`, with the `initialize` request of a headless `claude --safe-mode -p` over stream-json, which sends no message, runs none of your hooks and keeps no session. The names, the line under each model and the cut-off for old models are the ones Claude Code gives that login, and the sidecar keeps no list of models, so a login that Claude Code offers Mythos sees it here and one that is not offered it does not. The list is read again when the binary changes and every 5 minutes, so a `claude update` or a new login shows with no restart or release here. The pill and the switch prompt name a model as Claude Code does when it is in the list, and read the name from its id otherwise. A pick that has not landed after 6 seconds, with no `Set model to` row and no turn since, turns the pill to `<model> · waiting`, and a press on a level while a pick stands in for the pill sends that level again, since the pill's value is then no turn's. A pick runs `/model` in the
session through `POST /api/sessions/:key/model` once its turn ends. A pick made while a turn runs is held in the page, so it never reaches Claude Code's queue, where a Stop would drop it: the pill reads `<model> · after this turn`, a second pick replaces the first, and the pick is sent the moment the turn ends. A pick that still has not landed once the conversation is idle is sent once more, and the pill's tip says so. With history to re-read, the popover warns about
the cost first, and Switch sends it. Claude Code's own confirm stays shut, because the mod answers `allow` to the
`PreModelSwitch` hook while a run the sidecar asked for is going, a typed `/model <name>` in the prompt included. A
`/model` typed in the terminal still gets the confirm, and a settings hook that asks or blocks still wins. `/model`
always saves the model as the default for new sessions, and Claude Code has no way to run it for one session, so a pick
in the sidecar reads the default from the file first, through `GET /api/sessions/:key/defaults`, since Claude Code's own read can miss a put back, and once the switch is done puts it back through
`POST /api/sessions/:key/defaults`. That write changes only the `model`, `effortLevel` and `modelSettings` keys, all three on every pick because Claude Code's next write brings back what its cache still holds, and lands on the file a symlinked
`settings.json` points at, so the link stays, and the row says the switch is for this session only. A Fable pick that needs credit consent opens that dialog in the terminal first, which no hook can
answer. The picker shows the pick until the next turn lands,
which names the model the session really runs.

The same pill holds the effort, as a segment under the models: `Opus 5.5 · Extra high`. A click, or `/effort` or
`/model` typed bare, opens it. A level picked there or typed as `/effort max` is held by the mod for this session, in
`$.store` under the session id, and a `turn.step` hook sends it on each request of the main loop, so it survives a stop and a
resume and writes no setting. Claude Code's own `/effort` never runs, so its `Change effort level?` never opens on an older
model with a warm cache, and the chat says `Effort set to max for this session only`. The cost that confirm warned of stays, so
on those models the pill says the next reply re-reads the history. The mod answers `/effort <level>`, `/effort auto`, which lets
go of the level, and `/effort status`, in the terminal too. A bare `/effort` in the terminal still draws Claude Code's dialog,
and lets go first so its pick stands. A `claude --resume` from the terminal forks a new id and starts at the default. The pill
reads the `effort` field of the newest turn, which is the level after Claude Code lowers one the model lacks. Sonnet 4.6 runs
XHigh as High, so XHigh is dim there, and Haiku 4.5 takes no effort, so its pill shows the model alone and every level is dim.

A bare `/config` or `/settings` opens a screen of every row Claude Code's own menu would draw, through `$.config.list`, by groups
of our own with a search and a Changed tab. The session lists them and writes them with `$.config.set` through
`GET` and `POST /api/sessions/:key/config`, so a change goes through the same hooks and checks as the menu, saves at once and
says the reason when it is refused. These are defaults for new sessions: `permissionMode` and `model` leave the running session
as it is, and the pills are what change that. Changed compares each row with what a fresh config folder lists, so a row
Claude Code added since is never in it, and the Model row, which reads the running session, is left out too. Four rows, such as
`autoContinueAtUsageLimit`, turn on only in Claude Code's own panel, so they say so and offer the terminal's `/config`.
`/config key=value` runs in the session as before.

The permission mode picker beside it shows the session's mode,
Default, Accept edits, Plan, Auto or Bypass permissions, read from the newest row the person's side wrote in the
transcript, so a change made in the terminal shows from the next prompt or tool result. Picking Plan runs `/plan` in
the session through `POST /api/sessions/:key/command`, the one switch Claude Code gives a running conversation, and the
picker shows Plan until the next turn lands, which names the mode the session really runs, since `/plan` writes none
of its own. Claude Code has no way to change to any other mode from outside its terminal (a `set_permission_mode` control request sent to
the session's socket is ignored), so those picks say so and offer Attach, where ⇧⇥ cycles it; Bypass permissions adds
that Claude Code offers it only to a session started with it.

The mode picker's last row, Rules, and `/permissions` open the same panel, with Allow, Ask and Deny as tabs over
`GET /api/sessions/:key/rules`. Each rule says where it is saved: Only you is `.claude/settings.local.json`, Project is
`.claude/settings.json`, both in the session's current folder, All projects is the user `settings.json`, and Managed is
Claude Code's `managed-settings.json`, which has a lock and no X. A new rule saves to Only you unless you pick another
place, and the server writes it through a symlink with an atomic rename, so every other key keeps its place. X takes a
rule out at once with an Undo for 5 seconds. A running session picks up a rule from the file within about 2 seconds, so
nothing restarts. Would this run? sits on top and asks the session itself through `$.tool.check`, which runs nothing,
opens no dialog and calls no model. It names the rule that answered, the server finds the file that holds it, and a
command no rule answers says the mode decides. A session started before 0.109.0 prints a not-run row instead, since its
mod doesn't know the check, and the panel says to resume it.

The prompt keeps clear of the door unless the terminal dock is open under it, and each conversation keeps its own draft.

A message that opens with `/` and a name is a command, and the session runs it as the terminal would, a skill
included: `/compact`, `/effort status`, `/mode:ic new nav`. It goes through `POST /api/sessions/:key/command` as
`{ name, args }`, and a slash later in the text, or a path such as `/Users/me/notes`, stays a message. Typing the
slash lists the commands and skills the session has, on the keystroke, in the chat's prompt, the door's field and a
Individual Contributor's message field alike, since all three are one component, `app/components/composer/input.vue` (the door
lists the conversation it routes to, and sends a picked command there). Each symbol lists one kind of thing: `@` the
agents, inserted as `@Name`, which wakes one only in a channel; `#` the conversations, inserted as `#[Title] (key)`; and
`!` the tickets of the conversation's project, inserted as `![Title] (slug)`. The lists are the project's own in a
conversation's prompt and an Individual Contributor's field, so in Acme only Acme's, and everyone in the tree in the
door, and the ticket chat and the channel composer hold them too. A `#` or `!` mention is a tag, with no side effect, and
a ticket's tag opens it, while a ticket mentioned in a sent message adds one `mention` entry to its activity, kept once
per message. Backticks, headings and a `#` or `!` inside a word or a URL stay plain text. A picked mention and an attached file draw as a tinted mark in the field's own weight,
because the caret belongs to the textarea and a wider glyph in the copy under it would put the caret left of the text. ↑ and ↓ move, Tab or Enter
completes the name, and esc closes the list. A row reads as Claude Code's does, the name and its line, then where it
comes from, `user` for yours, the plugin's name, or `mcp`, and nothing for a builtin. The list is loaded when the
conversation opens and again when it changes, from `GET /api/sessions/:key/commands`, which answers at once with the
last list the session gave and asks a session that has given one for a fresh list in the background, since a mod from
before 0.48.0 would hand the ask to Claude as words. The server keeps that last list
per conversation in `~/.claude/sidecar/commands/<key>.json`, the mod posts it at `session.start` when a person is at the
prompt, which a `--bg` conversation has and a `-p` run does not, so one is there before anyone types and a `-p` run's
narrower list never stands in for a conversation, and a conversation that never answered, one older than 0.48.0 or asleep, gets the newest list from a
conversation in the same folder, else the newest from any. A change in a list reaches open pages as `commands.changed`.
`/context` opens the context panel on the prompt bar. `/usage`, `/cost` and `/stats` print the plan's limits, the
session's cost and its context in the conversation. `/btw <question>` asks the conversation's own context on the side
while a turn runs, through a fork that uses no tools, and prints the answer, which the model does not see on its next
turn. `/login` makes the server run `claude auth login`, which opens the sign-in page in your browser, and a toast says
when it lands. `/login console` and `/login sso` pick the other two methods. `/logout` makes the server run `claude auth
logout`, because Claude Code ignores it inside a background session. `/status` prints the version, model, account and
folder. `/release-notes` prints this version's notes, `/memory` the memory files in use, and `/keybindings` makes its
file and says where it is. A bare `/fast`, `/goal` or `/autocompact` says where it stands and how to change it, and a
path in what a command prints opens in Files. `/artifacts` and `/diff` open the Artifacts tab and Review, `/copy` copies
the last answer and `/copy 2` an older one, `/help` opens the slash menu, `/skills` prints the skills in use, and `/theme`
switches the sidecar's theme or sets it with `/theme dark` or `/theme light`. A bare `/export` names the file itself, writes it to the conversation's
folder and prints where. `/cd` and
`/add-dir` run with no terminal unless Claude Code has a permission question to ask, on an untrusted folder or a folder
outside the working one. That question stays Claude Code's own and opens in the dock, because `/cd`'s lists what the
folder's hooks and settings would do, and an answer from the server would let anything that reaches it widen an
agent's access. A command that draws a screen only a terminal can show, such as `/design-login`, runs in the sidecar's
own terminal: the dock opens that conversation with
`claude attach` and types the command there, so it draws its own screen, and Ctrl+Z hands the conversation back. It
works the same from the prompt, the door, an Individual Contributor's field and the
channel, where `/login`, `/logout` and `/design-login` need no `@name`, since a login belongs to the machine and not
to one agent, and run in the channel's first online member. Nothing is typed while the conversation waits on a
question or a permission, since an Enter there picks the first option and could approve a tool use you never saw:
the route answers 409 with that reason, and the dock checks again right before it types. A dialog of the
command's own left open, such as a login you detached from, still takes the keys, and Esc in the dock clears it.
`/config`, `/mcp` and a few more draw their screen only without arguments. Claude Code flags none
of these, so the list lives in `shared/utils/slash-command.ts` and the server stamps it on every list it serves, which a
session on an older mod reads too. A hand-kept list misses a command, and a screen opened in a background session holds
every later message until someone presses Esc there, so when a command sent from the sidecar leaves its session at
`dialog open` for 2 seconds, the dock opens on that session whatever the command was, and a toast says why. A command that only prints reads as a dialog while it mounts, which is why one look isn't enough. The chat draws a command as Claude Code does, `❯ /compact` with what the command
printed under it, and a name the session does not have prints the reason under it. A command sent mid-turn waits
for the turn to end, and a conversation started before 0.48.0 has to be restarted before it runs one, since its
mod hands the command to Claude as words.

That menu is the union of Claude Code's commands and the sidecar's own, in the prompt, the door, an Individual
Contributor's field and the channel's composer. The sidecar's exist only here and are never registered with Claude Code,
so a terminal does not list them, and their rows read `sidecar`. A name Claude Code lists or answers to stays Claude
Code's: its row wins and the sidecar's is dropped. `SlashCommand.menu` builds the list
and `SlashCommand.sidecarOf` tells a typed command apart, both in `shared/utils/slash-command.ts`.

`/spawn [opus|sl] <prompt>` starts an agent through `POST /api/spawn`, `{ text, slug?, project? }`, in the workstream you
are in, the channel's or the one the conversation in front belongs to. It is an Individual Contributor on its seat's
model and effort, `opus` gives it the raised seat's and `sl` makes it the Solution Lead on Opus. Its title carries the slug, so it lands under
the workstream and joins the channel with a line saying you spawned it. Your prompt is posted in the channel as your
post, which is its handover, and the agent starts with that prompt wrapped in the workstream's slug, its document and
its channel. Outside a workstream, from the door or a loose conversation, it starts a plain conversation in that
conversation's project, or its Chief of Staff's, and `sl` is refused there. The project's live Domain Lead gets a note that
asks nothing of it.

`/offline @name` and `/online @name` take an agent offline or back online through `POST /api/sessions/<key>/kill` and
`/resume`. In the channel's composer every Claude Code command takes an `@name` and runs in that agent, as a prompt
would, so `/compact @Eva focus on the tests` compacts Eva and `/clear @Eva` clears her context. Without an `@name` it
says to name one, and a command that is not in the menu posts as the message it is.

Respawn, in the same menu for an online conversation and as `/respawn` in the prompt, is `/clear` with a new process: the
agent starts fresh in a new process and keeps who it is, and it runs at once on an idle or a busy agent, with no dialog,
because a busy agent's turn and shells stop. `POST /api/sessions/<key>/respawn` is a thin route over `Lifecycle.respawn`
that takes only the sidecar's own page, as the kill does, and answers the same `{ from, to }` as a clear, so `session.moved` turns an open view to the new key and the sidebar, the
tree and the channels stay as they were. In a conversation's prompt `/respawn` acts on that conversation, and in a
channel's composer it takes an `@name`, as `/offline` does. It has no undo, because the old process is gone.

Rewind and Edit sit in the foot of each of your messages beside Copy, on hover and on focus, and ask once before they
act. The engine has no rewind a session can call, so `POST /api/sessions/<key>/rewind` with `{ id }`, the message's
transcript record, goes through `server/utils/sessions/rewind.ts`: it stops the agent when it is online, copies the
transcript from the message's parent record onward to `~/.claude/sidecar/rewinds/<key>/<time>.jsonl`, cuts the file there,
appends the last title records again and wakes the agent if it was online, on the same key. The turns after the message
are gone from the agent and from the view, which reloads from zero on `conversation.rewound`. Files the agent changed stay
as they are, because the engine keeps no file checkpoint for a message the sidecar sent. Only a background session outside
worktree isolation can be rewound, and the same check, `canRewind` on the session row, hides both buttons on any other. A conversation's first message has no record before it, so it gets neither button.
Edit rewinds and puts the message's words, pictures and picked elements in the prompt ahead of any draft. There is no undo
in the app, and the copied tail is what a rewind leaves behind.

`/invite @name` in a channel's composer or a workstream's message box makes an agent of another workstream a guest of
this channel, through `POST /api/tasks/<slug>/invite` with `{ key }`, and `/uninvite @name` takes it out through
`/uninvite`. Dragging a conversation onto a workstream moves it there, while an invite leaves it where it is.

The prompt carries a context meter at its bottom right beside Send, a ring and the share of the window used. Its popover breaks the
window down as `/context` does, Messages, Memory files, Tools and System in one bar of ink shades with Free beside
them, and holds Compact, which runs `/compact` with the field's text as its arguments, so what the summary keeps is
yours to name. Compact is off while Claude works, and while it runs the meter reads Compacting and the popover offers
Stop, which is the chat's. The mod posts `$.session.usage()` to `POST /api/sessions/:key/usage` at `session.start`
and on each `session.measure`, the server keeps the last reading per conversation in
`~/.claude/sidecar/usage/<key>.json` and announces a change as `usage.changed`, and a window no response has measured
yet takes its figure from the breakdown's own estimate. The engine measures nothing again after a compaction until the
next response, so the mod's `session.compact` hook posts `isCompacting` as one starts, whoever starts it, and the size
it ended at as it finishes, which the compaction counts for the messages it kept alone, so the tools, memory files and
system prompt are added back. The hook also posts the size the meter read when it started and the one it read when it
ended, which the server keeps with the reading, 50 at most, and the Compacted note reads those. Every share is against
the model's window, as the status line reads it, though the breakdown counts the smaller compaction window. The
breakdown is asked when
the popover opens, through `GET /api/sessions/:key/usage?breakdown=1`, which has the mod post it on a
`{"do":"breakdown"}` control. Only a conversation that has posted usage is asked, since a mod older than 0.59.0 would
read the control as a message to Claude, so a conversation started before it shows no meter until it restarts.

A command typed in your terminal is written twice, as the raw input and as the harness's receipt, and draws as one
line. What it printed is read line by line: a hook's completion line, such as `PostCompact [<script>] completed
successfully: {}`, draws as a small `Hook(PostCompact)` note without the script, and `Compacted (ctrl+o to see full
summary)` is left out because the Compacted note stands for it. The note sits between two hairlines and reads the
context before and after, `Compacted · 124k → 32k · 10:52`, as the meter measured them, so the two agree. A
compaction the mod did not record, from a conversation whose mod is older than 0.60.1, reads the transcript's
`compact_boundary` row instead, which the transcript writes just ahead of the summary's and which counts the messages
the compaction kept alone, so its second figure is lower than the meter's. Click that note and the chat reads the summary from
its transcript row, as markdown, through `GET /api/sessions/:key/summary?at=<ms>`, with `at` the note's own time.

A message to a conversation the tree knows but no process runs wakes it first. `deliver` in
`server/utils/sessions/inbox.ts` restarts a background job with `claude respawn <job>`, or resumes a key no job holds with
`claude --bg --resume <id>`, from its own folder and with every inherited `CLAUDE*` variable dropped, and waits up to 15
seconds for its inbox. A frame never reaches Claude raw, because a message that beats the mod's hooks reaches Claude as
another session's, so every delivery, a second post during a wake included, waits until the mod has reported since its
process started. After 60 seconds with no report it answers `mod-not-ready`, which a post reports as a miss, and nothing is
sent. A report under the key the process started on counts after a move, and the mod sends its first report again every 15
seconds while the server is down. It never uses `--resume` on a job's own conversation while the job's folder is there,
because that starts a new conversation under a new key. `claude respawn` restarts a job in the folder it last ran in and
refuses one that is gone, such as a removed worktree, so that job resumes in its seat's project folder instead, and the new
key claude prints is recorded as a move with its board, so its seat, its channels and an `@` follow it. The woken session keeps its key, its title and its role, since Claude Code restores the
saved name, agent, model and effort, and messages sent while it wakes share one resume. A job wakes whatever its session
holds, so an agent cleared and left offline overnight comes back on its key when an `@` reaches it. Only a key no job holds,
whose transcript has no turn in it, is never woken, and neither is a key its job moved away from, which would fork. The chat and the door say Waking in place of the refusal, the notes'
button reads Waking…, and a conversation that was never on disk, has no job and no turn, or does not come up in time still
answers `no-live-session`. A workstream's message box, an escalation's answer, a handoff and a review action wake the
same way, while Stop and the command list never start a process. `relay <key> "<text>"` in Notes wakes a known key
through the same function and prints `woke  <key>` before `delivered`.

### Following the terminal

`sidecar terminal`, started once in the terminal you use for Claude Code, owns a pty there that opens on agent
view, `claude agents`, and listens on `/api/attach/stream`. Attach on the workstream's rail posts
`POST /api/attach {key}`; the follower closes agent view, or writes Ctrl+Z to the conversation it
holds, which detaches it with the session still running, and runs `claude attach <key>` for the next. When an
attached conversation ends or you detach it, agent view comes back, and quitting agent view stops the follower.
The rail's Attach on the one the terminal holds shows pressed, and a chip for it shows a terminal mark, while a
switch you make inside Claude Code with the left arrow is not seen. With no follower running, the dot in the workstream rail's header says so and Attach copies the
`claude attach` line instead. The stream opens with a `ready`
event carrying what the sidecar thinks the terminal holds, so the follower corrects the sidecar when the two
differ. A session draws at one size, so it has one holder: while the terminal dock is open Attach goes to the
dock, and a conversation the dock takes gets a `release` event that sends the follower back to agent view, the
same way an Attach to the follower detaches the dock's tab for that conversation.

### The terminal dock

Each project has its own terminal, a dark island that spans the window under the tree and the main panel, opened from Terminal,
Run or Claude at the foot of the left stripe, or with ⌥F12. It belongs to the project in the bar, so it stays under the
board, a ticket and a channel as well. The stripe picks the tool, so the island's header lists
only that tool's tabs, and Hide puts it away. Terminal holds plain shells and never attaches: each
shell is your login shell in the project's folder, named after what runs in it, New terminal (⌘T in the desktop app)
opens another, and the first time Terminal shows a project it opens one. A tab shows an × while you
hover it and while it is selected: closing a shell ends it, closing a run that still runs stops it first as Stop
does, a finished run's tab just leaves, and closing a conversation's tab detaches it like Ctrl+Z and leaves it
running. Drag a tab to reorder the row, which the browser keeps per project as `sc:dock-order`. Claude holds every
conversation's tab. Opening it on a conversation attaches that conversation in a tab of its own and types nothing, so a
waiting question stays as it is, and moving to another conversation follows while that automatic tab detaches, so the
agent keeps running and the tabs do not pile up. Hiding the dock lets it go too. A tab you or a command opened stays, and
asking for an automatic tab makes it yours, and `/login` and the other commands that only work in a terminal attach and
open Claude from wherever you are.
Each window follows on its own, so the desktop app and Chrome keep separate tabs: a window lets go only of the tab it
opened, as it moves, hides the dock or closes, and shows another window's tab only on the conversation they share. A
reload attaches anew. A move keeps the keyboard where it is, so what you type in the composer never lands in an agent. A
conversation going online or offline moves nothing, not the tool, the tab or the keyboard, so Claude offers instead: Attach
for an online conversation with no tab here, and Wake for an offline one, which is not woken by looking at it because
`claude attach` starts a stopped session, and the server refuses that attach whatever the page believes. One that runs in
your own terminal has no background job to attach, and Claude says so. A tab belongs to the project of the conversation in front, so moving to
another project's conversation shows its tabs, while the shells you left keep running and the dock says so,
`Cela · 2 shells still running`, a count that includes the agents' shells still running there, followed by up to three of their faces, with a tip that names them, such as `Your 2 terminals, Pip's build and Juno's tests`. The server holds the shells, so a reload or a second window finds them with
their last screens, and they end when you `exit` or close them or the server stops. When the server restarts, the
page shows Reconnecting over the conversation and comes back on it, with your draft and the keyboard where they were,
and the tool you left comes back, with Claude attached again or a new shell in Terminal. A conversation that stopped or was removed sends the page to Listening. Attach while the
dock is open runs `claude attach <key>` in a tab of Claude's, Ctrl+Z there detaches it, and a conversation in another project
takes the sidecar there, the way any pick does. The terminal draws on the dark tokens in both themes, through
`data-theme="dark"` on its body, which `@cela/design` honours on any element. Run holds the project's runs,
described under Run configurations, and after them one tab for each background shell an agent started in that project's
conversations, which fades in at the end of the row and never takes the selection or opens the dock. The same command
from the same conversation keeps its tab, and a rerun starts its output over. The tab tails the shell's output file read
only, pinned to the bottom unless you scrolled up, and a shell that ended or was stopped closes with `Process finished
with exit code N` or `Process stopped by you`, or by the agent's name when you did not stop it. A shell the page saw run
keeps its tab until you close it, even after Claude Code drops the shell from the job, and the tabs of a conversation that is removed go with it. `dock.openAgentShell(key,
id)` opens Run on a shell's tab and brings back one you closed, shows the run it was asked for until a newer run of that command starts, and toasts when that run's output is gone. The tab carries the agent's face as its 14px tile, a
violet breathing dot while the shell runs, because it runs on its own and your own run keeps its green, and the command
as its title with a leading `cd … &&` dropped, with the tooltip `Pip's shell · <the whole command>`. A running agent tab
keeps its × slot empty, since a close that killed another agent's build would be too easy, and Stop, an outline button
after the tabs while a running agent shell is in front, is the one way to end it. × comes once it ended or was stopped,
and closing it touches no process. A failed shell gets no red and no failure strip, because it waits on the agent, and its
exit code is in the closing line.

```
GET  /api/dock                                                               ->  DockTab[]
POST /api/dock/shell    {"project":"<key>","folder"?:"<absolute>","cols":<n>,"rows":<n>}  ->  DockTab
POST /api/dock/session  {"project":"<key>","key":"<8-hex>","cols":<n>,"rows":<n>,"typed"?:"/login","window"?:"<id>"}  ->  DockTab, 409 for a window's automatic attach to an offline conversation
POST /api/dock/<id>/close                                                    ->  {"closed":true}
GET  /api/background/shells?keys=<8-hex>,<8-hex>                              ->  {<key>: TaskRow[]}, the shells of each conversation that started one
GET  /api/sessions/<key>/background/<id>/output?from=<bytes>                 ->  {"text":"…","size":<bytes>,"ending"?:{"kind":"exited","code":<n>} | {"kind":"killed","isStopped":<bool>}}
WS   /api/dock/<id>     up: {"kind":"input","data":"…"} | {"kind":"resize","cols":<n>,"rows":<n>}, down: the pty's output
```

A browser lets any site post JSON or open a websocket to `localhost`, and these type into live shells, so every
one of them refuses an origin that is not the sidecar's own. The websocket replays the tab's last 256 KB first,
and closing it leaves the shell running.

### Taking an agent offline

An Individual Contributor or Solution Lead that is done reports it with `sidecar task <slug> post "<what you did>" --finished`,
which marks that post as its report, and waits. Its Domain Lead, a Chief of Staff or you read it and confirm with
`sidecar task <slug> confirm <@name|key>`, or you with `POST /api/tasks/:slug/offline` from the page. The server reads who asks
from the caller's session, so an agent can't confirm itself or a peer, and a Domain Lead only confirms agents of its own project.
It refuses, and stops nothing, unless the agent's last post in the channel is a finished report and nothing is open on it: a turn
running, a command row running or landing, a background task, a workflow, a question or permission card, a raise still waiting
for you, or an escalation. A finished report's own raise does not count. Past that the agent gets one last turn, which says the
confirmation and asks it to keep what lasts with `sidecar remember` first, then for one line and nothing new, and when that turn ends the server stops it, writes an offline line marked
confirmed in the channel and `Took Pip offline` in the workstream's history. The turn is read off the transcript, because a quick
answer ends faster than the busy bus can be polled. A last turn past 2 minutes, or one that opens something, keeps the agent
online and `GET /api/tasks/:slug/offline` says why. A conversation with a terminal attached, a dock session tab or a
`claude attach` process is held, and goes offline when the terminal lets go. Offline is not finished: the transcript, the title
and the place in the channel stay, the workstream's state does not move and an @ wakes the agent.

In the channel a finished report carries a Finished line under its text. On the agent's last post, while it is online, you get
Take offline there, and a later post of the agent takes the press away and leaves the mark. Pressed, the line reads Going offline
and who is reading the confirmation, then Finished and Offline once the stop lands. A refusal says the agent stays online and
nothing was stopped, with a row for each open thing and an Open that goes to its chat or its post, a terminal hold reads Goes
offline when its terminal closes with Keep online beside it, and a stop that did not happen says why.

Only ✅ confirms, and 👍 stays a plain yes. A finished report that is also raised to you is a card tagged Finished with
Take offline beside Open and Reply, which says Going offline while the agent reads its confirmation and goes once it is stopped,
because the stop marks that raise read.

### Stopped on a connection error

A turn that ends on `API Error: Can't reach the API server`, a sleeping computer, a dropped response, a 5xx or a 529 leaves the
conversation stopped, and Claude Code sends nothing on its own after that. The parser now keeps the error row as a `fault` turn
with Claude Code's own words and a cause read off the row's `error` and `apiError` fields, so the chat shows it on a warning tint
with a cloud-off icon, and **Continue** on the last row only, which sends the word `continue` as if you typed it. A later row takes
the button away and the old one goes gray. The press goes through the sidecar's own page only. While Claude Code is still retrying,
about 3 minutes by default, the conversation reads as working and nothing shows.

Only `apiError: connection_failed` or `error: server_error` get Continue. A rate limit, a login failure, no credit, a refused
ask, a prompt that is too long or a missing model read gray with one line on what helps, because Continue would fail the same way.
`error: unknown` stays out with no matching on its text, which means the rare connection error written that way gets no press.

`GET /api/stopped` lists every online conversation whose job is blocked, that is not working, with a connection error as the last
row and nothing queued behind it, across every project. One card, counted once by the Chief of Staff, says how many stopped, name
each conversation and carry **Continue all N**, which answers each one's ask through `POST /api/asks/:id/answer` with
`{ pick: "Continue" }`, checks it again, and sends only to the ones that still qualify, answering a row per conversation:
sent, or `working`, `offline`, `moved` or `failed`. The card then
reads `Sent continue to 2 of 4`, goes after 3 seconds, and when one didn't arrive it stays with only that one and `Continue 1`.
Nothing continues on its own.

### Recently blocked

The first tab of the rules panel, and a row above Rules in the Mode pick, lists what auto mode refused in every session, newest
first. The mod reports each `PermissionDenied` block and the server keeps the list in `blocked.json` in the sidecar's home, so it
outlasts a resume and a restart, which the terminal's own list does not. A row is the model's description, the whole command, the
reason as the terminal writes it, the conversation and the time. Approve writes the terminal's words into that conversation and
starts the turn that retries the command. When the conversation is working the mod holds the retry until that turn ends, and the
row reads `Approved` meanwhile, then `Retrying` once the turn starts. An offline conversation resumes first. Approve adds no rule,
and auto mode checks again, so a row leaves only when the command runs, on its X, or after 30 days. A retry auto mode refuses again
keeps the row and says so, and one the model ended without retrying puts the row back with Approve and a line saying the model
didn't retry it. A removed conversation's row keeps only its X, and Approve takes only the sidecar's own page. A conversation on an
older mod keeps the old retry, which starts a turn at once and never reads `Approved`, until it restarts.

A block also rises as a card with Approve, so you need not open the panel. After a press the card stays and says where the retry
stands, with no button. It counts down like every card, its X leaves the row in the list, and a block older than an hour stays in
the list only. At the third block in a row, or the 20th in all, Claude Code
stops blocking and prompts, and the mod counts the blocks because the prompt carries no count, so that card says it and that Allow
once runs with no classifier, and no button leads.

### The command sheets

`/plugin`, `/mcp`, `/hooks`, `/workflows`, `/tasks` and `/bug` or `/feedback` each open a dialog over the conversation, the one
`/config` uses, so none of them sends you to the terminal. A typed `/plugin marketplace add x` or `/mcp reconnect x` still runs as
a command.

`/plugin` runs `claude plugin` on the server, with `--json` for every change, in the conversation's folder. Installed lists what
you have, Discover what the marketplaces offer, and a press on an installed row says what it adds and what it costs. Install asks
for whom, Update and Uninstall sit on the row, and a plugin from `~/.claude/skills/` has only its switch, because the CLI refuses
the rest. A change reaches new sessions, and Reload runs `/reload-plugins` to bring it into this one. Install and Enable open what
can run, so they ask for your fingerprint with a prompt that names the plugin, and a cancel changes nothing, while Update, Disable,
Uninstall and Reload are one press.

`/mcp` joins `claude mcp list` with the tools this session really has, so a server added after it started reads Not in this
session, a problem comes first and one you turned off comes last. Reconnect, Disable and Enable run `/mcp` in the session, and Log in calls the server's
`authenticate` tool and opens the page it returns, so the tools switch when the browser lands, with no restart.

`/hooks` reads the hooks in the three settings files for the conversation's folder and changes nothing.

`/workflows` and `/tasks` read the `fan` in the job's `state.json`, which is live but holds no description, workflow name or task
id. The mod reports those from the Stop hook. So during a turn a task shows its command, and its Stop works because `fan` has its
id, while a workflow reads A workflow with a dim Stop until the Stop hook names it. Stop calls `TaskStop` as a control at
`session.receive`. Past workflows come from the run files of every conversation in the project.

Claude Code drops a shell from the `fan` once the agent is told it ended, so `/tasks` also lists every shell the conversation's
transcript started with a background Bash call and the `fan` no longer holds, with the command and description from the call and
the end time from the task notice when it was written. A running row from the `fan` wins, a shell is listed once, and a clear keeps
the shells of the earlier transcripts.

Those transcripts are read in the background, 256 KiB at a time, one read in flight per file. A poll of `/api/background/shells`
answers with what is scanned so far, so the first one after a restart is fast and the next one has the ended rows, while a
conversation's own `/tasks` waits for that conversation's catch-up before it answers.
A running row needs the transcript to know its id as a background shell, because Claude Code lists a foreground call over about 2
seconds in the `fan` too, and it shows the transcript's whole command where the `fan` cuts its label.

Every row of `/tasks`, running or ended, is one press target, by click, Enter or Space, that runs `dock.openAgentShell(key, id)` and
opens Run on that shell's tab, while its Stop is its own button and never opens Run.

`/feedback` starts a headless `claude --safe-mode` on the server and sends it `submit_feedback`, so Claude Code's own credentials
carry it and the report holds your words and no transcript.

`/resume` and `/continue` open a sheet of your conversations, newest first, on this project or all of them, 50 at a time. A title is
the name from `/rename` or `--name`, then the model's title, then the last prompt, and the server reads it from each transcript's
first 8 KB and last 64 KB, reading further back when a row holding a whole request leaves no turn in them, cached by size and time.
Prompts are what you typed at the terminal or in the page, never an agent's note. `-p` and SDK conversations,
and those that only ran a command, stay out, and so does one a `/clear` or `/branch` moved on from, because its key now leads to where
it went. Typing searches titles, branches, folders and those prompts, and Search every word runs `grep` over the transcripts in scope.
A press resumes a conversation and leaves yours running, Space reads it asleep, and one already online opens with no second process.
`/resume <exact title or full id>` goes straight to it, and a part of a title opens the sheet searched.

Every write takes only the sidecar's own page, and no sheet needs a restart.

### What a conversation is doing

The board Claude keeps sits above the prompt and reads as the terminal's list does: what Claude is on with its
time and output tokens, up to five open items, then what is left and done, which opens every item. Its first line folds it and
the fold is remembered for every conversation. It goes when everything is done. A team's channel shows its Accountable Lead's board, and a domain's channel its Domain Lead's list with one line per team. With no board the working line carries the time
and tokens. Your message says when you sent it, and a quiet line under a reply says what the turn took,
`Worked 7 min 14 s · ↓ 67k with 3 agents · 01:07`, ending on the time the answer landed, with its date when that was another day, and whose tooltip splits the agents and gives new input, cache reads and cost. A turn you
stopped reads `Stopped after 1 min 12 s · about ↓ 3k · 01:07`. The right of the faces row holds the folder, the branch and any merge request this
conversation opened, then its cost, the board's count, and what runs in the background with its time, its tokens and Stop. A workflow's agents
are listed there and stop from `/workflows`, because they have no id `TaskStop` takes.

The board is read from `tasks/session-<key>/*.json`, the folder Claude Code writes, or from `tasks/<session id>` for a session started on the versions from about 2.1.329 to 2.1.341, which named it by the full id. What a turn took comes from the transcript and its agents' files, so it reads
the same after a reload and past turns have it too, and an agent's tokens belong to the turn that started it even when it ends
later. A stopped message wrote only the figure its stream opened with, so what it had said by then, at about 4 characters a
token, stands in for it. The cost is the one figure the transcript does not hold: the mod takes it at each turn's end and it is
kept in `~/.claude/sidecar/worked/<key>.json`, so a turn from before this has none. While a turn runs the mod counts its steps
and tells `POST /api/sessions/<key>/turn` at most once a second, the exact sum of the finished steps plus the running step's
characters, so the figure is rounded and can jump a little when a step ends. A conversation on an older mod shows the time alone
until it restarts.

The faces row also shows what the conversation has cost so far. Every turn's cost comes from its transcript, each message's
usage at the list price of its model with its sub agents, so an old turn, an offline conversation and a turn still running all
have one. It matched Claude Code's own ledger to the cent on real turns. A model in no family of the list in
`server/utils/sessions/prices.ts` costs nothing, and a newer model of a known family costs what that family's newest does until
the list learns it, so a new model means one line there. The Worked line's tip says so with `priced as Fable 5.2` for such a turn.
A press on a board item's mark offers Todo, In progress and Done. It changes the status field of the real task in
`~/.claude/tasks/<session id>/<id>.json`, atomically and under Claude Code's own lock on that task, through a route only the page
can call. Claude Code reads that file on every `TaskList` and `TaskUpdate`, so it holds no copy that could undo the mark, and no
hook fires on the write. No turn starts: Claude hears the mark as a note at its next request, which is the next step of a turn
that is running and the next turn otherwise. An offline conversation keeps the note in `~/.claude/sidecar/board-marks/<key>.json`
until it wakes. Claude Code deletes every task about 5 seconds after the last one is done, so Undo on the last item puts the whole
board back.

### Running a command from the chat

A press of Run on a shell block in an answer, or a `!` at the start of the prompt, opens a live terminal at the end of the
chat, with a real pty in the conversation's current folder. It stays at the point where it started, so later answers draw
below it and it scrolls away with them, running or ended, even when it lands after a turn that was running and Claude Code
appends its rows below that turn's answer, because the `Ran <id> for <ms> ms from <start>` row carries when it started. It starts at 6 rows, grows to 24 and then scrolls inside. Your keys
stay in the prompt until you click it, a click outside gives them back, and until that click a mouse move or the wheel sends
nothing while the terminal's automatic replies still pass. When it ends its text and exit code reach the conversation in the
rows Claude Code's own `!` writes, and the model answers at once, or at its next turn when `respondToBashCommands` is off. A
press during a turn waits for the turn to end and can be cancelled, and Stop kills everything on its terminal and writes 130
with no turn.

What you type never reaches the model. The server freezes the text at the first byte that carries text, which leaves out
replies, mouse reports, arrows, Tab, a bare Enter and ctrl-c, so the model gets what printed before it, the exit code and
`[The user typed into this command, so the rest of its output is held back.]`, and the rest stays in the page until you reload.
The text comes from a headless terminal reading the normal buffer, so a full-screen program leaves only what printed around it.
Past `bashOutputMaxChars` the model gets the first 2000 characters and a path in the conversation's `tool-results` folder. The
tab stays out of the dock and `events.jsonl`, and `shell-runs.json` in the sidecar's home holds the command and the state and
never the output, so a row can say the sidecar restarted while it ran.

The whole command is always in front of you. A shell block wraps instead of scrolling, a block past 12 rows sleeps until you
read it, a block holding a character you can't see marks it and has no Run, a fence still arriving has no Run, and a command your
Deny holds says so and reads Run anyway, from `$.tool.check`, which runs nothing. A channel post, a quote of a file, a tool's
output and anything an agent relayed get no Run.

### Context by seat

Every conversation the sidecar starts gets a seat in the database: the role it holds and the agent it runs, its project, and its domain for a Domain Lead or Solution Lead or its team for anyone else, plus the ticket it was started for. A team seat keeps no domain, since the team names its own, and a seat with no role is one of yours, such as a plain `/spawn`. `/spawn`, `relay --new`, a Chief of Staff, a domain's or a team's lead, a QA agent and a conversation dropped on a workstream each write one, under the key `claude --bg` prints, since it picks its own key whatever `--session-id` says. A respawn writes none, because the seat follows a conversation through clears, rewinds and respawns along its moves, and a seat written again replaces the one its earlier keys held. The sessions list carries it as `seat`. `sidecar seat` with no place reads any conversation's seat, while a move with a place lands only from a call with no session, which is you, from a Domain Lead when both the seat and the place sit in its own domain, or from a Chief of Staff when both sit in its own project. No conversation moves itself into another role, a conversation with no seat moves none, and a refusal names who may.

A launch takes its model and effort from its seat's role and team, and a running conversation's line, a raise and an allocation read the same seat:

| Seat                    | Line  | Spawn         |
| ----------------------- | ----- | ------------- |
| Individual Contributor  | 250k  | Sonnet high   |
| Accountable Lead        | 600k  | Opus high     |
| Solution Lead           | 750k  | Opus xhigh    |
| Domain Lead             | none  | Opus xhigh    |
| Chief of Staff          | none  | Sonnet xhigh  |

`seats` in `~/.claude/sidecar/config.json` overrides any of it per seat, as `{ "IC": { "line": 300000 } }`, and `allocationCeiling` moves the 600k cap. An explicit `--model` or `--effort` on `relay --new` still wins, and a sidecar job runs on Haiku medium. The prompt row reads the tokens against the line, and past it the arc turns.

An Individual Contributor whose task is research or an investigation runs on the raised seat, Opus xhigh with a line at the allocation ceiling. `sidecar relay --new "<handover>" --team <team-slug> --raised` starts one there, sets its allocation to the ceiling, adds a line to the handover saying its seat is raised and writes a raise in the team's history. It takes the callers `allocate` takes, refuses another `--agent`, `--model` or `--effort`, and prints the raised terms after the key. `sidecar task <team-slug> raise <@name|key>` moves a running one there: the server sends it the model switch the page's picker sends, through the lane's caller check rather than the page's model route, sets its allocation to the ceiling, tells it in one line and writes the raise in the team's history. It refuses a seat that is no Individual Contributor, and a second raise changes nothing and says so. A raise changes no effort, since no control message sets one. `seats.raised` overrides the model and effort, and `allocationCeiling` the line.

When a turn ends with the reading past the line, the server sends `/compact` through the mod. It never does while the turn runs, while a question or a permission waits, or during a clear, and the test is the one the Claude Code restart uses. `SIDECAR_CONTEXT_SWEEP_MS`, `SIDECAR_CONTEXT_SETTLE_MS` and `SIDECAR_CONTEXT_COMPACT_MS` tune it. Claude Code's own auto-compact setting is left alone.

On a team, the Accountable Lead's board drives the rest. A tick compacts the task's Individual Contributor and takes it offline, and its allocation holds across its tasks until `allocate` or a raise changes it. The next task given to it compacts it again, and a send to it waits for that compaction so the task starts on the small context. Every task ticked is a milestone: when the Accountable Lead's turn ends, which is its digest, every Individual Contributor of the team is cleared, and one that was offline goes back offline.

Every send wakes a sleeping conversation before delivering: a relay to a key, an @, a reply, a decision on its escalation. `claude respawn` measured keeping the agent file it started with, so at each process start the mod posts `POST /api/sessions/:key/seat-file`, and when the seat file's hash differs from the last one this key got, the new text is appended to the conversation with no turn. A subagent in a seated conversation runs on `model: "haiku"`, `effort: "medium"` or the mod refuses it and says why. A conversation with no seat is left alone, and so is everything when the server does not answer. An approved `hire` lands in the history of the team's domain, and subagents and jobs are counted as `free-work` in the database.

### Run configurations

The run widget in the window's bar runs the project's commands without leaving the workspace. Its menu
lists the `package.json` scripts and `Makefile` targets of every repo one level under the project's folder,
grouped by repo and then by file, followed by the ones written for the project, with a filter at the top whose
Enter runs the first match. The widget belongs to the project in the bar, so it shows on every screen and the
conversation in front never reorders it: the first `dev`, else the first entry, is the pick until you choose another. A script runs through the runner its lockfile names, pnpm, bun or yarn, else npm, and
a target through `make`. The widget is one pill: the picked configuration, remembered per project as `sc:run-picked`,
with its name and a chevron that opens the list, a breathing green dot while it runs and a red one when its last run
failed, then after a hairline its action. Run (⌃R) starts it, and while it runs Restart (⌘R) and Stop (⌘F2) take its
place, and after a failure Run reads Rerun. The command shows only in the pill's tip and in the list, which marks
the picked configuration with a check. ⌃R and ⌘R step aside while an artifact is in front, where ⌘R reloads
the artifact, and ⌃R stays the shell's history search inside the terminal.

Each run is a tab in the dock's Run tool, one per configuration, running `$SHELL -l -c "<command>"` in the repo's
folder. Restart waits for the old run to end, so a dev server's port is free again, and keeps the tab, which starts
clean. Stop sends Ctrl+C to the run's process group, and after three seconds kills everything still on its terminal. A run that ends keeps its tab
and its screen, marked passed, stopped or failed. No prompt comes back and keys go nowhere, so its last line says
`Process finished with exit code 0`, or the signal that killed it, which counts as failed, and the cursor goes away. A failed one's lines stay out of `events.jsonl`, because a prompt can echo a pasted secret. It shows the lines that name the failure under its
screen, or its last 15 lines when none does, and Send to Claude adds them to the prompt of the conversation in
front as a block labelled with the run.

Ask the Chief of Staff for one opens the door with a draft for the project, and the Chief of Staff writes the
configuration with the CLI, which keeps it in `~/.claude/sidecar/runs.json` by project and tells every open
sidecar through `runs.changed`:

```sh
sidecar run <project>                                            # its configurations, by repo and file
sidecar run <project> add "<name>" "<command>" [--folder <dir>]  # one of its own, run in <dir> under the project's folder
sidecar run <project> remove "<name>"
```

```
GET  /api/runs/<project>                                            ->  RunGroup[]
POST /api/runs/<project>  {"config":"<id>","cols":<n>,"rows":<n>}   ->  DockTab
POST /api/runs/<project>  {"command":"<shell>","folder"?:"<absolute>","cols":<n>,"rows":<n>}  ->  DockTab
POST /api/dock/<id>/stop                                            ->  {"stopped":true}
```

Both POSTs refuse an origin that is not the sidecar's own. A configuration's command comes from what the server
reads, and only the `command` shape carries its own, the way the websocket types into a shell.

### The workstream lane

A workstream is one of two kinds. A permanent one, `kind: permanent` in its stamp, abstracts a part of the project and
never closes, so `done` and any other move to finished or archived refuse on it and says why, and neither the task menu nor
the status strip offers Archive. A temporary one, which is what no such line means, is a spinoff that closes when it ships.

A workstream's life goes through `sidecar task`, which keeps its noun on the command line and which the Individual
Contributors and the Domain Lead call so the logic that comments the board and notifies you lives in one place:

```sh
sidecar task new "Hook that blocks committing settings.local.json"  # an unassigned task with the four parts; prints its slug
sidecar task <slug>                                   # its state, what waits on a decision, your decisions, the history
sidecar task <slug> state waiting --on "the accountant" --reason "they confirm they have the invoice"
sidecar task <slug> assign cela-product              # on Cela, in Product; a project alone takes your domain or its only one
sidecar task <slug> rename "Right-click menu on the Tasks tree"  # a new title, the same slug for a ticket; a team or a domain takes the slug of its new name
sidecar task <slug> describe "The org tree: who shows where and in what order"  # its one line; --clear takes it away
sidecar task <slug> kind permanent                    # or temporary, the default; new takes --permanent
sidecar task <slug> escalate "Which model runs an Individual Contributor?" --options "Sonnet xhigh" --options "Opus" --quote "the text it is about"  # --options a,b splits one-word options only
sidecar task <slug> hire "a tester, to drive the CLI, Sonnet xhigh"
sidecar task <slug> allocate <key> 400k  # an Individual Contributor's line until it is changed, up to 600k
sidecar task <team-slug> raise <@name|key>  # a running Individual Contributor moves to the raised seat
sidecar task <slug> judge "Yours, it sets the budget of every task" --pick 1
sidecar task <slug> judge "The transcripts settle it" --pick 1 --settle  # within the Domain Lead's reach
sidecar task <slug> decide 1                          # or decide "your own words"; --thread <n> names one
sidecar task <slug> decide --told "his own words"     # an agent files what you told it, on your word
sidecar task <slug> done                              # a lead's: a ticket to review at its first tester, else finished; at your own terminal: archived
```

### The ticket board

The window is one frame. A bar runs across the top with Back and Forward, the project in front, the search, the run
widget and the tools, none of which follows the conversation in front. A stripe on the left switches between Org, Board and
Files, with Terminal, Run and Claude at its foot, and a stripe on the right holds the faces of the conversation in front, or
on the board its assistant and the reviews that wait on you. The tree and the main pane sit between them as two
islands, and a line at the bottom says where you are, starting from the project in the bar, how many tickets wait on you and how much of the 5-hour and
7-day plan is used.

The tree shows one project at a time, the one in the bar's chip. Opening a conversation, a channel, a board or a ticket
picks its project, the chip's menu picks another, and leaving a board for Org keeps the project the bar names. The pick
is remembered as `sc:project`. A domain row holds its emoji, and its Domain
Lead's face only while folded since the rows below show it when open, a team row a hash and its name, and a person's row the face, the name, the role and
what the person works on. A team never folds, so its Accountable Lead and its
Individual Contributors are always rows under it. An offline contributor steps behind the team's row into a pill of up
to three sleeping faces and a count of the rest, which names them on hover and shows them in place on a press, unless
it needs you or is the conversation open now. A team row marks only what is the channel's own and no row below
shows, a raise in it that waits on you as Needs you and posts you have not read as Unread, each in the colour of
the agent who wrote it, from the `latest` and `raiser` that `/api/channels` and `channel.changed` carry beside
`raised`, read against `sc:channel-seen`. The mark sits at the right end of a row, and a chevron takes the place of the row's icon
while the pointer is on it. Your room, at the top, opens your Chief of Staff.

A temporary workstream on a project is a ticket, and Board, in the left stripe, shows the tickets of the project in
front in six columns: Backlog, Todo, In progress, Blocked, Review and Done. The project chip in the bar switches the
board to another project. A card holds the ticket or bug
icon, its team, its priority, its title and where it stands, and it is tinted while it waits on you: blocked on your
answer, or at your step of its review. Team and Domain above the columns filter them, and New ticket files a draft in
the backlog. The columns keep one width, so the board scrolls sideways in a narrow window. You drag a card from any
column to any other, and every column but its own outlines itself while you carry it. The card lands on the column's
first state: Todo asks who tests it, or says why when the ticket is not refined or has no team, Blocked sets it
blocked, and Review hands it to its first tester and says so when it has no handoff yet.

A change to a ticket shows the moment you press: a dragged card sits in its new column, a field, a verdict and a new
card show at once, and the server's answer, which carries the ticket as the catalogue lists it, replaces what the
board guessed. A refusal puts the card back with its toast, and a catalogue read that began before the change, or
answers while the server still holds it, never moves the card back. A move is followed by the one read the sidebar
makes on `task.changed`.

A ticket in the backlog carries a label, draft, to refine or refined, drawn as a stepper in its header, and the icon
in the header marks it a bug, which needs no refinement. Priority and Team are set there too. Setting to refine starts
the board assistant's first pass, reading the project's folders and the images pasted into that ticket, in
`~/.claude/sidecar/uploads/<slug>/`, and no other ticket's, with a chat kept with the ticket in the pane beside
it, resumed turn after turn and compacted at 128K. The assistant never writes a file itself. While the ticket is to
refine, every description it gives is written into the ticket by the sidecar, opening on a mermaid diagram of the
flow or the states the ticket changes above the template's four headings, with a line saying its canvas is owed when
it changes a screen or a user flow, and
so is one it gives in answer to your own message in any state, the label and the threads and escalations under the
description kept, and the history says the board assistant wrote it, unless the description changed while it was answering. While the
ticket has no team and is no bug, the assistant also places it, reading the project's domains and teams with each
one's Owns line: work of one team gets that team, and the domain follows it, work across teams gets the domain, and
when it cannot tell it asks you and places nothing. A team on the ticket, set by hand or by the assistant, stays on
every later pass, and the history says the board assistant placed it. When the
description changed while it was answering, the reply carries Use this description, which writes it as your edit. Next to the composer, the session picker sets the ticket's model
and effort, saved with the ticket, and the ring beside it shows how much of that context is in use. A ticket with no
pick runs on your default model and effort, and on Sonnet at medium when none is set.

A restart ends every pass in flight, and a pass the server's own stop cut short keeps no turn, so when the server
boots it starts again each one still owed: the question you asked last with no answer after it, and the first pass of
every backlog ticket to refine that has no assistant turn yet. A ticket whose first pass finished gets no second one.
A pass that fails says in the chat that the assistant stopped and why, and Run it again under it asks the same thing
again.

Todo is the stepper's last step, open on a refined ticket or a bug that has a team, and it asks who tests the ticket:
QA, you, and the pull request's approval where the project's row in `config.json` has `"needsPr": true`. An agent's
move to todo, its Domain Lead's included and a bug's too, is refused with what is missing while the description holds
no visual: a mermaid, svg or html fence, an image, or a link to a page of the design, a `claude.ai` artifact or
design link. Your own move never is. A free
Accountable Lead takes the next todo ticket of its team, by priority and then by how long it waited, and the ticket
moves to In progress. The tasks on the lead's board whose subject starts with `<slug>: `, after any `#<id>` and
`[AI]` the board stamps in front, are the ticket's subtasks, listed in its Subtasks tab and drawn as segments on its card.
A ticket that spans teams is split by its Domain Lead once you mark it refined, with `sidecar task new "<title>" --parent
<slug>`, one ticket per team with a `parent:` line, filed in the parent's domain backlog as a draft. The Domain Lead gives
each its team and writes its four parts from its slice of the parent, then marks it refined, since the parent's
refinement already shaped the work, or sends it to refine when the slice needs its own solution. Each one goes through
todo, review and QA on its own, and a lead plans it like any ticket. The parent's Subtasks tab lists them first, each with its team and column, and the subtask's
header links back to its parent. A subtask has no subtask of its own, so a piece that still spans teams is split from
the parent again. The header also shows the ticket's domain, which follows its team.
The parent follows its subtasks. It moves from Backlog or Todo to In progress once any subtask runs, and to Done once
every subtask is finished or archived, with no review step of its own, because each subtask had one. A parent in Done
goes back to In progress when a subtask is sent back or a new one is added, and returns to Done once that one is
finished again, while an archived parent never moves, because Archived is your mark. Every move lands in its history as
the sidecar's and names the subtasks that made it. The dispatcher never hands a parent to a lead, even
one with a team. The parent's card draws one segment per subtask, green once you sign it off, with how many are.
A todo ticket whose team has no lead, online or offline, makes the sidecar start one, seated in the team and naming itself,
in the project's folder on the lead seat's model, effort and line, once per team, so no second ticket starts another.
The ticket's brief follows on the next sweep. A start that fails leaves the ticket in Todo, logs `[dispatch] <team> got no
Accountable Lead: <reason>`, and tries again after 60 seconds.

The Comments tab, beside Description, holds your directions on how to build the ticket, while the description stays
its context. It is open in every state, lists the comments oldest first with when each was written, and takes a new
one in the same composer as the assistant's chat. They are kept with the ticket in the sidecar's database, as
`ticket-comments:<slug>`, and only you write them. A lead's brief, on the first take and after a send-back alike,
calls the description the context of the work and quotes every comment after it, oldest first, as directions where
the later one wins, and a ticket with no comments gets the brief it always had. A comment on a running ticket goes to
its team's lead at once, naming the ticket, and the log says `[comments] <slug> comment reached <key>`, or why it did not.

A lead's `done` needs the handoff, `<slug>-handoff.md` in the artifacts folder, and moves the ticket to Review at its
first tester. `done` also checks every worktree the ticket was built in: those of the conversation that runs it and of
each owner of its subtasks, read from where their transcripts worked since the ticket moved to running, so a lead in
its project folder still answers for its builders' worktrees. It refuses while one has uncommitted changes or commits
on no remote, naming the git command that clears it, and the sidecar removes each one once its conversation goes
offline, never forced, so only its branch stays. A ticket sent back carries the `git worktree add` that brings it back
in its lead's brief.

At the QA step the sidecar starts one QA agent for the ticket, seated in the QA team on that ticket,
on Opus at xhigh with a 500k line, in the QA team of the ticket's domain. A domain with no QA team gets one the first
time, made by a headless run that reads the project and writes the team's rule with its gates, how to start the app and
the Definition of done. The agent tests the ticket against its description and handoff, then runs `sidecar task <slug>
pass` or `back`, and goes offline after its verdict. It wakes when the ticket comes back to QA, hears your own verdict
on its step if it is still testing, and is removed with its line when you sign the ticket off or delete it. The QA step
in the review rail shows the agent live, and the review rail shows you the buttons on every step: Approve and Send back on the QA step, which moves the ticket to its next step, and Accept and Send back on yours, where Send back needs a note and returns the ticket to Todo with its testers. The sidecar hands it to its
team's lead again, keeping its place by priority and by when it first reached Todo, and the brief carries the step
that sent it back and the note, so no send-back waits on anyone remembering it. Your accept or merge archives the
ticket, a review that ends on QA leaves it in Done for your Sign off, and with no tester `done` lands in Done. Until you
sign it off, a ticket in Done opens on the same rail with one more step of yours, Sign off and Send back, and Send back
there, or `sidecar task <slug> back "<note>"` from you, returns it to Todo with its testers and the note, as from any
step. An agent's `back` on it is refused, and a signed-off ticket is closed, so a change to it is a new ticket.

Edit on a backlog ticket's description opens blocks: typed Markdown shortcuts, pasted or dropped images, two columns,
coloured text, and a mermaid or svg fence drawn under its source. The file stays Markdown, with columns as `::columns`
and a colour as `[text]{.tone-error}`. Blocks open only on a description they write back unchanged, so one with a
table or raw HTML opens in the Markdown source, where ⌘⇧K tunes a paragraph. A link in a description opens beside the
ticket, in place of the assistant.

```sh
sidecar task new "<title>" --bug                 # a bug ticket, in your team's backlog when filed from a team
sidecar task new "<title>" --parent <slug>       # a subtask, its own ticket in the parent's domain backlog
sidecar task new "<title>" --domain <p>-<d>      # a ticket in that domain's backlog, from wherever you file it
sidecar task <slug> label refine                 # draft, refine or refined, in the backlog
sidecar task <slug> priority high                # urgent, high, normal or low
sidecar task <slug> team <team-slug>             # the team whose lead takes it
sidecar task <slug> state todo --testing qa,you  # yours alone; --testing none for no review
sidecar task <slug> pass "<note>"                # the step it is at passes
sidecar task <slug> back "<note>"                # back to todo, with what is wrong
```

Each verb rewrites the stamp in the layout Mode writes, appends to the workstream's history and publishes on the
event bus, so an open workstream updates as it happens. An escalation is a thread on the document with an `ask`
holding its options, the Domain Lead's verdict and pick, and in the end the decision; it blocks the workstream, and
deciding it puts the workstream back to running and tells the conversation that asked, under the `[[sidecar]]`
marker. A hire is the same thread with Approve and Refuse, and blocks nothing. Who called is read off the
conversation's seat: a role makes it that role, and a seat with no role makes it you. A decide is yours alone, so an agent, a
Chief of Staff included, is refused and the question stays open, while your terminal, a conversation with no role and the page
decide. An agent you told your answer files it with `decide --told "<your words>"`, which settles the thread the
way a decide does and is kept in your decisions, but is filed under the agent's own name as `Sol, on your word` in the
history, on the card and on the step, so it never reads as you typing it. Your words, or an option's number, are the
decision, a conversation of yours is refused with `you are <your name>`, and the conversation that asked hears
`<Your name>'s decision, as Sol recorded your words`. A done, or a `state archived`, from a role conversation moves the workstream
to finished, which waits on your mark, and a done typed at your own terminal or from the strip's Archived step is your
mark: the workstream is archived and the history files it as your decision, the way a
decide does. A lead's done on a workstream you already archived leaves it archived, a lead's escalation leaves it archived, and a
lead's `state` to anything else is refused, so only you move it back. `state done` is refused with
the list of states. A judge alone is the Domain Lead's read and waits on you, while
`judge --settle` settles one within its reach the way a decide does, filed as the Domain Lead's decision under
its title, so it stays out of your decisions and a later decide on that thread is refused as settled. `--settle`
with no verdict settles the verdict already standing, which lets an Individual Contributor close one the Domain Lead judged.
Waiting needs `--reason`.

Every verb asks the server through `POST /api/cli/lane/*` under the same `session` field, the same 30 s wait and the same
one path as the channel's verbs below, so a call reads no transcripts and takes about 0.15 s against 0.45 s when the CLI ran the
lane in its own process. The mod pipes each Individual Contributor's turn and what you type to `task --heard`, which no turn or
prompt awaits, so a server that is down costs the turn nothing. It waits in the background and lands when the server is back, and
a turn is lost only when the server stays down past that wait.

Escalate and hire notify you. When a sidecar page is open, the one holding the `sidecar:task-notices` lock
raises a notification whose click opens the workstream's document in the main panel; with no page open, or without notification permission,
it is `osascript display notification`, whose click can only open Script Editor, since macOS ties it to that app.

### The channel

Each team and domain has a channel its conversations share, kept in `~/.claude/sidecar/channels/<slug>.jsonl`
beside the history, one line per post or system line. Nobody types its members in: they are the conversations whose
title puts them under the slug, the Accountable Lead, Solution Lead and Individual Contributors, plus every Domain Lead
and Solution Lead of the channel's domain, and
whoever joined stays a member once offline or retitled, sorted after the ones online, until its conversation is
removed. Every seat sits in exactly one domain, the one its title names or the one that holds the workstream it
names, and never in none: a workstream takes its domain as `assign` puts it on a project, no agent is spawned or
dropped onto one without a domain, and the Desk never starts a Domain Lead without one.
So a domain's channel holds only the Domain Lead, Solution Lead and Accountable Leads seated there, a team or workstream
in a domain takes only that domain's Domain Leads and Solution Leads beside its own seats, and a member whose title
stops placing it in the channel's domain gets one leave line and is out, while a guest stays. The domain's leads hold
no seat of a team, so its seat counts and `sidecar team dismiss` leave them out, and their offline and online lines
go only to the domain's channel. A removed member leaves the list, and the channel answers it apart as `removed`, with its role, title and
the name and icon `agents.jsonl` kept, so its posts still say who wrote them. The channel catches up each time
it is read or posted to, so a member it has not seen before gets a join line, a member whose process ended gets an
offline line, one that comes back gets an online line, one whose conversation is gone gets a single removed line in
place of the offline one, and the workstream moving to archived or back out of it gets an
archive or a restore line naming who moved it. A join line names who spawned the agent, read
from `session.spawned`, which the sidecar records when it starts a conversation for you and anything else records by
importing `Spawns` from `server/utils/sessions/spawns.ts` and calling `Spawns.record({ key, by })`.

A ticket has no channel, because it lives on the board and its team's channel is where it is talked about. Every
channel verb, every channel route and `/spawn` on a ticket is refused with the channel to use, the team's, or the
domain's while it has no team. The channels tickets opened before stay on disk untouched, and the asks, the brief, the
raised marks and a conversation's list of channels skip them.

A guest is the one member a title does not put there. An `invite` line names who invited it, and from then on it
gets what a member gets, an @ and `@all` reach it, it posts and mentions members and its presence lines show, while
it keeps its own title, its row in the tree and its own workstream. Only an `uninvite` line takes it out, since a
member that joined by its title stays until its conversation is removed, and `uninvite` refuses such a member. The user
and a Chief of Staff invite from the sidecar, and the channel's Domain Lead from the CLI, which refuses anyone else.

The first time a conversation shows up online with a title, or its first join line, draws its name and its icon, at
random and once: a short given name no conversation of its project that still exists holds, and an icon from the 64 of the pack. Removing a conversation gives its name back, so the next agent of the project can draw it, and a name never carries a number: once every given name is held the project draws from a reserve of more given names, so a name stays one word. Both are kept in `~/.claude/sidecar/agents.jsonl`
keyed by the conversation's key, so they hold across reloads and restarts, and the server puts them on every
conversation it lists and on every channel member as `agent: { name, icon }`. A Chief of Staff gets neither and keeps
the mascot.

```sh
sidecar task <slug> post "Row menu order: Open, Mention, Reveal. @Pip this one's yours"
sidecar task <slug> post "Folding them with the tree's own row" --thread 9f8e7d6c   # an answer in that post's thread
sidecar task <slug> post "Merged, 0.46 is out" --thread 9f8e7d6c --broadcast       # the same, shown in the channel too
sidecar task <slug> channel --new                  # what is new since your last read; --json for the whole of it
sidecar task <slug> channel --upto 9f8e7d6c        # outside the channel: the one read a mention gave you
sidecar task <slug> react 9f8e7d6c :raising_hand:  # any emoji or :shortcode:; a repeat does nothing, --remove takes it back
sidecar task <slug> invite @Yuki                   # a guest: an @ reaches it, and it keeps its own workstream
sidecar task <slug> uninvite @Yuki                 # takes the guest out again
```

These five verbs ask the server through `POST /api/cli/channel/{post,react,read,invite,uninvite}` and load nothing from
`server/`, so only the server writes a channel, and a read takes about 0.2 s against 0.8 s when the CLI ran the domain in its own
process. There is one path and no fallback. With the server down, the CLI waits up to 30 s (`SIDECAR_WAIT_MS`), asking every half
second, and then exits 1 with a sentence that says so, and nothing happened. An older build answers a route it does not know with its
page and a 200, so only JSON counts as an answer, and that same wait covers the seconds between a fast-forward and a restart. A
post that reached the server is never sent twice: when the connection drops mid-way, the CLI says it may have landed.

Each call carries `session`, the CLI's `CLAUDE_CODE_SESSION_ID`, and the route refuses a call with no such field. The server turns
it into the author. An empty session is your own terminal and a conversation whose seat holds no role is your own conversation, and both
are you. A role in the seat is that agent, whether it is online or a leftover of one that stopped. A key a move left answers as
where it went, and a process on a new id the server is still following acts under the id it held, since that id has no seat yet.
A session nothing on disk knows is refused, so it can never land as you.

A post with no @ notifies no one. `@<name>` delivers it into that member's inbox, which interrupts its turn and, when the
member is offline or its process is down, first wakes it, so it takes the post up in its next turn whoever wrote it. `@all` interrupts every member online but the one posting and wakes no one, since after Stop
all agents one `@all` would restart the whole channel. `@boss` raises it to you: the post counts as waiting
on you, the workstream with it, until you answer in its thread, and your answer is delivered to the agent that asked,
waking it if it was offline, the way a decision reaches the conversation that escalated. A raise notifies you the way
an escalation does, through `channel.raised`. A Domain Lead's `@boss` that names a page in the artifacts folder and no
ticket is refused before it raises, because a proposal is a ticket, and the refusal gives the `sidecar task new` line. An agent can @ only the channel's members and is refused otherwise,
with `sidecar relay --domain <project>-<domain>` named for a Domain Lead or Solution Lead of another domain, while you and a Chief of Staff can @ any conversation, and one outside the channel gets the message with the command for
its one read, the channel up to that message, and may answer in the thread of that mention alone, whether the mention
opened the thread or sits in one of its replies. A wake that fails lists the
member as missed in the post's reach, and the CLI says `woke Tess from offline and delivered it` or `could not wake
Tess from offline, so it never got the note`. An @ to a removed conversation, by its key, or by its name while no live agent holds that name again, is refused
with the reason, since nothing can reach it anymore. A removed agent gives its name back, so an @ by that name reaches a live agent that drew it later. What a member receives says who said it in which channel and gives
the exact command to answer in its thread, with the asking agent's `@<name>` already in it, since a reply with no @
reaches no one. A mention resolves through one function, case-insensitively, `@ALL` and `@Boss` included: a member's
name first, then the name of a member that was removed, which is refused, then a name only one conversation outside the
channel holds, and the eight-hex key always works. Names are unique in a project only, so the channel's own outrank a
namesake in another project, and a name more than one outside conversation holds is refused with each of them, its key
and its project, so you can @ the key of the one you mean. An @ that matches no one is refused with the channel's
members. A mention inside backticks or a code fence is only the word, so a post can write
`` `@boss` `` about the feature without raising anything, and a name with a slash after it, such as the scoped package
`@cela/design`, is no mention either.
A channel's DMs are the relays between two of its members, which `sendToInbox` records as `relay.sent` whenever its
caller passes the sending conversation as `from`, and a channel's own deliveries are its posts, not DMs. The channel
folds them into its own file as it catches up, reading `events.jsonl` only from the offset it stopped at last time,
kept in `channels/<slug>.offset`, so a read costs what is new and the DMs outlive the log. An archived channel refuses
posts.

A reaction is a `react` or `unreact` line in the channel's file, so a reload loses nothing, and it folds onto its post as
`reactions: [{ emoji, code?, by }]`, in the order the emoji and each reactor first came. Any emoji works: the character or
its `:shortcode:` from `gemoji`, which `shared/utils/emoji.ts` parses and names, and a new emoji the data lacks still
reacts, with no shortcode. A repeat writes no line, and `--remove` writes the `unreact`, so a retry never removes one. A
post can be reacted to by a member, you and a Chief of Staff, and never in an archived channel. 🙋 is how an agent takes a post:
a second agent that adds it is told who took it first. A reaction notifies only when it is on a post that mentions you, which
is a waiting `@boss` post. Any emoji of yours on one clears it and takes it out of the Chief of Staff's count at once, and one note follows 3
seconds after the first reaction, `SIDECAR_REACTION_DEBOUNCE_MS` in the server, as `The user answered your @boss in #<slug>: 👍 yes,
on your post <id>: "<text>"`. It carries what stands at that moment, so a ✅ swapped to a ❌ inside the 3 seconds sends one no,
and ✅ and 👍 say yes, ❌ and 👎 say no, and any other emoji says only itself. It wakes an offline author, since the agent waits
on the answer. A later reaction or take-back sends nothing, and a take-back after the note never opens the raise, but taking
every reaction back inside the 3 seconds cancels the note and puts the raise back, because no one has heard yet. A `told` line
marks the moment the note went, and a `heard` line for each emoji it carried keeps it from showing again. A reaction on any
other post notifies no one. An author the note did not reach, because the server restarted inside the 3 seconds or the author
was away, reads the reaction at its next `channel` read, once, under the posts and in `reactions` with `--json`. A raise a
reply already answered gets no note. The fold replays every stored reaction, so a reaction stored before this rule clears its
raise from the next start.

`GET /api/tasks/:slug/channel` answers the members with their role, title, presence, status and agent, the removed
members with their role, title and agent, the lines, the threads,
the DMs, whether it is archived and which posts are raised, and `POST` with `{ text, thread?, broadcast? }` posts as you.
A reply with `broadcast` is one post: it stays in its thread and also lists among the channel's lines, marked `broadcast`
with its `thread`, so it notifies exactly whom the same reply would and only once. `broadcast` without a thread is refused.
`POST /api/tasks/:slug/react` with `{ post, emoji, remove? }` reacts as you and answers the post.
`POST /api/tasks/:slug/kill` takes the workstream's online Individual Contributors offline, never its Domain Lead,
its Solution Lead or a Chief of Staff, and answers `{ killed, refused }`; `POST /api/tasks/:slug/resume` with
`{ keys }` resumes exactly those, which is the kill's Undo. `GET /api/channels` counts the raised posts per channel,
and `channel.changed` carries the new count with every change. The server counts every channel once and keeps
the counts, folding again only the channels a `channel.changed` or `task.changed` named since the last read.

### The channel panel

A workstream's row opens its channel over the main panel, with four tabs: Messages, DMs, Document and Artifacts, the third being
the workstream's document and history as they were. In a domain's or a team's channel the third tab is Scope, which edits that level's document in the rule store, with a Use it for a draft and a Use all for every draft of the project, and above the text it shows who sits in the level live, with the names and tags the tree shows, so the document never holds a name. The `.md` stays under Artifacts. A workstream lands on Messages and a backlog one, which no project
has taken yet, on Document. The channel has no header of its own, since the one top bar names the channel, shows a chip when it is temporary, in the backlog or archived, with no chip on a permanent one, and stacks its
members' icons, the online ones first by name, with who is offline in the tip.

Messages reads like Slack. Each post has the agent's icon, its name, its role and the time, and hovering the name says
what it works on. Posts from one agent that come within five minutes of each other share that header, and the later ones show their time in the gutter on hover. A post always shows its whole body, and a post raised to you and a post after a system line or the New line always open their own header. A thread shows under its post as its count, the faces of up to three who replied and the time of its last reply, and a click opens the pane. A post's text draws as markdown through the same `Prose` the conversation and a Markdown page use, in
the stream, a thread, the raise's notice and the DMs tab: bold, links, quotes, lists, tables, headings and fenced code
with its copy button show as written, a closed mermaid fence draws, and a page's path alone on its line frames. A mention
keeps its colour inside a list or a quote, and one in backticks or a fence stays a word, as the server reads it. Where
plain text is right, the reply-to line, the DMs list and a system notification show the text with its markers stripped. Clicking an icon opens that agent's conversation, which its hover card also offers as a button. Join,
offline, online, removed, archive and restore lines sit centred in small muted type, as "Tess went offline · taken
offline by you", "Tess is back online" and "Lou was removed · the posts stay, and an @ no longer reaches them". Such a line shows only on the day it happened, and `sidecar task <slug> channel` keeps them all. Two or more in a row fold into one muted row that says what happened, as "Eva went offline and came back 4 times, you respawned Elio", with the span of their times, and a click lists each line. A removed agent's posts, reactions and lines stay with its own name and icon, even when it left the channel before it was removed and when a new agent has drawn its name since, grayed out with a short gray bar
under its picture, its icon opens nothing, and a mention of it reads gray. A mention takes the agent's colour when it
reaches a member, gray when it reaches an agent outside the channel and red for `@boss`, and a post that notified
someone says who under it. A post waiting on you is tinted red and nothing more, since any emoji of yours on it clears it, and an
outside mention shows the one read the agent got and whether it spent it. A red New line marks what
came in since you last looked at that channel, kept per channel in `sc:channel-seen`, and your own posts never count.

Under a post, in the stream and in a thread, each emoji reacted with is a pill with its count, yours in violet, and
hovering one shows a dark tooltip with who reacted and the shortcode. Clicking a pill adds or takes back yours. Hovering a
post tints it like a focused one and shows a bar with three quick emoji (✅ 👀 👍, fixed), Add reaction and, in the stream, Reply in thread, and Add
reaction opens a picker with search, the categories and Frequently used, which counts your own reactions, kept in
`sc:emoji-used`. A removed agent's reactions stay, grayed. An archived channel shows no bar.

More actions ends the bar on every post, in the stream and on the parent and each reply of a thread, where Reply in thread is
left out. Its menu opens below the
bar: Open the agent's conversation, which a post of yours or of a removed agent does not offer, then Copy link and
Copy id, which shows the post's id and is the one `sidecar task <slug> react` takes. Copy link puts
`<origin>/#/channel/<slug>/<post>` on the clipboard, and L does the same while the menu is open. The app follows such a
link by landing on the channel, bringing the post to the middle and tinting it for a moment, and then drops the hash. There
is no Edit, no Delete and no Mark unread.

A thread opens in a pane on the right with its replies and a reply box, and Esc closes it. When your answer reaches the
agent that raised it, the pane says it picked it up. Also send to the channel, under the reply box, posts the reply with
`broadcast`, and the stream shows it as "replied to a thread" with the start of the post it answers, which opens the thread. The composer's @ opens a picker on the channel's members, the online ones first, with
what each is doing and an offline one marked as waking, `@all` with how many online it notifies, and up to six agents outside the channel, one read each. An outside
name that another conversation shares goes in as its key, since a member's name wins on the server, and under the box
the composer says who the message will notify. An archived channel is read only, with Restore where the composer was.

The composer and the reply box both attach files the way the prompt does, from the paperclip, a paste or a drop, each a
removable chip with a thumbnail for an image. A file uploads through `POST /api/uploads` and the post goes out with one
`Attached: <path>` line per file at the end of its text, so `POST /api/tasks/:slug/channel` stays text-only and an agent
that reads the channel with `sidecar task <slug> channel` sees the absolute path it can open. Send waits for an upload
in flight, and a refused post keeps its text and its files. In the stream and the thread an image saved in the
sidecar's uploads leaves the post's text for the picture the conversation draws, served by `/uploads/<slug>/<name>`
with its path opening in Files. An agent's `Attached:` image, `.svg` or `.html` draws too, and so does an image path
alone on a line, served by that agent's own conversation, which is the one that can vouch for a path outside the
uploads. The user's files outside the uploads and any other file keep their line.

DMs lists the relays between two of the channel's agents, newest first, and opens one beside the list. You can read
every one, and neither agent is told.

Artifacts lists only what was posted in the channel, with a count on the tab. A page or a plan is posted when a post or a
reply names its path, or its slug on a line of its own. Pages and Plans each have a section with its count, and a row of
48px per artifact: a still thumbnail, the title, who posted it with their icon, and when. Rows run newest post first, an
artifact posted twice is one row on its newest post, and what was built and never posted is not listed. The list comes
from the posts, so a member that was removed still shows on what it posted. A row opens the preview, and Go to post, which
shows on hover, goes to that post in Messages and tints it. The tab has no composer, and a channel where nothing was
posted says so. A conversation's own Artifacts tab does not change.

### The preview

A picture, an `.svg`, a diagram or a framed page in a post, a thread, the chat or the Artifacts tab opens in the preview: a
dark scrim over the whole window (`--scrim` in `@cela/design`, dark in both themes) with the item in front, the post's
author and time at the top left, and the zoom, Open and a close at the top right. A page in a post is a still look with no
card or title bar, whose hover overlay copies the page file's source or opens that file in Files, and a click anywhere on it opens the preview, where it runs in a sandboxed frame, scrolls in
its card and zooms with the buttons or a pinch. A picture and an `.svg` draw at fit, never bigger than a picture is, and
once zoomed they lose their radius and shadow, bleed past the window's edges and drag, and a pinch or the buttons zoom
about the pointer. A diagram has no file, so it has no Open. Esc and a click on the scrim close the preview and nothing
behind it, from inside a page's frame too, and Open closes it and lands on the pane, leaving the channel if that is where
it was opened. Reduced motion keeps the fade and drops the scale.

An `@boss` reaches you wherever you are as a notice under the window's bar: who raised it, in which project and channel,
and what it says, with Open and Reply. Reply sends into that post's thread through `POST /api/tasks/:slug/channel`, then
a toast says whether the agent picked it up, with Open, and Open lands on the channel with the thread open. The notice
leaves when you answer it here or anywhere else, when the workstream is archived, or when you dismiss it. It reads the
channel before it shows, so a raise the bus replays after a reconnect stays hidden once it is answered, and a raise in
the channel you are reading shows only in place. With the app in the background the system notification fires too, and
its click brings up this notice, or the thread when the raise is settled or another reply is in progress. It has no Reply,
because a reply inside a macOS notification needs the desktop shell's own notification.

Back and Forward sit in the tree's top row, right after the traffic lights, with ⌘[ and ⌘] and where they go in their tips. They walk the
conversations and channels you opened, a channel with the thread it had open, skip one that is gone, and keep the last 50.
A web page in front keeps ⌘[ for its own history, and the editor keeps it for outdent.

### The history

Each workstream keeps `~/.claude/sidecar/history/<slug>.jsonl`, one entry a line, from four feeds: every turn an Individual
Contributor ends with an answer, which the mod hands over off `turn.complete` for a conversation whose title holds IC
and the workstream's slug or ticket; status and content changes, from the lane and from Edit mode's saves and Keep;
escalations, verdicts and your decisions; and what you type at an Individual Contributor's own prompt or send it from the
sidecar, while a relayed message stays out, since one from another lead reads the same. A message the sidecar
sends with a workstream's slug, from the Chief of Staff's door while that workstream is open, joins its history whoever it went to. `sidecar task <slug>` run from a Domain Lead also marks
the history read. The door reaches the open project's Chief of Staff and wakes it when it is offline, and its answer keeps what was said before a Stop hook, so a hook's forced extra turn only adds to it.
Your answer to an `@boss` raise that names a ticket by its slug, bare, as `#slug` or in a ticket link, which is how a Domain
Lead's page proposal is checked for a ticket too, a ✅, 👍, ❌ or 👎 still standing when the
3-second reaction note goes or a reply in the raise's thread, joins that ticket's history as your decision,
`You answered in #<channel>: ✅ yes · on "<the raise>"`, with an open link to the post. A reply is filed once, and a verdict
is filed each time it differs from the last verdict filed on that raise, so a reaction taken back and given again adds
nothing, every change of verdict lands as a new decision, and a raise that names no ticket lands nowhere.

History, beside Document in the workstream sheet's bar, opens on where it stands: the fast model's two or three
sentences over the history, cached in `<slug>.stands.json` until the file changes. Below it each entry has its
time, an IC, DL or YOU badge and chips for what it moved, consecutive turns and nearby edits fold into one, a
line marks what is new since the Domain Lead read it, and your decisions filters to those. The entry you pick
opens to its full text in place.

On the document, an open escalation sits above the workstream with its options as one-click choices, the Domain
Lead's pick marked, or your own words, the four parts fold to one line each, and the Individual Contributor's rail row turns
red. Once settled it folds to a row that links to the history, and the strip says it was settled by you. A
waiting workstream says what it waits on, nothing for you to do, and a resumed or archived one says when.

### Projects and their rules

The projects are the `projects` list in `~/.claude/sidecar/config.json`, each
`{ key, name, token, folders, image?, icon? }`, where `token` is the bracketed prefix its conversations' titles
carry, `folders` one or more paths, the first of which is the `folder` everything reads for one place to start, `image` a path to a PNG, an SVG or any picture the tree shows for it through `GET /api/projects/:key/image`, never one the sidecar keeps for itself, and `icon` an
emoji shown when there is no image. A conversation belongs to the project its seat names, and to the deepest project folder holding it when it has no seat. With no list there are no projects. A config that is not valid JSON or a list that does not fit also means no projects, so the server log, `pnpm server:status` and any command that reads the list say which, and a write refuses to replace a broken file.

`POST /api/projects` with `{ name, token?, folders, icon?, image?, rule?: { text, isDraft } }` creates one, deriving the key from the name, and answers with the whole project. `PUT /api/projects/:key` replaces the row with `{ name, token, folders, icon?, image? }`, so a folder is added or removed by sending the new list, and a face left out is cleared. Both answer 409 with a `message` for a folder that is gone, the exact folder of another project, a key or token that is taken, or an image that is not one. A folder nested inside another project's is allowed.

Each project's rules are one Markdown file per level in the sidecar's own store, `~/.claude/sidecar/projects/<key>/rule.md`, `<key>/domains/<domain>/rule.md` and `<key>/teams/<team>/rule.md`, created when the project, domain or team is, a domain's and a team's holding the scope it was made with under `# <name>`, or the draft onboarding wrote. `GET` and `PUT /api/projects/:key/rule`, with `?domain=d` or `?team=t`, read `{ text, isDraft, isDrafting, updatedAt }` and write `{ text }`, and `sidecar rule` does both from the CLI. A rule holds 9,500 characters. Creating a project with no `rule` has Opus xhigh draft its project rule from the folders' `CLAUDE.md` files in the background, and `POST /api/projects/:key/rule/draft` drafts it again, refusing over a saved rule unless the body carries `isReplacing: true`. A draft opens on a `<!-- draft -->` line and loads into no agent until it is saved, so accepting one is a `PUT` of its text.

An agent is a person that outlives its conversation. The first face the sidecar draws for a seated agent mints a person, a `person` document under its own id that the sidecar finds from any key the conversation moved to, through the recorded moves, so a respawn or a clear keeps it, and every change to it is appended to its `person:<id>` stream. A Chief of Staff, which draws no face, and an agent seated before persons existed get theirs the first time anything needs one, and a conversation the sidecar never seated has none. A person holds a memory of facts, lessons and commitments, each dated and sourced, which the agent writes with `sidecar remember` and `sidecar forget` through `POST /api/cli/memory`. The memory holds 6,000 characters as its numbered lines print, so a line past that is refused with the size and nothing is written, and forgetting takes a line out while the stream keeps it with the reason. A person also holds its career, one line per seat it took: spawn when its first face mints it, move and promotion when `sidecar seat` or a ticket's lead changes the place or the role of a seat it held, and respawn and clear on the new key a respawn or a clear moves it to, each with its seat and date. `POST /api/cli/person` reads the person at a key. Removing the key a person sits at archives it, so a later agent with the same name starts as someone new, and removing an old key a respawn left behind keeps it.

A domain or a team renamed with `sidecar domain rename` or `sidecar team rename` takes the slug of its new name, `<project>-<word>` for a domain, and the rename carries everything kept under the old one: the `.md` and its stamp, which keeps the old slug in `was`, the `team:`, `parent:` and `domain:` fields of every stamp that names it, the history and the channel with its catch-up offset, the seats, the rule folder, the team's terms in `teamSeats`, a team change still waiting, the asks and the notices you hid. `sidecar task <old-slug>` still finds it, because an exact old slug resolves through `was` before any guess, and a ticket keeps its slug through a rename.

The New project flow lives in the main panel beside the tree, from the tree's `New project` row and the first screen of a sidecar with no project, and the same flow opens from a project's row as tabs. Folders come from the system's folder picker or a drop, and `POST /api/projects/scan` with `{ paths, project? }` says of each whether it exists, whether it is a git repo, whether it has a `CLAUDE.md` and a README, which project holds it exactly and which project's folder it sits inside. Leaving Folders starts `POST /api/projects/proposals` with `{ folders }`, a job that has Haiku read each folder and Opus xhigh propose the domains, one line at a time, while the rule is drafted from the folders' `CLAUDE.md` files. `GET /api/projects/proposals/:id` reads it, the `proposal.changed` event says when it moved, `POST .../retry` runs only what is left, and `PUT` with new `folders` reads only the new ones. The job lives in the server's memory, so a restart loses it and the flow reads again. The pickers and the drop are the shell's, so on an app older than the plugin each button says Update the app, the tip names `pnpm app:install` only when the server runs from a checkout, which `GET /api/projects/install` answers, and everything else in the flow keeps working.

Nothing exists until Create. `POST /api/projects` then takes `domains?: { name, note?, rule? }[]` as well and answers with the project and its domains, and one `POST /api/spawn` per domain starts its Domain Lead, so a lead that fails can be retried alone. The draft is kept in the app while the flow is closed, and Discard forgets it. A project with one domain shows no domain level.

Opus xhigh writes the proposal in one pass: each folder's digest from Haiku, the folders' `CLAUDE.md` and README files, and for an existing project what Haiku read in its workstreams and channels, in, and a document for the project, each domain and each team, what it owns, what it leaves to others and its rules, and an emoji per domain, out. A document's rules hold only what no file on an agent's path says, what spans folders, what the level decided and how its teams hand work over, because a folder's `CLAUDE.md` loads by itself, so a document names that file by path, copies nothing from it and carries no person's or client's private details, and a project whose own file says everything gets a short one. What the sources do not say is left out, a part with nothing to say goes with its heading, and a document never talks about its own reading. It names no one who sits at the level, because a written name goes stale at the next hire, and no ticket, part, version or task in flight, which belong on the board. Every document lands as a draft, which loads into no agent until it is used, one at a time or all with `PUT /api/projects/:key/rule` and `{ "useAll": true }`. `POST /api/projects/:key/onboard` starts that pass for a project that exists and, with `{ id, emojis?, homes? }`, applies it: folders, face, domains and teams are kept, domains are offered only where it has none, a team with no domain gets a home, and a rule someone saved is never replaced. `sidecar project onboard <key>` does the same in one command and prints what it opened, moved and wrote, and an agent runs it only with `--told "<the user's words>"`, which each domain's and team's history keeps.

The rule editor opens from a project's, a domain's or a team's row and shows what that seat loads, from `GET /api/projects/:key/layers` with `?domain=` or `?team=`: your rules, the project rule, the domain rule, the team rule, the seat file and, for a team, each folder's `CLAUDE.md`, the last read-only with the rows the sidecar does not keep. Only the three rules the sidecar keeps can be edited, and each row says whether a draft holds it out of the agents. A drafted rule shows each line with the file and line it came from until you edit it. The editor asks a seat one question against exactly the layers on screen, through `POST /api/projects/:key/ask` with `{ question, domain?, team? }`, and the answer names the layers it used.

## The desktop app

The sidecar runs only as a small Electron shell around the Nuxt app, packaged to `~/Applications/Sidecar.app`.
A Web artifact is a real top-level page on Chromium, so Gmail, Reddit and anything that refuses framing work,
and the comment layer, the pins and Ask Claude draw over it. Since Electron has no find bar of its
own, ⌘F there turns the title island into one for any artifact, searching the page and its frames, with ↵ or
⌘G for the next match and ⇧↵ or ⇧⌘G for the previous, and a site with its own ⌘F, such as Docs, keeps it. A trackpad pinch magnifies the page the
way Safari does, smoothly and up to five times, without laying it out again, and nothing zooms the app's layout, while a
file preview keeps its own pinch and zoom pill. The tree's top row and the bar over the main panel are the app's title bar, so either drags the
window and a double click there zooms or minimises it as System Settings says, except while an artifact is
fullscreen, since its islands sit over them. The window keeps at least 760 by 560. The traffic lights sit at the left
of the tree's top row, on the room the page reserves for them and reports to the shell, and that room goes while the window is fullscreen, where macOS hides the lights. On first launch the shell copies
your Chrome cookies into its own session, decrypting them with a key it reads from the login Keychain once
(the one macOS prompt you will see), so you arrive signed in to the same accounts as in Chrome.
Re-import Chrome cookies in the View menu reads them again later. The cookies are a copy rather than shared live,
so a session that expires is refreshed by importing again. A site's own sign-in popup, Continue with Google
and the like, opens as a sheet centred over the page with the rest dimmed rather than a separate window,
staying a real child window underneath so the sign-in still completes, though a fresh Google sign-in from
scratch may still be refused inside any embedded browser, with an Open in Chrome item in the View menu as
the escape hatch. A normal quit, ⌘Q or Quit from the menu or the Dock, asks when an agent is online, with Keep running and
quit as the default, Stop all and quit, and Cancel, and it leaves with no question when none is. A logout or a shutdown never
asks, and neither does `pnpm app:install`, which quits the running app by launching it with `--quit`. Force Quit ends the app at
once, since no app can catch SIGKILL, so the agents keep running and the More menu stops them. `sidecar open` opens the app.
The shell is `desktop/`, its own pnpm package: a checkout builds it on `pnpm app:install`, and a release carries it prebuilt.

## Events

Claude talks to the sidecar through events, the way a Kafka producer talks to its consumers. Each
event is one row in the `events` table of `~/.claude/sidecar/sidecar.db`, under a topic, with the
conversation's key, the time and a payload. Only the server opens that database, so every event goes
through it, and it pushes each row to every open window as it writes it, with the row's id as the offset a
reconnect resumes from. The topics and their payloads are `Topics` in `shared/types/events.ts`, and a topic
only exists once it has a parser in `server/db/events.ts`, which refuses a payload that does not fit it.

The database is SQLite through `node:sqlite`, with Drizzle's schema in `server/db/schema.ts` and the
migrations `pnpm exec drizzle-kit generate` writes into `server/db/migrations`, which the server runs the
first time it opens the database. The first boot that finds the old `events.jsonl` or one of the old JSON
stores, such as `web/`, `comments/` or `tracked.json`, imports it and moves it into `~/.claude/sidecar/imported/`.
`config.json` stays a file, because you edit it by hand and the CLI and the app read it without the server.

| Topic                  | Payload                                       | Published by                                                                                                                                                        | What the sidecar does                                                                 |
| ---------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `artifact.created`     | `slug`, `title`, `path`                       | the sidecar, when a conversation's list first records a page it was not showing                                                                                     | Lists the page, and a notification opens it                                           |
| `task.changed`         | `slug`, `state`                               | the workstream lane, for every stamp change and every history entry                                                                                                 | The open workstream reads itself again                                                |
| `task.escalated`       | `slug`, `title`, `thread`, `kind`, `question` | `sidecar task <slug> escalate` and `hire`                                                                                                                           | Shows the escalation and notifies you                                                 |
| `task.decided`         | `slug`, `thread`, `text`, `who`               | `sidecar task <slug> decide`, and a choice on the open workstream                                                                                                   | Settles the escalation on the workstream                                              |
| `ticket.chat`          | `slug`, `live`                                | the board assistant starting or ending a turn on a ticket                                                                                                           | Reads the ticket's chat again and spins the stepper while it refines                  |
| `terminal.changed`     | `following`, `held`                           | the server, when `sidecar terminal` connects, leaves or attaches a conversation                                                                                     | The rail's Attach and a chip's terminal mark                                          |
| `dock.changed`         | `tabs`                                        | the server, when a dock tab opens, ends or its running program changes                                                                                              | The dock's tabs and the shells still running, and each run's status and failing lines |
| `runs.changed`         | `project`                                     | `sidecar run <project> add` and `remove`                                                                                                                            | The run widget's menu reads the project again                                         |
| `projects.changed`     |                                               | a project created or edited through the routes                                                                                                                      | The tree reads the projects again                                                     |
| `rule.changed`         | `project`, `domain?`, `team?`                 | a rule saved, or a draft finishing                                                                                                                                  | A rule on screen reads again                                                          |
| `proposal.changed`     | `id`                                          | a proposal job moving: a folder read, a domain proposed, done or failed                                                                                             | The New project flow reads the job again                                              |
| `conversation.changed` | `key`, `doing`, `asking`, `compacting` while it compacts, `presence` | the turn bus, when a conversation's turn opens or ends, a compaction starts or ends, a question opens or closes, or a kill or a wake changes its `presence` | The tree's marks, working, waiting on you or offline |
| `conversation.unseen`  | `key`, `endedAt`                              | the turn bus, when a turn ends, and again without `endedAt` once the turn is looked at                                                                              | The tree's dot, while `endedAt` is there                                              |
| `agent.changed`        | `key`, `id`, `state`                          | the server, when the mod tells it a specialist's turn started or ended                                                                                              | The specialist's chip and its lead's mark                                             |
| `question.changed`     | `key`, `ref`, `questions`                     | the server, when the mod opens an AskUserQuestion or a permission prompt and again, without `questions`, when it settles                                            | The door and the chat draw the question and its options                               |
| `login.changed`        | `keys`, `since`                               | the server, when the mod tells it a turn failed for want of a login and again when that ask is answered or the login lands, `keys` being every conversation stopped | The door's login card                                                         |
| `message.landed`       | `key`, `text`                                 | the server, when the mod tells it that a session took a sidecar message                                                                                             | The chat shows the message as landed                                                  |
| `usage.changed`        | `key`                                         | the server, when the usage the mod posts differs from the last it held                                                                                              | The plan block and the context meter read again                                       |
| `conversation.rewound` | `key`                                         | `Rewind.rewind`, after it cut the transcript                                                                                                                        | An open conversation reloads from zero                                                |
| `claude.changed`       | `installed`, `latest`, `checkedAt`, `isUpdating`, `output`, `isNew` | the server, when the installed or newest version changes, and for each line `claude update` prints                                                    | The More menu, the config screen and the Chief of Staff's count                                         |
| `claude.updated`       | `isOk`, `words`                               | the server, when `claude update` ends                                                                                                                               | A toast with Claude Code's own words                                                  |
| `relay.sent`           | `from`, `to`, `text`, `slug`                  | `sendToInbox`, for every message whose caller names the conversation sending it                                                                                     | A channel lists the ones between two of its members as DMs                            |
| `channel.changed`      | `slug`, `raised`                              | the channel, for every post, reach and system line                                                                                                                  | The channel reads itself again, and the tree counts its raised posts                  |
| `channel.raised`       | `slug`, `title`, `post`, `from`, `text`       | a post with `@boss`                                                                                                                                                 | Notifies you the way an escalation does                                               |
| `notices.changed`      |                                               | the asks store, whenever a row opens, closes or changes, and `POST /api/notices/hidden`                                                                             | The Chief of Staff's count and the door read their asks again, in every window                         |
| `session.spawned`      | `key`, `by`                                   | `Spawns.record`, when the sidecar or `sidecar relay --new` starts a conversation                                                                                            | The channel's join line names the spawner                                             |

A producer in the server calls `publish({ topic, data })` from `server/db/events.ts`. A component consumes with
`useEvents().on("artifact.created", ({ data, key }) => …)`, typed by topic and dropped with the
component's scope. Every stream the app opens takes a host name of its own under the page's, such as
`stream-1a2b3c4d.sidecar.localhost` on the same port, because Chrome gives one host six connections and a stream holds
one for good, so a page's document, a frame or a picture would otherwise wait behind the streams of its windows. Outside
the app, `/api/events/stream` is plain server-sent events: each message is
named after its topic and its id is the offset to resume from, `?topic=` narrows it, and `?since=` or a
`Last-Event-ID` header replays from an offset where a new connection starts at the end.

Inside the server a write to any transcript reaches `transcripts.on("grew", ({ key, path }) => …)` from
`server/utils/sessions/transcripts.ts`, fed by the one watcher in `server/plugins/transcripts.ts`. The turn
bus in `server/plugins/turns.ts` parses each growth into the chat's turns once and publishes them as
`transcripts.on("turned", ({ key, path, turns, offset }) => …)`, so the chat stream and link adoption read the
same turns instead of each parsing the transcript, and a `turn_duration` entry arrives as an `end` turn that
settles the reply. Whether a turn is open comes from the mod, which posts each main-loop `turn.start` and
`turn.complete`, and each compaction's start and end, to `POST /api/sessions/<key>/running` in `shared/utils/busy.ts`'s
`Edges`, so a row the sidecar appends, a note, a `/clear` or a `/fork` never opens one, and a `/compact` shows its own
`compacting` flag from its real start to its real end. A /clear moves the key with no `session.start`, so the server
carries the mod's word to the new key. A transcript row then only says a question is open: an open AskUserQuestion is
in the transcript as a call with no result, which reads like any tool still running, so the mod tells the server it
waits on you, and that marks the conversation asking. A session whose mod never posted, one started before this
release, keeps the old rule in `BusyRules.next` until it restarts: a prompt opens the turn, and an `end` turn, an
interruption or 2.5 seconds of quiet after a narration closes it, which is why a row nothing answers, such as a
`/clear`'s note, leaves it Working until the next turn ends. Each flip is
published as `conversation.changed`, and `GET /api/sessions/busy` returns the conversations with a turn open,
which the app reads each time its event stream opens. A turn the mod opened before the server restarted was posted to
the last server, so at start the server reopens the turn of every live process whose mod has posted and whose own
status in `~/.claude/sessions` is busy or waiting, timed at that status, and the mod's next edge settles it. A turn
that ends also publishes `conversation.unseen` ahead of that change, and `GET /api/sessions/unseen` returns the
conversations whose last turn nobody opened, each with its end time. `POST /api/sessions/<key>/seen` with the
`endedAt` the window saw clears that turn and no newer one, so a click that races a turn ending leaves its dot.

## Asking Claude

The Chief of Staff's door sits at the bottom right of every screen, the mascot with what the Chief of Staff is doing and
how many workstreams wait in the inbox. The pill and the panel are one surface: a click on Ask grows the pill's box into
the panel's with the drawer curve over `--duration-base`, the collapse shrinks it back over `--duration-snappy`,
the panel's height eases the same way as its content grows, and reduced motion leaves only the crossfade. ⌥↵ and
esc open and close it at once, since the motion contract never animates a keyboard toggle. Ask, or ⌥↵, opens it on the open project's Chief of Staff,
awake or asleep, and what you write goes to it through `/api/sessions/:key/message`. What you are looking at, the
conversation in front or the workstream in front, is offered above the field as a dashed suggestion and never goes with
a message by itself: a click on it, or taking one of the prompt's suggestions, makes it the chip that goes with
your message, × takes it off, and it starts again as a suggestion whenever what is in front changes. A workstream's
slug goes with the message so it lands in that workstream's history. The door follows the Chief of Staff's turn off the conversation bus from a snapshot of its
transcript, so the Chief of Staff's face in the door's head and the step line under your message say what it is doing now, reading a file, running a
command or thinking, and that line breathes until it answers. Whether it works is read from
`conversation.changed` for its key, and only the last open message carries that line. A message sent while it is
mid-turn shows as queued until the queue hands it over, and once handed over it joins the turn already running, so
the earlier message loses its line and the one answer lands under the last. Beside that it shows a receipt for each workstream it moves, with Undo when it took one out of the inbox. A receipt keeps only the slug and the state change, and reads the workstream's project and title from the catalogue each time it is drawn, so an assign or a rename after the move shows at once, and a workstream that leaves the catalogue keeps the last title it had. Then comes its answer, and the question it asks
back in amber, with an AskUserQuestion drawn whole: its header, the question, each option with its description,
and whether it takes one pick or several. Each question ends on a free text row, as in Claude Code, and a permission
prompt has none. Clicking an option answers it, Enter or Send answers with the typed words, a multi-select collects its
picks and any typed words and sends them on Send, and several questions go back together once each has a pick, posted to
`POST /api/asks/question:<ref>/answer` with the call's tool id and the answers keyed by question text. The door and the
chat learn the question from `question.changed` into one `$questions` store and draw it with the same
`QuestionAsk`, so a pick in either closes the other. The mod hands
them to the waiting call, so the terminal's dialog closes and the model reads the same result a pick in the
terminal gives. The terminal stays a place to answer, with an Attach beside the options, and whichever answers
first wins. A message typed in the field still waits in the queue behind the open question, and an answer
the session never takes, one with no sidecar mod or already answered, says so and points at the terminal.
The block goes back to working once the answer lands. The header's Chief of Staff name opens a menu with every
Chief of Staff, each with its mark from the turn bus, as the tree draws it, and its key. Each project has its own
Chief of Staff, a conversation seated EA on that project, and `POST /api/assistant` takes the open project's key, or
the configured home's with none, and wakes that project's Chief of Staff and delivers while it exists, so your message
lands in the same conversation with its whole history. A project with no Chief of Staff starts one on the first
message through the same route, which runs `claude --bg --agent executive-assistant` seated on that project in its
folder, and no other project's starts. The agent and the home are set by `assistant: { agent, project }` in
`~/.claude/sidecar/config.json`. An @ in the field lists everyone in the tree, and picking one writes their
title and key into the prompt, so Chief of Staff knows whom you mean while the message still goes to it. Route the
backlog, a chip of the empty door, asks Chief of Staff for one route ask that holds every unassigned ticket.

A file pasted or dropped into the field, of any type, uploads to `POST /api/uploads?name=<file name>`, which saves
it under `~/.claude/sidecar/uploads/door/` with its own name made safe and a `-2` when that name is taken, keeps the
20 MB cap, and returns its absolute path. The field shows it as `@name` drawn as its own mark, a paperclip in the
info tint, which the conversation picker never reads as a pick, and the message carries one `Attached: /path` line
per file still named in it, never the file's content, so the Chief of Staff reads it with its own tools. An image shows
above the field as a thumbnail chip with its name and a ×, which takes its `@name` out of the text, and hovering it
previews the picture.

A selection's Ask Claude chip asks a blank Claude on the side: it opens a side question card where
you picked, under the lines in Review and Files or in an artifact's margin, and posts to
`POST /api/sessions/<key>/ask`. That is a fresh `claude -p` on Sonnet with no conversation and none of your configuration (no setting
sources, hooks, MCP servers or slash commands), whose only tools are Read, Glob and Grep in the session's
folder, plus the picked file's folder through `--add-dir` when it sits outside. It stops after 8 turns or
two minutes, and with the session's folder gone it reads nothing. Its first question carries the place
and the picked lines numbered from the file, so a "line 14" in the answer is the file's line 14, and Send
to conversation hands the place, a short quote and the exchanges over as your next message, with
whatever is still in the field as its last paragraph. The threads live in the `$sideQuestion` store, in
memory only like `/btw`.

## The mod

Typing in a session's prompt points the sidecar there, at most once every two seconds, and never
holds up a keystroke, and the page ignores that point, as the follow section below says. Each turn also leaves an empty `~/.claude/sidecar/conversations/<session key>`, which
is how the sidecar still lists a conversation after it has ended. A turn that ends on the main loop with an
answer, and a prompt you type, go to `sidecar task --heard turn` and `--heard message` on stdin, which keeps them
only for an Individual Contributor's conversation, in its workstream's history. A subagent's or a teammate's turn
start and end go to `POST /api/sessions/<key>/agents` as `{ id, state }`, `working`, then `idle`, or `offline` when the
turn was aborted, since `$.agent.list()` has already dropped a finished subagent by its `turn.complete`. The review
module's `turn.start` and `turn.complete` hooks hand them over, because a plugin hooks each event once.

An AskUserQuestion call races its own dialog against the door. The mod's `tool.call` hook opens the question
with `POST /api/questions/<tool id>` and the session's key, which the server publishes as `question.changed`
and lists at `GET /api/questions`, runs the dialog, and at the same time long-polls
`GET /api/questions/<tool id>/answer`, which the server holds for 20 seconds before answering empty. An answer
the door posts within those seconds, or in the two after one ends, comes back to the hook, which returns it as
the tool's result and so closes the dialog. However the call settles, a pick in either place or Esc
interrupting the turn, the hook closes the question with `DELETE /api/questions/<tool id>`, which also ends its
poll. With the sidecar down it tries again every five seconds, and the dialog answers as it always did. A sidecar
that restarted under an open question has forgotten it and answers the poll with a 404, which makes the hook announce
the question again, so it is back in the list within five seconds of the server being up and takes a pick at once. The
server answers a body it cannot read with a 400, and the hook's rest between retries is a `sleep` process, because a
hook's ten second budget counts a clock wait and no other call.

A tool use that needs your permission runs the same race. The mod's `classic.PermissionRequest` hook, which the engine
runs beside the terminal's dialog, opens a question headed with the tool and asking what it runs, a command, a path or
a URL, under a `permission-<uuid>` ref, with Allow once, Allow always and No. Allow always shows only when the engine
suggests rules, and says where they land, as `Allows Bash(git push:*) in your local settings`. A pick comes back as
the hook's `decision`: Allow once allows the call, Allow always allows it with the suggested rules as
`updatedPermissions`, and No, or any answer it does not know, denies it. The chat draws the question under the newest
row, and the door draws it for the Chief of Staff. The engine leaves the hook running when the terminal's dialog is answered Yes, so the hook ends its wait
when the tool's `PostToolUse` or `PostToolUseFailure` arrives with the same tool and input, or at the turn's `Stop`,
and a No or Esc in the terminal aborts it. AskUserQuestion and ExitPlanMode keep their own flows, because the engine
ignores an allow for a tool that needs the person.

Neither ask needs a terminal. In a `claude --bg` conversation with nothing attached the dialog sits on Claude Code's
own background screen and the registry says `waiting`, the same two hooks run, and a pick from the chat or the door
settles the call and the turn goes on, however long the ask has waited.

A message the sidecar delivers is unwrapped by the `session.receive` hook, which then tells the sidecar with
`POST /api/sessions/<key>/landed` and `{ text }`. That call never holds the delivery up, and with the sidecar down
the chat falls back to the transcript. Claude Code drops a message that repeats the last one its sender sent that
session, and its notice of the drop is throttled, so most drops leave one trace only: Claude Code writes a
`queue-operation` enqueue record to the transcript for every message it keeps, and none for one it drops. The delivery
waits for the landed answer, up to `SIDECAR_VERDICT_MS` (three seconds by default), and then for the enqueue record,
up to five seconds, since under load the record can come seconds late. A kept message returns as soon as its record
is written, so only a real drop waits the full five. A message that landed with no record after it comes back as
`{ delivered: false, reason: "dropped-as-repeat" }`: the prompt, the door and a workstream's message box
keep your words and say to change them, a channel post lists the member under `repeated` and its author reads that
Claude Code dropped it, and `relay` prints `dropped`. A control such as Stop never waits, since the mod takes it itself.

Review's list has two tabs, To review for the ledger described below and Git for the repo as git sees it.
`server/utils/git` is the one place the server runs git, and the client never does. Git lists the working tree
against HEAD, staged and unstaged apart, the branch with its upstream, and in a worktree the commits and files since
the merge base with the base checkout's default branch, with the base read from `git worktree list`. The button pushes
the worktree's branch to the default branch on origin as a fast-forward, then fast-forwards the base from origin, and
runs `pnpm install --frozen-lockfile` there when the commits change `pnpm-lock.yaml`, so a refusal from a hook or from
a moved main leaves the base untouched. A base with no remote lands alone. It never forces, resets or skips a hook,
and each step shows the command it ran and what git answered.

Under the Working tree chip the Git tab is one tree with a box on every row, a hunk's box in the viewer's seam and a
box per line when a hunk mixes two things, and what is checked is what is staged. `Commit` runs the repo's hooks from
a message field that can draft from the staged diff with the fast model, `Commit and push` runs part of the same
landing under one confirm and, when a check of that landing already fails, says so on the button and offers `Commit
alone` with nothing committed, Amend only offers a commit that is on no remote, and a roll back keeps the discarded text
in `~/.claude/sidecar/rollbacks` so Undo restores the file and its stage. A press carries the head and a hash of the
index, and the server answers 409 when either moved, because an agent can be writing in the same tree. By turn groups the changes by the turn of the conversation that made
each line, read from the transcript, so one box stages what one turn did across every file it touched. A commit that has not left this repo can be undone,
which is `git reset --soft HEAD~1`, so its stage and its message come back as they were.

The Log chip puts the graph in the main panel with the commit's files in the list and its diff below, a hollow dot being
what is only here, so what a push would send reads at a glance, and it filters by branch, author, path and text or hash.
Blame runs in the viewer at the shown revision. The branch name opens Branches: switch, a new branch, rename, compare any
two and Update, which is a fetch and a fast-forward, and a diverged branch is shown and left alone. A switch runs only on
a clean tree, because git would otherwise carry changes onto the other branch under an agent. Another branch in the base
pushes to its upstream, or publishes when it has none. The Worktrees chip lists every worktree with its conversation and
whether it landed, and one with no changes and nobody online can be removed, with the branch and its commits kept. A confirm that
moves the base names who stands on it. None of this forces anything, and a refusal shows the check that made it. A
commit made by a conversation shows that conversation in the log, matched from the commands in its transcript, and one
press opens that turn in History.

The server keeps the review the sidecar's Review face shows, and the mod only forwards to it through
`sidecar claude plugin review`. Before Claude's first edit to a file, through Edit, Write, NotebookEdit or a
shell command, the server stores what the file held, and each turn it records which files moved, in
`~/.claude/sidecar/review/<session id>/review.json` beside a `blobs/` folder of contents by hash. Every
forward names the live session id, because a `/clear` carries on under a new id with no `session.start`, so
the review moves to the live id and reloads what is on disk. An edit waits at most two seconds on a server
that does not answer, then runs unreviewed. Review's approve and reject, for lines, hunks, files or a whole
folder, arrive as relayed messages whose whole body is the action's JSON, which the mod takes out of the
conversation and forwards, so the server stays the only writer, and the notes it answers with, such as which
files a reject changed, land in the conversation. Every decision keeps both sides of what it touched, so Review's ⌘Z undoes the last one
and ⌘⇧Z redoes it, up to 50 back, unless Claude edited that file since. A decision over several files is
labelled by how many and the folder they share, as in `approving 8 files in .claude/hooks/`, so the undo
tooltip stays one line.

A message that fails with "Not logged in · Please run /login" runs again by itself once a login lands, in
`hooks/login.ts`. Claude Code reads a new login on the next message, a spare process from before the login
included, but it never runs the failed one again. So when a main-loop turn ends in an error while
`$.session.authorize()` holds no login, the mod keeps that message and asks every 3 seconds, and the first answer
with a login submits it again as your words. A later message that gets an answer drops it, so nothing runs twice.
Only the text runs again, not an attached image. A login from your terminal, the dock or another conversation all
count, because the mod asks the session and not the file.

The sidecar URL is the `url` option in `/config`, `http://sidecar.localhost:4747` by default: its own name
and port, so it never shares an origin or a port with another app on `localhost:3000`. The name needs no
setup, because Chrome, curl and Node resolve any `*.localhost` to this machine and the dev server accepts
those names; the port is `devServer.port` in `nuxt.config.ts`. Typing's point goes to `localhost` on the
same port, and the CLI gets the option as `SIDECAR_URL`.

```
POST /api/follow  {"key":"<8-hex session key>","source":"claude"|"prompt","face"?:"files"|"history"|"review","slug"?:"<artifact>"}  ->  {"listeners": <open pages>}
```

The sidecar keeps the latest target in memory and streams it to every open page on `/api/follow/stream`,
and a page that connects later gets it first, so `sidecar open` lands in an app it has just launched. The sidecar
no longer reads Terminal: a new osascript every second left WindowServer about one Mach port each, and after
about 100 awake hours WindowServer ran out of ports and macOS logged the user out.

A move by typing or by Terminal's tab no longer switches the sidecar: the page follows only what Claude points it at,
`source: "claude"`, so an explicit `sidecar open` always lands, and so does Listening, which has no
conversation of its own to stay on. The switching mode, with Follow terminal at the top of the tree and its Your
terminal moved card, is gone, and `sc:follow-mode` in the browser is no longer read.

What the sidecar sends a session, notes and Review's buttons alike, opens on a `[[sidecar]]` line
(`[[cc-sidecar]]` and `[[mode-relay v1]]` before it, still read) and reaches Claude Code as a peer message.
The line carries `slug=<slug>` when the message is about a workstream and `from=<key>` when another conversation sent it.
The sender is an explicit `from` on `sendToInbox` and `deliver`: the CLI passes its own conversation, read from
`CLAUDE_CODE_SESSION_ID` at its edge, the server passes an agent's key for an agent's post, and what you send from the
page carries none.
Claude Code frames a peer message, with the "Another Claude session sent a message:" line above it and the
"This came from another Claude session" paragraph below, only when it stores the row, after
`session.receive` has run. So the mod's `session.receive` drops the marker and its `session.append` takes
the frame off the row, and the conversation shows only what you wrote. A Review action, the chat's Stop, its
model and its commands are the whole body under the marker, run by `session.receive` and never shown; a note
that only quotes one is left alone. Stop aborts the main loop's running turn, whose id the mod holds from
`turn.start`, and a model runs `/model` with it once the session is idle. A command runs `$.command.run` with
its name and arguments, so the session writes the rows the terminal would, and one the session refuses is written
as a command row with the engine's reason under it. `commands` has the mod post the session's `$.command.list()`
to `POST /api/sessions/:key/commands`, with the plugin each command comes from, and the server adds the screen each
builtin draws and the aliases the engine lists under one name, and the mod posts it unasked when a session with a person at its prompt starts. That turn id and the delivered bodies waiting for their rows live in the session state,
so a reload of the mod keeps them:

```
[[sidecar]]
{"do":"approve"|"reject","paths":[...]}
{"do":"accept-lines"|"reject-lines","path":"...","old":[1-based],"new":[1-based]}
{"do":"undo"|"redo"}
{"do":"stop"}
{"do":"model","model":"claude-sonnet-5-5"}
{"do":"command","name":"compact","args":"keep the plan"}
{"do":"commands"}
{"do":"breakdown"}
```

## A throwaway server

The live `~/.claude` has one server. A server that starts on it while another one listens on the sidecar's port exits
before any plugin starts a sweep, printing `[server] the sidecar already runs on ~/.claude at
http://sidecar.localhost:4747, so this server exits before it sweeps beside it`, with a pointer to this section. That
check is `server/plugins/server.ts`, which `nuxt.config.ts` lists before the scanned plugins.

A throwaway server tries a ticket without touching your board. It runs `pnpm build`'s `.output-check` with its own
`CLAUDE_CONFIG_DIR`, whose `sidecar/` holds copies of `config.json`, `projects/` and the artifacts it needs,
and it starts from `env -i` so it carries none of the calling conversation's `CLAUDE*` variables. A server whose
config root is not the default `~/.claude` runs no sweep, because a copy of the config still names your repos and
conversations, so it dispatches no todo ticket, starts no QA agent, restarts no conversation and runs no git on a ticket's
worktree, and every timer a plugin sets goes through `sweepEvery` in `lib/sidecar/paths.ts`, so a sweep added later
skips a copy too. It starts no conversation either, so a Domain Lead, a Chief of Staff or a `sidecar relay --new` each logs
`[launch] <title> not started: a test server starts no conversation`. With `SIDECAR_LAUNCH=echo` the server logs `[launch] echo` with the title, agent, model and effort
it would start as JSON, and hands its caller a made-up key, so a test sees what would start with no agent. The board
assistant and every other headless pass need your login, which lives with the real config, so `CLAUDE_BIN`
points at a wrapper that drops `CLAUDE_CONFIG_DIR` for `-p` runs only. Listing conversations, MCP servers
and plugins stays on the throwaway's own config, and every other call, such as starting, waking or stopping a
conversation, fails. The server passes its own `CLAUDE_CONFIG_DIR` to every call, so even without the wrapper
nothing reaches your conversations.

`SIDECAR_HOLD_WRITES_MS=3000` makes a throwaway server wait that long before it answers any request that is not a
read, which is how a click's speed is tried against a slow server. The live server ignores it.

```sh
T=/tmp/try; mkdir -p $T/claude/sidecar/artifacts
cp ~/.claude/sidecar/config.json $T/claude/sidecar/; cp -R ~/.claude/sidecar/projects $T/claude/sidecar/
cp ~/.claude/sidecar/artifacts/{<team>,<project>-<domain>}.md $T/claude/sidecar/artifacts/
cat > $T/claude-bin <<'EOF'
#!/bin/sh
case "$1" in
  -p) exec env -u CLAUDE_CONFIG_DIR -u CLAUDE_BIN ~/.local/bin/claude "$@" ;;
  agents|--version|mcp|plugin) exec ~/.local/bin/claude "$@" ;;
  *) echo "a throwaway server starts no conversation: claude $1" >&2; exit 1 ;;
esac
EOF
chmod +x $T/claude-bin
env -i HOME="$HOME" USER="$USER" PATH="$PATH" CLAUDE_CONFIG_DIR=$T/claude CLAUDE_BIN=$T/claude-bin NITRO_PORT=4848 SIDECAR_ROOT="$PWD" node .output-check/server/index.mjs
env CLAUDE_CODE_SESSION_ID= SIDECAR_URL=http://localhost:4848 CLAUDE_CONFIG_DIR=$T/claude sidecar task new "<title>"
```

A screenshot that needs a real board, with its tickets, channels and history, takes a copy of `sidecar.db` and the
artifacts. `.backup` copies the database whole while the live server writes to it, which a plain `cp` of the file
without its `-wal` does not. The copy shows the board as it was at the copy and moves nothing on it, because no
sweep runs there.

```sh
sqlite3 ~/.claude/sidecar/sidecar.db ".backup $T/claude/sidecar/sidecar.db"
cp -R ~/.claude/sidecar/artifacts $T/claude/sidecar/
```

`tools/shoot/screen.ts` takes that screenshot, of a page served on this Mac only, in a headless Chrome started at twice
the scale, because a scale emulated over CDP misses a framed page, which runs in its own process and then lays out at half
its frame. That Chrome composites in software, because SwiftShader composites on the CPU and starves a framed page of
frames, which then shoots blank. It saves the shot by the file name `--out` gives into the `shoot` folder of the system
temp dir, never anywhere else. Outside the Electron shell the app finds no bridge, so the page gets one that opens no
windows, and the theme is stored where the app's boot script reads it, so one run per theme compares light and dark at the
same size. Steps run before the shot in the order given: `--click`, `--hover` and `--focus` take a CSS selector, `--press`
a key such as `Mod+Shift+F`, `--type` text and `--wait` milliseconds. `--scroll end` scrolls the scroller under the middle
of the window to its end and shoots once it holds there across two reads a second apart, so the end of a long page in the
reader shows at a normal window size; when no scroller holds at its end within 20 s, it exits 1 and saves nothing.
`--state <area>/<id>` opens a state of the capture run instead of a bare URL.

```sh
node tools/shoot/screen.ts http://localhost:4848/c/<key> --size 1100x1300 --theme dark --out dark.png
node tools/shoot/screen.ts http://localhost:4848/c/<key>/<slug> --size 1512x949 --scroll end --out end.png
node tools/shoot/screen.ts http://localhost:4848 --state frame/more-menu --size 1000x949 --hover '[role="menuitem"]'
```

The capture run, `tools/shoot/run.ts`, shoots every state of the folders `tools/shoot/frame/`, `board/` and `chat/` at
each width and theme, each in a fresh browser context with reduced motion, into a folder outside the checkout with an
`index.md` that names the screen, the state, its steps, the size and the theme. A state is a path and its steps, and a
run of one area or a few states with `--only` replaces only their rows in the index. A shot only reads: any request to
`/api/` that is not a GET, HEAD or OPTIONS, or the search and diagram POSTs, is refused and named in its row, so a step
never writes into the server's copy of the board.

```sh
node tools/shoot/run.ts http://localhost:4848 --out /tmp/shots --area frame --only more-menu --width 1000,1512
```

The compare, `tools/shoot/compare.ts`, reads two folders the run wrote and lists in `compare.md` each shot whose pixels
differ, by state, width and theme, with the count of changed pixels and the box they fall in, and names a shot that is in
one folder only. A pixel counts as changed when a colour channel moves by more than the tolerance, 24 of 255 by default,
so anti-aliasing stays out while a label that moved one pixel still shows as a thin box. Each shot carries the boxes
where the page drew a clock, an age or the usage meter, measured as it is shot; the compare leaves them out and lists
them beside the shot.

```sh
node tools/shoot/compare.ts /tmp/shots-before /tmp/shots-after --tolerance 24
```

The write set, `tools/shoot/writes.ts`, presses the acts that write, which the capture run refuses: File it, a ticket's setting, a team's Restore, a reaction, Approve and Reject, an icon pick, Roll back, Push, Add a folder and the like, each in `tools/shoot/acts.ts`. It takes no address and no port. Before each press it builds the write seed again with the sweep folder's `seed-write.sh`, a made-up project whose repository and bare remote live in that folder, starts its own server through `serve.sh` on a free port, checks that `servers.sh` lists it on 127.0.0.1 with the stand-in shell, presses, shoots and stops it. Only the writes listed in `acts.ts` pass, every other write is refused and named as in the run, and its `index.md` says for each act whether its write was sent.

```sh
node tools/shoot/writes.ts --sweep <folder with serve.sh and seed-write.sh> --out /tmp/writes --only team-restore
```

## Who reaches the API

Every `/api/` route answers the sidecar's own hosts and nothing else, which `server/middleware/cors.ts` decides through
`shared/utils/own-host.ts`. An allowed `Origin` is `sidecar.localhost`, `localhost` or a `stream-*` host under either, over
http on the port the request came in on, and `Access-Control-Allow-Origin` echoes it. Any other `Origin` gets 403 on a read
and on a write. That includes `Origin: null`, because a sandboxed frame on any site sends it, so a page opened from
`file://` can't post here either.

A few writes answer the page alone, through `server/utils/own-page.ts`: a card's answer, the rules and `/config` writes,
the routes under `/api/tasks` that write as you, which are `POST /api/tasks` and `POST /api/tasks/:slug/channel`, `/react`, `/invite`,
`/uninvite`, `/decide`, `/kill` and `/resume`, `PATCH` and `DELETE /api/tasks/:slug` and `PUT /api/tasks/:slug/description`, and
`POST /api/sessions/:key/command`, `/model` and `/stop` refuse a request with no `Origin` as well, while the mod's own
`POST /api/sessions/:key/defaults` stays open, and `POST /api/sessions/:key/message` and `POST /api/sessions/message` deliver one
with no marker, so Claude Code stores it framed as another session's and it never reads as your words or runs as a control,
and they refuse one whose text opens on the marker. The page's own message and your decision on a card also carry
`from_plugin: "sidecar-page"`, and a channel note you caused from the page, by a post, a thread reply, a card's Reply or a reaction, carries
`sidecar-channel-user`, which still draws as a note, and the mod reads either at `session.receive`. A delivery reaching a running
turn comes through door `delivery`, whose origin says only `peer`, so what the mod read decides: your words are rewritten to what
Claude Code gives the model when you type at your terminal during a turn, under the id Claude Code gave that reminder, and a relay,
an agent's channel note or a message with no page Origin keeps the frame with its warning. The server's own notes in your voice,
the Desk's handoff and the note to a lead about a `/spawn`, are not words you typed, so they keep it too.
This is a speed bump and no wall, because an agent runs as the same user and curl can send any header, but faking one is a
deliberate act the classifier can read. `sidecar relay` and the channels write to the session's socket with the marker as before,
and a relay from another conversation opens on its name and key, as `Jude 19384d90:` on the first line, or the key alone when
`agents.jsonl` has no name for it. `shared/utils/signed-relay.ts` holds that line, so the chat draws the row as the agent's,
and `relay --new` puts it on a first prompt too. A relay with no sender is you at your terminal, so your words stay as they are.

A change that loosens what can run without asking takes your hand as well: adding an Allow, removing a Deny or an Ask,
`/config` setting the default mode to anything but default, plan or dontAsk, turning on auto mode during plan or Dynamic
workflows, changing `sidecar.url`, Install and Enable on `/plugin`, and Allow always on a permission card when it writes a lasting rule. Anything that tightens stays one press,
so Undo follows the same test, and so does a card's Allow always when all it writes stays in the session, which the mod marks
with `isSessionOnly`. A prompt always names what the touch approves, so Allow always on a card the server no longer holds
refuses rather than asking blind. A dismissal takes it too, because it removes conversations: Approve on a dismissal's card
asks once for the whole list after every target is checked again, and only your own terminal, a call with no session, lands
at once. A card's Allow always and a dismissal's Approve are options of an ask, so `POST /api/asks/:id/answer` asks for them,
and your own changes on the settings page ask directly. An agent's `sidecar agent offline`, `stop`, `resume`, `restart`,
`respawn` or `tier` asks directly too, through `POST /api/cli/agent/control`, which knows the caller from its session. The prompt
names the agent, its seat, the act, the conversation, a respawn's or a tier's model and effort and the agent's reason, and on your
touch the server runs what that button of the page runs and writes a line in each channel the conversation sits in, saying
who asked and that you approved. A respawn is only a Domain Lead's, on an Individual Contributor seated in its own domain,
needs a reason and is refused while that member works on a turn, which the server checks before the prompt and again after
your touch, as it checks the presence the other acts need. A tier is only a Chief of Staff's, on any online conversation of its
project: it sends the model and the effort the way the page's picker does, so the conversation keeps its context. Only a seated agent asks, so a call from a conversation with no
role gets 403 and raises nothing, and your own terminal, a call with no session, respawns at once with no prompt and is
refused the other acts. The routes
that speak or decide as you, an answer, a permission, a decision, a verdict, a reaction, a post as you and a removal, stay
the page's with no prompt. After a no, the same act on the same conversation from the same agent is refused for 5 minutes
with no prompt, whatever reason it gives, a span `SIDECAR_OWNER_HELD_MS` sets. These go through `server/utils/owner.ts`, after the
page check and after the body validates, so a plain request or a broken rule never raises a prompt. It runs `native/owner-check.swift`, built into `.output/native/Sidecar` by `nuxt build`,
so the build needs `swiftc`, which asks with `LAContext`: Touch ID where the Mac has it and the login password where it
doesn't or the touch fails. Only exit 0 writes. Exit 1 is refused, 2 is cancelled, 3 is no login session, 5 is macOS closing
the prompt, and anything else, a missing helper or 60 seconds with no answer refuses too, and the page says which. What asks
and the prompt's words live in `shared/utils/owner-asks.ts`, and the refusals in `server/utils/owner.ts`. One prompt opens at
a time. Allow once stays one press. `SIDECAR_OWNER_CHECK` names the program and `SIDECAR_OWNER_MS` the wait. `Sidecar --check` says whether it could ask, with no
prompt, and the server runs it once at boot and writes the answer to `server.log`, `GET /api/owner` and `sidecar status`,
because a server in a Background session would refuse every touch. This guards the routes and not the files, because an agent runs as the same user and can edit a settings file or
replace the helper, which is an act the classifier can read.

A call with no `Origin` is allowed, because the CLI, the hooks and the agents have none. A browser leaves it out on an
`<img>` or a `<script>` from another site, so `Sec-Fetch-Site: cross-site` or `same-site` gets 403, and same-site counts
because any page on a `*.localhost` name is same-site with the sidecar. `server/middleware/host.ts` refuses a `Host` outside
those names, `127.0.0.1` and `[::1]` on every route, because a page on a name rebound to this machine asks same-origin and
sends no `Origin`. The terminal's websocket passes neither middleware, so it checks its own `Origin` and refuses a call
with none.

Every page the sidecar frames runs with no origin of its own, so the API refuses whatever its script calls. The chat, a
post, the reader, the four ticket views and Files frame it with `sandbox="allow-scripts allow-forms"` and no
`allow-same-origin`, and every page, SVG or XML document `/artifact/<slug>`, `files/raw` or `/uploads` serves answers
`frame-ancestors 'self'; sandbox allow-scripts allow-forms`, so one opened straight in a window has no origin either. A PDF
keeps no such header, because the sandbox would stop the browser's PDF viewer, and a `fetch` of the raw file ignores it.
`server/utils/framed-page.ts` puts the framed page's agent first in the document, `lib/web/page/framed.ts` bundled at
build by `tools/framed-agent/module.ts`, on every `/artifact/` page and on `files/raw` or `/uploads` when
`?framed=<theme>` asks, so a raw page's source stays as written. The agent gives back what the sandbox took: the app's
theme, no second theme toggle, `localStorage` and `sessionStorage` held in memory, a pinch that zooms the frame, an Esc
that closes the preview, and links.

The reader talks to the page by messages only. `useFramedPage` in `app/composables/frame.ts` reads a message only from
the frame it holds and parses it with `lib/web/page/said.ts`, and it carries the comment pick with its rings and
selections, the page's height, marks, anchors and pending edits, keys, find in page, notebook cells, a fragment link
scrolled into the reader's pane, and Files' zoom and paired scroll. The page's own script can post as its agent, so every
message only moves the reader's own UI, and the two that reach past it, a link and a notebook run, act only on a real
press. A web link opens through the app, and in the preview a local file or the sidecar's own host stays behind Open. A
page still can't reach a relative path through `fetch`, a module script or a font, and it can't show a dialog, open a
popup or download.

Every route answers `frame-ancestors 'self'`, from `routeRules` in `nuxt.config.ts`, because a page that another site frames
would still run in the sidecar's origin, with the API. The desktop app's webview session strips CSP from other sites and
keeps it on the sidecar's own pages. A foreign page can still send a whole tab to `/artifact/<slug>`, where the page's own
header sandboxes it.

## Develop

The app is `pnpm dev`, `pnpm typecheck` and `pnpm build`. Its look is `@cela/design`, Ink, imported by name, with the few pieces the sidecar adds on top listed in the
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
`index.json` the store still holds, leaves a store that fails alone and exits 1. `--dry` shows the plan and `--home` points it at another sidecar folder.

Removing a conversation in the sidecar also runs `mode forget` when the Mode
plugin is installed, found through `~/.claude/mode/plugin-root`, so mode's share of it goes too.

## Licence

MIT, in `LICENSE`.
