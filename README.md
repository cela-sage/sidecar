# sidecar

**A local app beside a Claude Code conversation, where you read what Claude makes, comment on any block of it and send the notes back.**

It is two things in one plugin. The Nuxt app at the root of this repo is the sidecar itself: the conversations, the Artifacts face with its comment layer, Web artifacts, Review, Files and History. The Claude Code mod in `hooks/` keeps the sidecar on the conversation you are in, gives the session `/sidecar`, keeps the review that Review shows, and tells Claude the sidecar is there.

---

## Install

You need an Apple silicon Mac, Claude Code signed in with a Pro, Max or Ultra login, and a GitHub account with read access to this repo. Open a terminal in the folder of your first project and paste the whole of `tools/install.sh`. It needs nothing else, because the package carries its own Node, and running it again is how you update, which keeps your data.

The command fetches GitHub's `gh` into a temp folder when you have none, signs you in with `gh auth login --web` when you are not signed in, keeping that login in the temp folder so no git or `gh` setting changes and logging out at the end, and leaves a login it found alone. It then downloads `sidecar-*-darwin-arm64.tgz` from this repo's newest release, a prerelease included, and runs `sidecar install`, which says what it adds: `~/.sidecar/app`, the link `~/.claude/skills/sidecar` that makes it a plugin, the command `~/.local/bin/sidecar`, and a LaunchAgent that keeps the server on localhost. Your data stays in `~/.claude/sidecar`. The folder you ran it in becomes your first project, and you run `claude` there once to accept its trust prompt, because Claude Code starts no agent in a folder it does not trust. `sidecar uninstall` removes all of it, and asks before it deletes `~/.claude/sidecar`.

Setup asks Claude Code to run `/sidecar help`, which costs no model request, and says so when the mod did not load. `disableAllHooks`, or an admin's `allowManagedHooksOnly`, `allowManagedModsOnly` or a marketplace allowlist without `skills-dir`, would stop every delivery after 60 s. On a Team or Enterprise login the mod's own hooks are skipped too, so a permission prompt shows no card and has to be answered by attaching.

`pnpm package` builds that tarball into `dist/`, with `.output`, the CLI bundled to one file, the role files, the rule, the mod's source and Node's own binary, and `pnpm check:install` runs the whole path in an empty home with a fake `gh` and launchd, the real `claude` and a stub model.

### From a checkout

You need Node 24 or newer. Claude Code loads any directory under `~/.claude/skills/` as a plugin, so point that name at a clone and set it up:

```bash
git clone git@github.com:cela-sage/sidecar.git ~/src/sidecar
ln -s ~/src/sidecar ~/.claude/skills/sidecar
cd ~/src/sidecar
pnpm install
bin/sidecar setup
```

`sidecar setup` asks how the sidecar runs, as a desktop app or a webapp in Chrome, records the node it ran on in `~/.claude/sidecar/node` for a Claude Code started outside an nvm shell, and starts it. Open a new conversation and `/sidecar` is there.

## What Claude is told

While the plugin is installed, `hooks/rule.sh`, a `SessionStart` hook, adds `rules/sidecar.md` to the start of every conversation, because a hook on the system prompt never reaches a session started with `--agent` and a Team or Enterprise login skips it. A start, a `/clear` and a `/compact` each add one copy, and a resume adds one only when the transcript holds none. The rule stays under 9,500 characters, because past 10,000 Claude Code gives the model a path and the first 2,000, and `lib/sidecar/rule.test.ts` fails past that, so a line added there may need another taken out. It says: the sidecar is installed, pages and documents written for you to read go into `~/.claude/sidecar/artifacts/` as `<slug>.html` or `<slug>.md`, an answer picks its format by what it carries (text under about 120 words by default, a `mermaid` fence for a flow, an order, states or a relation, a table for a comparison, a page with its path alone on a line for interaction, real data or more than a screen, sent only after `sidecar check` runs it clean), a plan or anything to keep and comment on goes there as a `.md`, a message opening on a `[[sidecar]]` line is you writing from the sidecar, a page's open threads are read with `sidecar comments <slug>` before it changes, a task's channel is read with `sidecar task <slug> channel --new` and spoken in with `post`, where an @ reaches a member, every member or you, a reaction with `react <id> :emoji:` says it without a post, another conversation is named by its key alone in backticks, a conversation working on a part of a task is titled under that task's slug so the tree groups it there, and one titled outside its task is retitled from any session through `PATCH /api/sessions/<key>` with `{"title"}`, a code block that quotes a file names the file and its lines after the fence's language, as in `ts [src/menu.ts:3-9]`, and an image, video or audio file is named by its path in backticks. Uninstalling the plugin takes the section away, and nothing is written into anyone's `CLAUDE.md` or rules.

## The CLI

`bin/sidecar` is the sidecar's CLI, and `/sidecar` is that CLI inside a Claude Code session with the session's id in `CLAUDE_CODE_SESSION_ID`, so `/sidecar stop` is `sidecar stop`:

```sh
sidecar             # same as open
sidecar open [key]  # start it when down, point it at the conversation, raise an open sidecar or open one
sidecar open --artifact <slug|url>  # the same, showing that page or address in Artifacts
sidecar comments <slug>  # a page's threads; --reply <n> "..." answers one, --resolve <n> "..." closes it
sidecar check <slug|path>  # run a page in headless Chrome and print its script, console and request failures
sidecar task new "<title>"  # a new unassigned task, printing its slug
sidecar task <slug> [verb]  # a task's lane: state, assign, escalate, hire, judge, decide, done; bare prints where it stands
sidecar relay [<key|name> "<text>"]  # list the live conversations or message one; --new "<text>" [--name t] [--cwd d] [--agent a] starts one
sidecar stamp <slug> [--title t] [--project p] [--state s]  # write the stamp a workstream's lane reads
sidecar title --project <p> [--role r] [--task <slug>] "<subject>"  # name this conversation in the shape the tree reads
sidecar run <project> [add|remove]  # a project's run configurations, and the ones written for it
sidecar terminal    # run once in the terminal you use for Claude Code, so Attach opens a conversation there while the dock is hidden
sidecar setup [desktop|web]  # choose how it runs and set it up; prompts on first run
sidecar publish <topic> <json>  # append an event every open sidecar hears
sidecar status      # whether it is up, where, whether launchd runs it in your login session, and whether the fingerprint prompt can ask
sidecar start       # build it, then hand it to launchd in your login session, waiting until it answers
sidecar stop        # wherever it was started from, a terminal's pnpm dev included, and keep it down
sidecar restart     # build beside the running one, then swap them, which is how a change to the sidecar goes live
sidecar update      # pull the latest sidecar on the branch and rebuild your surface, or from a package run the install command again
sidecar import      # re-read Chrome's cookies into the desktop app, with the app closed
sidecar uninstall   # remove what the install put down, and ask before deleting the folder that holds your projects and documents
```

It runs from a production build in `.output`, because `nuxt dev` holds about 2.5 GB more for its
bundler, so an edit to the sidecar shows up only after `sidecar restart`. To work on it with hot
reload, run `sidecar stop` and then `pnpm dev`, and `sidecar restart` brings the build back. A restart builds into
`.output-next` while the old server keeps running, and only then stops it and swaps the folders, so the page is covered
for a second or two and a failed build changes nothing, with its log at `~/.claude/sidecar/build.log`. A build that
crashes at boot and does not answer within 30 seconds is swapped back, the old server starts, and the restart exits 1.
Two restarts never build at once: the second waits, then says `waited 12 s for another sidecar restart`, and gives up after 5 minutes.
Whatever listens on the port counts as the sidecar when it answers its manifest or runs this checkout's own `.output/server/index.mjs`, so one too busy to answer is still stopped and swapped. Anything else on the port stays, and the hold that `stop` writes first is let go, since launchd would not start a server that later died while the file is there.

To test any of this, work in your own worktree and leave the shared server alone. `pnpm build && pnpm check:restart`
drives a real restart in headless Chrome on a private server with its own port, config folder, fake `claude` and fake
Terminal, and `pnpm check:windows` does the same with two windows. `pnpm check:restart:cli` runs `sidecar start` and
`sidecar restart` themselves against a fake `launchctl`, a failed build, a crash at boot and two restarts at once included.
`pnpm check:dock` drives the dock's three tools the same way: a conversation going online or offline moves nothing, and a finished run says so on its screen.
`pnpm check:thread` reads pixels in a thread at its real width, in both themes: a picture and an `.svg` fill the column,
a diagram stays inside it, and a frame's document holds its page, even while other windows hold connections of the host.
`pnpm check:reactions` drives reactions in that thread in both themes, through the pills, the hover bar and the picker, and
through the CLI on the same server: your pill is violet, the tooltip names who reacted, any emoji clears a raise at once and one note follows 3 seconds later with what stands then, a take-back inside the 3 seconds cancels it, and a reaction on a post that mentions no one waits for the author's next read.
`pnpm check:origin` tries the API from a real page on another port and from a page framed in a post, and it fails if either one gets through.
`pnpm check:preview` opens the preview in both themes from the stream, a thread and the chat, and reads pixels: the scrim is dark at all four corners and covers the window, a picture zooms and drags, a page scrolls and zooms in its card, Esc and a click on the scrim close only the preview, and Open lands on the pane.
`pnpm check:artifacts` builds a channel with an online member, an offline one and one that built nothing, and reads the Artifacts tab in both themes.
`pnpm check:more` reads the More menu on an agent's post, your own and a waiting `@boss` post in both themes, copies the link, the id and the link again with L through the real clipboard, marks a raise read and reads that its red and the tree's count go and stay gone on a fresh load, and follows a copied link.
`pnpm check:notices` runs the notice stack in both themes against a real `claude` background conversation and the stub model: the three zone steps with their 150 ms dwell, a control that wakes nothing, the 5 second bar and its hold, Reply, X kept across a reload, the emoji bar, a reaction and its take-back, an escalation from the CLI, and a real question and permission prompt answered from their cards, with Read all and the sleeping Allow. It ends on a stack shaped like a live one, two long `@boss` posts and an escalation with long options all raised through the server, and reads that every card counts down and hides, the zone brings them back, nothing is cut without a fade, the emoji bar shows on hover above every card, a press outside closes the reply, and a pasted screenshot reaches the post and the decision as an `Attached:` line. It then crosses the zone at 800 px/s into step 1, step 2 and step 3 and reads that the edge shows first, opens and folds a card's text, and swipes cards with real wheel events that carry `deltaX`, slow, left, vertical and a flick, and with a mouse drag. It passes with and without `NOTICES_SHOTS`.
`pnpm check:lifecycle` is the one that runs real `claude` background conversations, with the real daemon and the real mod, as
members of a throwaway channel on that private server. They talk to a local stub of the Messages API, which holds a turn or a
`/compact` for as long as a scenario needs, so it needs no login and spends no tokens. After two clears, a typed clear, an `@`
to an old key, a stop, a stop with the dock attached, a stop on a key a move left, a stop and a wake past their limits with a
process frozen by SIGSTOP, an undo, a `/branch` from the sidecar or the terminal, a `/resume` onto
each kind of key and a move while the server is down, it asserts one process, one key, one member and one name for each
agent. Its scenarios named `the CLI:` drive the real CLI: a post and a read right after a clear, with the server down and against an
older build, who each caller is, who may post where, and every sentence the channel verbs print, and those named `the lane:` do the
same for the lane's verbs, with what only you may do and a turn while the server is down. It holds `caffeinate` for the run, and a clock jump of 30 seconds, which a closed lid can still cause, ends the run with
exit code 3 and a line that says the machine slept and the run proves nothing. `pnpm check:lifecycle compact`
runs only the scenarios whose name holds that word.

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
first `sidecar start` runs once in your own terminal, and the CLI prints that command when it is
missing, or when the LaunchAgent on disk is out of date. The desktop app asks launchd for the server when
the LaunchAgent is installed, and runs its own copy only when it is not.

With the desktop app installed, launchd starts the server through `Sidecar Server`, a small helper inside
`Sidecar.app/Contents/Helpers`, which runs `node` through your interactive login shell as its own child.
macOS takes code inside an app for that app, so the server, its terminals and the agents under the daemon
it starts all ask for privacy access as Sidecar, with one entry in System Settings, and the shell picks
the Node, so no nvm version is pinned. A grant survives a restart and a `sidecar update` when the build
finds an Apple Development identity in your keychain and signs with it, because the designated requirement
then names the certificate. Without one the app is signed ad hoc, and macOS asks again after each build.
Without the desktop app, launchd runs the login shell directly and the prompts name `node`.

| It resolves            | In this order                                                           |
| ---------------------- | ----------------------------------------------------------------------- |
| Where artifacts live   | `NOTES_ARTIFACTS`, then `~/.claude/sidecar/artifacts`                   |
| Who a comment is from  | The `user` key in `~/.claude/sidecar/config.json`, defaulting to "User" |
| What the CLI and an agent's notes call you | The same key, defaulting to "the user", except the review notes in `hooks/review/ledger.ts`, which always say "the user" |
| What runs a notebook   | `SIDECAR_PYTHON`, then the venv `~/.claude/sidecar/python`              |
| When an unheard specialist's open turn reads idle | `SIDECAR_SPECIALIST_STALE_MS`, then ten minutes with no write |
| What a workstream's on | `projects` in `~/.claude/sidecar/config.json`                           |

## Artifacts and their comments

Every page in the artifacts folder lists in the Artifacts face, a `.html`, a `.md` or a `.ipynb` notebook, and
each conversation shows the pages it wrote, read off `~/.claude/artifacts/session-<key>`, the list a
conversation's writes are recorded in. A `.md` that list records under `~/.claude/jobs` is a job's scratch and
never lists. A page that list records for the first time while the sidecar is running gets a toast that opens it. A page carries a comment layer, and a `.md` is commented in the sidecar,
which keeps its threads in one trailing `<!-- rv:seed -->` comment, or in `~/.claude/sidecar/comments/` for a
`.md` outside the folder and for a notebook or an image anywhere. `sidecar comments <slug>` prints the threads
and answers them, and picks up a page's Save from `~/Downloads` when no sidecar is running.

An open artifact follows its file. The sidecar keeps one watch per open file and draws the page again when
what it renders changes, putting the block that was at the top of the pane back where it was, so Claude
rewriting a plan you are reading leaves you on the same paragraph. A comment written into a page's own seed,
or a write the sidecar made itself, never reloads it.

Every artifact sits in the same browser frame. The address island in the middle shows a site's title and
host, or a file's name and folder, and ⌘L edits it: an address or a search opens a site, and `~/…`, `/…` or
`file:///…` opens the file, which Open a URL above the list takes as well. Back, forward and reload show only
for a site, since a file refreshes itself, and ⌘R reads either again. Hovering a link shows where it goes in
the bottom left corner, the path as `~/…` for a file, cut in the middle when it is long so the host and the
file name both stay in view. Resting on a web link for a moment grows that address into a card with the
page's title, description, image and site, read off its head by `/api/web/preview`, which a remote page's
link to this machine never reaches, the same line the proxy draws. The open-outside action sends a site to your browser and a file to its own app.
Fullscreen hides the bar until the pointer reaches the top edge of the window, and keeps it while you type in
it, find, or have the list open.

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
way: the sidecar serves it through a local proxy that adds the comment layer, keeps the Web artifact in
`~/.claude/sidecar/web/`, and `sidecar comments` answers its threads like a page's. A Web artifact is a
tab, and every Web artifact is a tab of the same browser. Open a URL always makes a new one, and inside it
links, redirects, forms and the address bar go to any site in place, with back and forward walking through
all of them. Every site gets one host of its own under the sidecar's, such as
`www.reddit.com.https.sidecar.localhost`, the same in every artifact, so a site's cookies are shared by its
other hosts as in a tab, cross-site scripts and their CORS answers work, and a sign-in, a solved captcha or
anything a site stores carries from one Web artifact to the next. Cookies and storage last across
conversations and restarts. Text that isn't an address searches Google, in Open a URL and in the address
bar alike. `sidecar open --artifact <url>` and a link clicked in the sidecar reuse the conversation's
artifact already opened on or showing that address, so Claude opening localhost:3000 every turn doesn't
pile up copies. The proxy sends each request as a browser tab would rather than as a framed page, while a
frame a site makes inside its own page still reaches the site as a frame, which claude.ai's artifacts
need, and a sign-in popup such as Google's is told and answered at the site's real address. A site can
never navigate the sidecar window itself, and a page reaches no host closer to this machine than its own,
so a remote site can't call localhost or the local network through it, the way Chrome's Private Network
Access draws the line. Each artifact keeps its own back and forward history in its record, so ⌘[ and ⌘]
step through it after a switch or a reload, and ⌘L edits the address. A link clicked in the sidecar opens
there too, a web address as a Web entry and a local file the sidecar can draw, a page, a `.md`, a notebook, an
image, a video, audio or a PDF, as a File entry, which `~/.claude/sidecar/tracked.json` remembers until you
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
`sidecar stamp <slug> --project cela --state running`. The state is one of unassigned, assigned, assessed,
running, blocked, waiting, finished and archived, and a workstream is unassigned exactly while its project is empty.
Archived is your mark alone: an Individual Contributor's work ends in finished, and only you archive it. A workstream picked
in the tree opens its channel in the main panel in place of the conversation, and the channel's Document tab holds the sheet, which shows where the workstream is in its
life, its four parts, and the conversations on it: a conversation is the workstream's when its title has a role token and the workstream's slug, as
`[Cela] IC sidecar-task-board follower` does, or the ticket a workstream is named after, and it lists with
the state `claude agents` gives it and the subagents running inside it. A comment on the document goes to the
conversation the stamp's `lead` names, else the first Individual Contributor on it. The selected Individual Contributor row, that one
unless you click another, has a message field that sends what you write through `/api/sessions/:key/message`,
and anything the sidecar sends an Individual Contributor that way lands in the workstream's history as your message. The field is the
chat's composer, so `/` lists the Individual Contributor's commands, which run as commands and not as a message, and `@` points
at the project's other conversations.

Edit, or E, puts the markdown in an editor beside the page it renders, and saves as you type unless the file
changed on disk since you opened it. A pasted image is saved to `~/.claude/sidecar/uploads/<slug>/` and linked
as `../uploads/<slug>/<name>`, which resolves from the artifacts folder on disk and from `/uploads/` in the
sidecar, and shows as a captioned figure. ⌘K tunes the paragraph around the selection with the fast model, and
the proposal is written into the file between `<del data-sc-edit>` and `<ins data-sc-edit>`, struck and
highlighted until Keep or Discard, so a reload or the read view still offers it. Outside edit mode ⌘K stays
Comment, and holding C comments in either.

### The workspace

Every screen is one window: the tree runs its full height on the left and the main panel sits on the right, with the
assistant's door at the bottom right. The tree's 44px top row holds the traffic lights in the desktop app, Back and
Forward after them, and at its right end New workstream, the Simple and Detailed chat switch, the theme toggle and the
three dots of the More menu. A
44px bar sits over the main panel only, starting at the tree's edge, because what it holds, the run widget of the
conversation in front, belongs to what you picked in the tree. The bar has no terminal toggle: while
the terminal dock is hidden, a 32px strip at the foot of the main panel names each tool and what it holds, Terminal
with the project's shells, Run with its status and Claude with the conversation it has attached, and a failed run shows its mark and the line that names the
failure. Each tool is a button that opens the dock on it, the chevron or ⌥F12 opens it where you left it, and the door
rides above the strip. The tree resizes from its edge between 256 and 480px, remembered as `sc:tree`. One top bar runs over the main panel, with the agent's icon, name, role and subject at its left and the run widget at its right, and the faces sit as tabs under it, Conversation first, then Artifacts, Review, Files and
History, switched in place so Back never leaves the conversation, with a count beside Artifacts and, once Review
has read it, Review. A face's list, the artifacts, the files to review, the turns or the file tree, docks on the
right as a tool window, resized from its edge as `sc:pane`. `?face=review` picks a face and `?task=<slug>` opens a
workstream, and there is no jump palette and no `/desk` or `/tasks/<slug>` route any more, so an old link lands on Listening.

The window reads its own width, so it fits a narrow browser tab as well as a desktop window, down to 760 by 560:
the tree is at most 296px under 1280 and 264px under 1100, the faces drop their counts under 1320, a face's list
is at most 232px under 1200, and under 1100 it folds to a 36px stripe with its icon, its name and its count, which
opens it over the content until a click outside or esc.

Under the tree sits your plan's usage, two rows, 5h and 7d, each with when its window resets and the share used over
a thin bar, read from `GET /api/usage`. The limits are the account's, so it answers with the newest reading any
conversation gave, less a window that has already reset, and the block is absent off a subscription, where the engine
reports none. The 5-hour row projects its share to the reset once a tenth of the window has passed, and when it would
run out first it draws the rest of the bar dashed and says when, with Use Sonnet 5.5 here, which switches the
conversation in front the way the model menu does and attaches your terminal for the confirmation Claude Code asks
there. A window at 100% says when Claude picks up again.

The tree is built from the conversations agent view lists, which the server reads with
`claude agents --json --all`, since without `--all` the CLI returns only the running ones, parsed by their titles, `[<project>] <role> <subject>` with
the role EA, DL, SL or IC and a workstream slug after the role for SL and IC only. A running conversation takes the
latest title in its transcript, because agent view keeps the name it started with, often its first prompt, until its
turn ends. The backlog of workstreams on no
project heads it, then each project with its Domain Lead and Solution Lead conversations and its workstreams, each
workstream with its Individual Contributors and, under each one, the specialists it hired. The assistant's conversations, titled with EA, live
in the door rather than the tree. No conversation is ever done: an Individual Contributor is online or offline, and an
offline one stays under its workstream after the online ones, each group sorted by name. An
archived workstream lists in an N archived fold at the end of its project with its Individual Contributors out of
sight, whatever its age, until Restore brings it back. A conversation whose agent has a name shows its icon and that
name in place of its subject, with `Name · subject · online` or `offline` in the tip. Wherever the icon draws, a dot at
its corner says its presence, filled with the `success` green while its process runs and a gray ring with no fill once
it is offline, and gray itself belongs to a removed conversation alone, so an offline icon keeps its colour. A project starts folded
unless something in it waits on you, a workstream is raised to you, or it holds the open workstream or the conversation in front, and a fold you
open or close stays that way across conversations and reloads, kept in the browser as `sc:org-folds`. Drag a project
by its row to put it above or below another, or an open workstream to move it within its project, and a line shows
where it lands. The order is kept in the browser as `sc:org-order`, a project or workstream it does not name yet
follows the ones you placed, and a project keeps its colour wherever it goes. Your own
conversations, whose titles have no role token, list under the project their `[token]` names, after its workstreams,
and only a title with no known project lists under No project at the bottom. Each project row shows its image
or icon, and each row carries its mark: a
spinner while it works, red when a workstream or
its Individual Contributor waits on you, amber when a conversation outside a workstream does, a clock while it waits on someone
else, a small dot once its turn ended until you open it, then a check that reads Idle, and a gray ring once its process is gone,
which reads Offline and wins over every other mark until it resumes, left out on a row whose icon already carries the
ring, and a red @ with a red name on a workstream whose
channel holds an `@boss` waiting on you, which wins over every mark but a turn open, counts for its project's row too
and goes back to the workstream's own mark once you answer. A conversation works only while the turn bus says it has a
turn open, through `conversation.changed`, so a session `claude agents` still calls busy shows a check once its turn
ended, and a workstream in progress spins only while one of its Individual Contributors works. A turn open wins over
the workstream's own marks, so a blocked, finished or raised workstream spins while its Individual Contributor works and
its red mark comes back when the turn ends, and a conversation with an escalation open spins while its turn runs. A
question or a permission prompt holds the turn, so that conversation still reads as waiting on you, and so does its
workstream, as it does when another of its Individual Contributors waits on you with no turn open. A question reaches
the turn bus, and a permission prompt never does, so the prompt is read from the session registry's `waiting` status. Each specialist under an Individual
Contributor is a chip with the same marks, a spinner while its turn is open, the check once it ends and the gray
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
whatever its state, and its own status comes back when the turn ends, so the archived fold never lists a workstream someone
still works on. A finished workstream sits under In progress with the red mark and heads its project's workstreams, since it waits on
your mark, and the archived fold lists archived ones alone. A row has no Attach, and the row in front has an ink bar. Clicking a conversation brings it in front, and clicking a
workstream opens it in the main panel in place of the conversation, on any screen, until you pick a conversation again.

The workstream's Document tab is its sheet with Document and History, Edit, Comment, Fullscreen and the conversations toggle in
its bar, and esc closes it back to the conversation. The document renders like any `.md` in Artifacts, under the workstream's title and its strip, Backlog,
Assigned, Assessed, In progress and Archived, where clicking a step moves the workstream there through the same lane once
it is on a project, and an escalation that settles puts a blocked workstream back in progress. A finished workstream shows a red
Finished step before Archived, and clicking Archived there is your mark, filed in the history as your decision, which
the strip holds off with "Take its agents offline first" while any of its Individual Contributors is online, as the row's menu does. The conversations on
the workstream sit in a rail on the right that the toggle hides, remembered as `sc:task-rail`.
Agents move the same states through the lane's verbs. Dropping a backlog row on a project, or pressing its Route to, Haiku's suggestion through
`Agent.haiku`, a `claude -p` in safe mode at low effort with no tools on your Claude Code login, given the
assistant's home `CLAUDE.md` as the map of what goes where, cached until the workstream changes and left out when
it says too little to tell, assigns it through the lane
with `PATCH /api/tasks/:slug`, so it lands in the history and on the bus, and the toast's Undo, or ⌘Z, puts it
back. Eight seconds after the drop, unless undone, the project's Domain Lead, its newest live conversation
titled with DL and the project's token, gets the workstream to assess, told it is that project's Domain Lead. With no
Domain Lead running, the sidecar starts one, `claude --bg --agent domain-lead --name "[<token>] DL <project>"` in
the project's folder, with the same message, and `agents` in `~/.claude/sidecar/config.json` renames the agent
for any role. New workstream, or N, drafts a row in the backlog,
writes an unassigned `.md` with the four parts as headings through `POST /api/tasks`, and opens it in Edit.

The More menu's first item is Stop all agents. It reads who is online from `GET /api/sessions/stop-all`, and it asks first,
with the count and Cancel in focus. `POST /api/sessions/stop-all` runs `claude daemon stop --any` once, from the server, and
answers who went offline and who did not, which every row and a toast show at once. That ends every background conversation
on the Mac, in every project, the Assistant and the leads included, and a turn in progress stops where it is, while terminal
sessions stay. The server stays up, and an @ or Resume brings a conversation back.

The bell beside More counts and lists only what waits on you, newest first: an unanswered `@boss` raise, an open escalation
or hire, a conversation on a question or a permission prompt, and a temporary workstream that is finished. A click goes to
the place, a raise to its card in the stack, an escalation or a hire or a prompt to its card too, and a finished workstream to
its Document, and a row leaves by itself once settled. A raise's row reads as plain words, without its markers. `GET /api/notices` answers the list and the bell follows the bus,
with no poll of its own. Done, on a row's hover, keeps it out without answering through `POST /api/notices/done`, which
stores it in `~/.claude/sidecar/notices-done.json`, so the desktop app and Chrome
agree. Done on a raise also clears its red mark in the tree and tells its author nothing, and a reply you send later still
reaches them. Clear all raises does that to every open raise and leaves the rest, because hiding an escalation would hide a
blocked agent. Earlier, below the open rows, shows read only what was answered, decided, archived or marked done in the
last 7 days.

The notice stack sits over the window at the top right, 380 wide, and holds three kinds of card. A raise is a mention card,
four lines of the post with Open and Reply. Any new card brings the stack out with a 2 px bar that shrinks over a linear 5
seconds, and a card that lands while it runs gives the 5 seconds again from full. A hover, an open Reply or a field with
focus stops the bar, including a card that lands under a cursor at rest, and a press outside or a pointer that leaves gives
the 5 seconds again from full. When the bar runs out the stack slides away and every card stays in it. Three small zones at
the window's top right bring it back. Step 2 is 40 wide at the edge and 180 tall, step 1 is 64 wide on its left and reaches 16
above it, and step 3 is 104 wide and 64 tall under both. The edge always comes first, however fast the pointer moves, because
the 150 ms of dwell counts from entering the zone and step 2 brings the whole stack only once the edge is out. It never wakes
on a control, with an empty stack or under a preview's scrim, where a new card waits. A click on a card sticks the stack out
until a press outside. A click on a card's long text, with nothing selected, opens all of it, the card grows up to the height
of the window, the others make room and the countdown stays stopped, and a second click or a press outside folds it. On a
permission the same click does what Read all does. A card swipes away to the right, with a drag on a folded card or two
fingers on the trackpad, and follows the finger with no easing while it fades. Letting go past 40% of its width or on a flick
above 0.11 px per ms does what X does, and anything less slides it back. Pulling left drags with friction and never takes it.
The axis locks after 8 px so a vertical scroll still scrolls, a drag never starts on a control, and in an open card a drag
selects text. The trackpad swipe is a wheel gesture with `deltaX` that ends after `NoticeGeometry.SWIPE.endMs`, 120 ms with
no wheel event, judged one frame later so a frame that ran long and queued wheel events behind the timer does not read as the
finger lifting. That value is the one to change if it ends too soon. A hovered mention shows the emoji bar at once, above every card, with no click first. Text that does not fit
fades out at the card's bottom edge, a long place fades at its right edge, and each option of a question or an escalation is
its own button that fades where its label is cut. A press outside the open reply closes it, and a screenshot pasted into the
reply, into the free text row of a question or into the own-words row of an escalation is saved through `/api/uploads` and
goes with the words as an `Attached:` line, the way the composer sends one. An escalation shows the face and name of the
agent that raised it, read from its conversation title. X and Open take a card away and keep it away across a
reload and in every window, because the server keeps the ids in `~/.claude/sidecar/notices-hidden.json` beside
`notices-read.json` (`POST /api/notices/hidden {ids, hidden}` hides or brings back, and `hidden` is in the feed), and the
raise still waits in the bell until a reply or a reaction answers it.

What stops an agent is a card too, in front of the mentions, and it counts its 5 seconds like any other. When they run out
the stack slides away and the card still waits in the bell and on the tree until it is answered, and the zone brings it
back. A question from the door is a card with its options as buttons, ending on the free text row of the conversation, and
several questions come one at a time. A permission prompt shows the tool and its whole input, which the door carries as
`tool` on the question because the question line cuts at 600 characters, with three lines of it and Read all. Allow once and
Allow always sleep until a clipped command is read, and No stays live. An escalation or a hire shows its options from
`GET /api/notices` and decides through the same route as the Document, and a plan approval is an Open-only card. A turn that
failed with no login held is one card for every conversation it stopped: the mod tells the server through
`POST /api/logins/<key>` on the failure and on every check while it waits, and `DELETE` once the ask is answered or the
login lands, `GET /api/logins` lists them and `login.changed` carries them whole. Claude account and Console start
`POST /api/account/login`, the card waits on the browser with no buttons, and it goes when the login lands, because the
server clears it and the conversations send their ask again. The design login has no card, because nothing detects it
failing. A card never shows for the conversation in view, an answer anywhere takes it away through
`question.changed`, a click on its bell row brings it back without switching conversation, and its buttons wake 400 ms after
it lands or moves.

Right-click on a workstream row, in the backlog or under a project, opens its menu. Rename turns the row into the New
workstream field with the title in it, and Enter writes it through `PATCH /api/tasks/:slug {title}`, which rewrites the stamp
title and the heading and keeps the file name, so every link by slug holds. Describe, under it, does the same for the
workstream's optional one-line description, through `PUT /api/tasks/:slug/description`, where an empty answer clears it. It
lands in the stamp as `description:`, at most 140 characters with no line break or `-->`, and the channel's topic and the
row's tip show it. Mode's `artifact stamp` keeps the same line, since each stamp writer drops a field it does not list. Under a project, closing a workstream takes two
steps. Take its N agents offline, in red and there only while some are online, runs `POST /api/tasks/:slug/kill`, which stops
the workstream's Individual Contributors alone and names them in its tip, and the toast's Undo, or ⌘Z, runs
`POST /api/tasks/:slug/resume` with exactly the keys it took offline, while a conversation that would not stop or start is
named in a toast with its reason. Archive is off, with "Take its agents offline first", while any is online, and archives the
workstream through the lane, and the toast's Undo moves it back to the state it left. On an archived row Restore, in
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

An answer can draw two things beside its text. A closed ` ```mermaid ` fence draws as the SVG a `.md` page draws, from
`POST /api/diagram`, which runs the page's one renderer and answers 422 for a fence that does not draw. The SVG sits in
a shadow root so its bare `svg` and `text` rules stay inside it, and the theme's tokens inherit through, so both themes
come from one draw. The bar has a toggle to the source and the copy button. A fence with no closing line stays code, and
so does a type the renderer lacks, an empty drawing and a flowchart cut off mid-line or written with a glued `A-->B`,
because the renderer draws those wrong instead of failing. The path or slug of a page, a markdown document or a notebook
in the artifact folder, alone on its own line of a paragraph, draws a frame under that line with its title, a fixed
height and Open. It runs sandboxed, as [Who reaches the API](#who-reaches-the-api) says, it mounts when it first scrolls into view,
it follows the sidecar's theme, and it takes the pointer only after a press, so a wheel over it scrolls the chat. A path in a sentence or a bullet
stays a link, so the agent chooses by where it writes the path. Today a text block reaches the chat whole, so an open
fence is an answer that was cut off.

Conversation is the session as a chat, read from `/api/sessions/:key/conversation` and its live stream, with
two inputs: the prompt at its foot and your terminal. A message typed in the prompt goes through
`/api/sessions/:key/message`, the inbox the door uses, shows at once and gives way to its own copy when the
transcript holds it, and one typed in the terminal says so under it with the time, told apart by the origin
Claude Code stores on the row. A message that joins a turn already running, yours or a relay from another session,
gets no user row, only a `queued_command` attachment stamped with when it arrived, which the server reads as a user
turn marked `joined` that leaves the running turn open, so it stays in the chat after a reload. Claude Code writes
it only when the turn next reads its inbox, so the mod also tells the sidecar the moment it takes the message
(`POST /api/sessions/:key/landed`, published as `message.landed`) and the chat draws it from then on, with its
picture cards and chips, instead of captioning it queued, and the transcript's row keeps that place. A queued copy
never hides the row that delivers it. The chat is Simple unless you switch it, and Simple shows only words: your
messages, your commands with what they printed, the Compacted note with its summary and Claude's answer. The answer is
the last text of a turn, and the chat tells it from the narration before it only once the turn has ended, on its `end`
turn or when the registry stops calling the session busy, so a reply lands whole. Narration, tool calls and their
results, and notes such as a task notification, a hook receipt or the interruption mark stay out, and a running turn
is only the mascot and one phase word that names nothing of its content: Reading your message while it starts,
Thinking while it thinks and Working otherwise. Detailed brings every run back. The narration draws as it is written,
and the last one becomes the answer in its own row when the turn ends. Each run of tool calls is one list of folded
rows, a call paired to its result by the provider's id: Read folds consecutive reads into one row whose files open in
Files at the lines read, Edited and Wrote carry the change's `+` and `−` counts, unfold to the diff with each side's
line numbers and open the file in Review, Ran shows the command with its description beside it and unfolds to the
output, and a failed call says so in red. The notes draw too, and the busy line says what the turn is doing. The
server clips what it carries, a run's output to its head and tail and a diff to 240 lines, and leaves a read's file
and an edit's receipt out. The switch is the list icon beside the theme toggle in the tree's header, one setting for
every conversation, remembered in the browser as `cela-chat-detail`, and the open conversation redraws at once. A
pending AskUserQuestion or permission prompt draws under the newest row while it waits on you in Simple, and in
Detailed where its call sits, as the door draws it, with its header, options and picks, and a click answers it through
the same `POST /api/questions/:ref/answer`. Every run stays in History in both, where a turn opens with its tools, and
every edit in Review.

Anything in the chat hides with one click. With the pointer over a paragraph, a list, a code block or a heading, a handle
shows in the left margin with a line down everything one click hides, and a heading hides its section, down to the next
heading of its level or higher. The same over your message hides the whole turn, and in Detailed a run of tool calls
hides as one. A hidden block becomes a one-line stub with its first words and a count (`paragraph · 37 words`,
`list · 2 items`, `code · 4 lines`, `section · 2 blocks`, `tools · 3 calls`, `turn · 10:42`, or plain `turn` for a relay), and a click on
the stub opens the block in place. A turn that holds a question or a permission prompt has no handle and never folds,
since it waits on you. The hidden blocks are kept per conversation in `~/.claude/sidecar/folds.json`, so a reload, the
desktop app and Chrome agree, and the chat draws nothing until they have loaded, so a hidden block never flashes open. A
request that fails, or takes longer than 8 seconds, draws the chat with nothing hidden, since a blank chat is worse.
A block is named by its turn's key and its place in the parsed reply, and a turn by its message's key.
`GET /api/sessions/folds` returns every conversation's hidden blocks, `POST /api/sessions/<key>/fold` with
`{ id, isHidden }` hides or shows one, and `conversation.folded` carries a conversation's whole list to every window.
Removing a conversation removes its folds. `pnpm check:folds` hides a section, a paragraph and a turn from a real
answer, reloads, reads the same stubs in a second browser profile, opens each one again and reads that the server holds
nothing, and ends on a turn with an open question, which has no handle.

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
passes the mark along with its receipt. `pnpm check:prose` proves all of this with a real answer and a real note, reading
pixels in both themes. The chat never scrolls sideways: a command row, what it printed and a typed bubble wrap an unbroken
link inside their own row, a long table cell wraps inside its table, a code block scrolls inside itself, and the chat's scroll
area clips what is left. The same check puts a 600 character link in each of those, in a channel post and in a thread, and
reads that no row's scroll width passes its container's, in both themes and at 800 px.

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
markdown, an image, a video, audio or a PDF) and opens Files for anything else, and a right-click offers Open, Copy
path and Copy filename. The chat reads such a file through `files/stat`, `files/raw` and `files/content` for a path
it touched, sits under, or names in a message of its own, and writes through none of them. A markdown quote draws with a grey bar
at its left, a lighter background and a text a size smaller. A conversation's title in backticks draws as that
conversation's chip like its key does, when exactly one conversation in the tree has it. In a sentence the chip is the
status mark, the role token, the agent's icon and the name, capped in width and no taller than the line, so it stays one token of its
paragraph. Hovering it shows a card with the title, what it is doing, and its project and workstream.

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
lists Fable 5.1, Opus 5.5, Sonnet 5.5 and Haiku 5.5 with Older models by family, and a pick runs `/model` in the
session through `POST /api/sessions/:key/model` once its turn ends. With history to re-read, the popover warns about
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
lists the conversation it routes to, and sends a picked command there). An `@` in any of them lists conversations
too, the project's own in a conversation's prompt and an Individual Contributor's field, so in Acme only Acme's, and
everyone in the tree in the door. A picked mention and an attached file draw as a tinted mark in the field's own weight,
because the caret belongs to the textarea and a wider glyph in the copy under it would put the caret left of the text
(`app/utils/mentions.test.ts` holds that). ↑ and ↓ move, Tab or Enter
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
`dialog open` for 2 seconds, the dock opens on that session whatever the command was, and a toast says why. A command that only prints reads as a dialog while it mounts, which is why one look isn't enough. `pnpm check:dialog` proves
both through real conversations. The chat draws a command as Claude Code does, `❯ /compact` with what the command
printed under it, and a name the session does not have prints the reason under it. A command sent mid-turn waits
for the turn to end, and a conversation started before 0.48.0 has to be restarted before it runs one, since its
mod hands the command to Claude as words.

That menu is the union of Claude Code's commands and the sidecar's own, in the prompt, the door, an Individual
Contributor's field and the channel's composer. The sidecar's exist only here and are never registered with Claude Code,
so a terminal does not list them, and their rows read `sidecar`. A name Claude Code lists or answers to stays Claude
Code's: its row wins and the sidecar's is dropped, and `shared/utils/__fixtures__/claude-builtins.json`, the builtin
names of the real command lists, is what a test checks the sidecar's names against. `SlashCommand.menu` builds the list
and `SlashCommand.sidecarOf` tells a typed command apart, both in `shared/utils/slash-command.ts`.

`/spawn [opus|sl] <prompt>` starts an agent through `POST /api/spawn`, `{ text, slug?, project? }`, in the workstream you
are in, the channel's or the one the conversation in front belongs to. It is an Individual Contributor on Sonnet at
xhigh, `opus` makes it Opus and `sl` makes it the Solution Lead on Opus. Its title carries the slug, so it lands under
the workstream and joins the channel with a line saying you spawned it. Your prompt is posted in the channel as your
post, which is its handover, and the agent starts with that prompt wrapped in the workstream's slug, its document and
its channel. Outside a workstream, from the door or a loose conversation, it starts a plain conversation in that
conversation's project, or the Assistant's, and `sl` is refused there. The project's live Domain Lead gets a note that
asks nothing of it.

`/offline @name` and `/online @name` take an agent offline or back online through `POST /api/sessions/<key>/kill` and
`/resume`. In the channel's composer every Claude Code command takes an `@name` and runs in that agent, as a prompt
would, so `/compact @Eva focus on the tests` compacts Eva and `/clear @Eva` clears her context. Without an `@name` it
says to name one, and a command that is not in the menu posts as the message it is.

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
seconds while the server is down. It never uses `--resume` on a job's own conversation, because that starts a new
conversation under a new key. The woken session keeps its key, its title and its role, since Claude Code restores the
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

Each project has its own terminal, docked at the bottom of the conversation's main panel and opened from the strip
that stands there while it is hidden, or with ⌥F12. Its header switches between Terminal, Run and Claude, names the project
in front, and lists that tool's tabs, and Hide puts the dock away. Terminal holds plain shells and never attaches: each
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
`Cela · 2 shells still running`. The server holds the shells, so a reload or a second window finds them with
their last screens, and they end when you `exit` or close them or the server stops. When the server restarts, the
page shows Reconnecting over the conversation and comes back on it, with your draft and the keyboard where they were,
and the tool you left comes back, with Claude attached again or a new shell in Terminal. A conversation that stopped or was removed sends the page to Listening. Attach while the
dock is open runs `claude attach <key>` in a tab of Claude's, Ctrl+Z there detaches it, and a conversation in another project
takes the sidecar there, the way any pick does. The terminal draws on the dark tokens in both themes, through
`data-theme="dark"` on its body, which `@cela/design` honours on any element. Run holds the project's runs,
described under Run configurations.

```
GET  /api/dock                                                               ->  DockTab[]
POST /api/dock/shell    {"project":"<key>","folder"?:"<absolute>","cols":<n>,"rows":<n>}  ->  DockTab
POST /api/dock/session  {"project":"<key>","key":"<8-hex>","cols":<n>,"rows":<n>,"typed"?:"/login","window"?:"<id>"}  ->  DockTab, 409 for a window's automatic attach to an offline conversation
POST /api/dock/<id>/close                                                    ->  {"closed":true}
WS   /api/dock/<id>     up: {"kind":"input","data":"…"} | {"kind":"resize","cols":<n>,"rows":<n>}, down: the pty's output
```

A browser lets any site post JSON or open a websocket to `localhost`, and these type into live shells, so every
one of them refuses an origin that is not the sidecar's own. The websocket replays the tab's last 256 KB first,
and closing it leaves the shell running.

### Taking an agent offline

An Individual Contributor or Solution Lead that is done reports it with `sidecar task <slug> post "<what you did>" --finished`,
which marks that post as its report, and waits. Its Domain Lead, the Assistant or you read it and confirm with
`sidecar task <slug> confirm <@name|key>`, or you with `POST /api/tasks/:slug/offline` from the page. The server reads who asks
from the caller's session, so an agent can't confirm itself or a peer, and a Domain Lead only confirms agents of its own project.
It refuses, and stops nothing, unless the agent's last post in the channel is a finished report and nothing is open on it: a turn
running, a command row running or landing, a background task, a workflow, a question or permission card, a raise still waiting
for you, or an escalation. A finished report's own raise does not count. Past that the agent gets one last turn, which says the
confirmation and asks for one line and nothing new, and when that turn ends the server stops it, writes an offline line marked
confirmed in the channel and `Took Pip offline` in the workstream's history. The turn is read off the transcript, because a quick
answer ends faster than the busy bus can be polled. A last turn past 2 minutes, or one that opens something, keeps the agent
online and `GET /api/tasks/:slug/offline` says why. A conversation with a terminal attached, a dock session tab or a
`claude attach` process is held, and goes offline when the terminal lets go. Offline is not finished: the transcript, the title
and the place in the channel stay, the workstream's state does not move and an @ wakes the agent.

In the channel a finished report carries a Finished line under its text. On the agent's last post, while it is online, you get
Take offline there, and a later post of the agent takes the press away and leaves the mark. Pressed, the line reads Going offline
and who is reading the confirmation, then Finished and Offline once the stop lands. A refusal says the agent stays online and
nothing was stopped, with a row for each open thing and an Open that goes to its chat or its post, a terminal hold reads Goes
offline when its terminal closes with Keep online beside it, and a stop that did not happen says why. `pnpm check:offline` drives
all of it with real conversations and a real page: who may confirm, the refusals, a turn in flight, the Domain Lead's verb, and
your press on the page's own button, your ✅ on a finished report, and the stack card for one raised to you.

Only ✅ confirms, and 👍 stays a plain yes. A finished report that is also raised to you is a stack card tagged Finished with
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
row and nothing queued behind it, across every project. One card in the stack and one entry in the bell say how many stopped, name
each conversation and carry **Continue all N**. `POST /api/stopped/continue` takes `{ keys }`, checks each one again, and sends
only to the ones that still qualify, answering a row per key: sent, or `working`, `offline`, `moved` or `failed`. The card then
reads `Sent continue to 2 of 4`, goes after 3 seconds, and when one didn't arrive it stays with only that one and `Continue 1`.
Nothing continues on its own. `pnpm check:stopped` drops a stub model's connection for three real conversations and reads the
chat, the card, the bell and the press, including one that finds a conversation working again and one stopped on a rate limit.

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
older mod keeps the old retry, which starts a turn at once and never reads `Approved`, until it restarts. `pnpm check:blocked`
drives all of it with a stub as the classifier, and fails when a press starts no turn, so what the real one does with an approval
is still unmeasured.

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

`/feedback` starts a headless `claude --safe-mode` on the server and sends it `submit_feedback`, so Claude Code's own credentials
carry it and the report holds your words and no transcript. `pnpm check:sheets` drives all of it on an isolated server with a stub
model and a fake OAuth server, where Claude Code refuses the report, so the send itself has never run.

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

The board Claude keeps sits above the prompt, read only, and reads as the terminal's list does: what Claude is on with its
time and output tokens, up to five open items, then what is left and done, which opens every item. Its first line folds it and
the fold is remembered for every conversation. It goes when everything is done. With no board the working line carries the time
and tokens. Your message says when you sent it, and a quiet line under a reply says what the turn took,
`Worked 7 min 14 s · ↓ 67k with 3 agents`, whose tooltip splits the agents and gives new input, cache reads and cost. A turn you
stopped reads `Stopped after 1 min 12 s · about ↓ 3k`. The right of the faces row holds the branch and any merge request this
conversation opened, the board's count, and what runs in the background with its time, its tokens and Stop. A workflow's agents
are listed there and stop from `/workflows`, because they have no id `TaskStop` takes.

The board is read from `tasks/<session id>/*.json`. What a turn took comes from the transcript and its agents' files, so it reads
the same after a reload and past turns have it too, and an agent's tokens belong to the turn that started it even when it ends
later. A stopped message wrote only the figure its stream opened with, so what it had said by then, at about 4 characters a
token, stands in for it. The cost is the one figure the transcript does not hold: the mod takes it at each turn's end and it is
kept in `~/.claude/sidecar/worked/<key>.json`, so a turn from before this has none. While a turn runs the mod counts its steps
and tells `POST /api/sessions/<key>/turn` at most once a second, the exact sum of the finished steps plus the running step's
characters, so the figure is rounded and can jump a little when a step ends. A conversation on an older mod shows the time alone
until it restarts. `pnpm check:turn` drives all of it on an isolated server with a stub model that streams, in about 2 minutes.
Run `pnpm build` first.

### Running a command from the chat

A press of Run on a shell block in an answer, or a `!` at the start of the prompt, opens a live terminal at the end of the
chat, with a real pty in the conversation's current folder. It starts at 6 rows, grows to 24 and then scrolls inside. Your keys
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
output and anything an agent relayed get no Run. `pnpm check:shell` drives all of it on an isolated server with a stub model,
and pastes a secret through a reader that echoes it, then reads the model's requests, the transcript and the event log for it.

### Run configurations

The run widget in the window's bar runs the project's commands without leaving the workspace. Its menu
lists the `package.json` scripts and `Makefile` targets of every repo one level under the project's folder,
grouped by repo and then by file, followed by the ones written for the project, with a filter at the top whose
Enter runs the first match. The repo the conversation runs in heads the list when its folder is inside one, and
the first `dev` in that order, else the first entry, is the pick until you choose another. A script runs through the runner its lockfile names, pnpm, bun or yarn, else npm, and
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

Ask the Assistant for one opens the door with a draft for the project, and the Assistant writes the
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
sidecar task <slug> assign cela
sidecar task <slug> rename "Right-click menu on the Tasks tree"  # a new title, the same slug
sidecar task <slug> describe "The org tree: who shows where and in what order"  # its one line; --clear takes it away
sidecar task <slug> kind permanent                    # or temporary, the default; new takes --permanent
sidecar task <slug> escalate "Which model runs an Individual Contributor?" --options "Sonnet xhigh" --options "Opus" --quote "the text it is about"  # --options a,b splits one-word options only
sidecar task <slug> hire "a tester, to drive the CLI, Sonnet xhigh"
sidecar task <slug> judge "Yours, it sets the budget of every task" --pick 1
sidecar task <slug> judge "The transcripts settle it" --pick 1 --settle  # within the Domain Lead's reach
sidecar task <slug> decide 1                          # or decide "your own words"; --thread <n> names one
sidecar task <slug> decide --told "his own words"     # an agent files what you told it, on your word
sidecar task <slug> done                              # a lead's: finished, waiting on your mark; at your own terminal: archived
```

Each verb rewrites the stamp in the layout Mode writes, appends to the workstream's history and publishes on the
event bus, so an open workstream updates as it happens. An escalation is a thread on the document with an `ask`
holding its options, the Domain Lead's verdict and pick, and in the end the decision; it blocks the workstream, and
deciding it puts the workstream back to running and tells the conversation that asked, under the `[[sidecar]]`
marker. A hire is the same thread with Approve and Refuse, and blocks nothing. Who called is read off the
conversation's title: a role token makes it that role, and no token makes it you. A decide is yours alone, so an agent, the
Assistant included, is refused and the question stays open, while your terminal, a conversation with no role and the page
decide, and so does `/sidecar task <slug> decide` typed at an agent's own prompt, because the mod marks what you typed with
`SIDECAR_TYPED`. An agent you told your answer files it with `decide --told "<your words>"`, which settles the thread the
way a decide does and is kept in your decisions, but is filed under the agent's own name as `Sol, on your word` in the
history, on the card and on the step, so it never reads as you typing it. Your words, or an option's number, are the
decision, a conversation of yours is refused with `you are <your name>`, and the conversation that asked hears
`<Your name>'s decision, as Sol recorded your words`. A done, or a `state archived`, from a role conversation moves the workstream
to finished, which waits on your mark, and a done typed at your own terminal, from the strip's Archived step or from
the tree row's menu is your mark: the workstream is archived and the history files it as your decision, the way a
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

Each workstream has a channel its conversations share, kept in `~/.claude/sidecar/channels/<slug>.jsonl`
beside the history, one line per post or system line. Nobody types its members in: they are the conversations whose
title puts them under the slug, the Solution Lead and the Individual Contributors, plus the project's Domain Lead, and
whoever joined stays a member once offline or retitled, sorted after the ones online, until its conversation is
removed. A removed member leaves the list, and the channel answers it apart as `removed`, with its role, title and
the name and icon `agents.jsonl` kept, so its posts still say who wrote them. The channel catches up each time
it is read or posted to, so a member it has not seen before gets a join line, a member whose process ended gets an
offline line, one that comes back gets an online line, one whose conversation is gone gets a single removed line in
place of the offline one, and the workstream moving to archived or back out of it gets an
archive or a restore line naming who moved it. A join line names who spawned the agent, read
from `session.spawned`, which the sidecar records when it starts a conversation for you and anything else records by
importing `Spawns` from `server/utils/sessions/spawns.ts` and calling `Spawns.record({ key, by })`.

A guest is the one member a title does not put there. An `invite` line names who invited it, and from then on it
gets what a member gets, an @ and `@all` reach it, it posts and mentions members and its presence lines show, while
it keeps its own title, its row in the tree and its own workstream. Only an `uninvite` line takes it out, since a
member that joined by its title stays until its conversation is removed, and `uninvite` refuses such a member. The user
and the Assistant invite from the sidecar, and the channel's Domain Lead from the CLI, which refuses anyone else.

The first time a conversation shows up online with a title, or its first join line, draws its name and its icon, at
random and once: a short given name no other
agent of its project holds, and an icon from the 64 of the pack. Both are kept in `~/.claude/sidecar/agents.jsonl`
keyed by the conversation's key, so they hold across reloads and restarts, and the server puts them on every
conversation it lists and on every channel member as `agent: { name, icon }`. The Assistant gets neither and keeps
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
it into the author. An empty session is your own terminal and a conversation with no role token is your own conversation, and both
are you. A role in the title is that agent, whether it is online or a leftover of one that stopped. A key a move left answers as
where it went, and a process on a new id the server is still following acts under the id it held, since that id has no title yet.
A session nothing on disk knows is refused, so it can never land as you.

A post with no @ notifies no one. `@<name>` delivers it into that member's inbox, which interrupts its turn and, when the
member is offline or its process is down, first wakes it, so it takes the post up in its next turn whoever wrote it. `@all` interrupts every member online but the one posting and wakes no one, since after Stop
all agents one `@all` would restart the whole channel. `@boss` raises it to you: the post counts as waiting
on you, the workstream with it, until you answer in its thread, and your answer is delivered to the agent that asked,
waking it if it was offline, the way a decision reaches the conversation that escalated. A raise notifies you the way
an escalation does, through `channel.raised`. An agent can @ only the channel's members and is refused otherwise,
while you and the Assistant can @ any conversation, and one outside the channel gets the message with the command for
its one read, the channel up to that message, and may answer in the thread of that mention alone, whether the mention
opened the thread or sits in one of its replies. A wake that fails lists the
member as missed in the post's reach, and the CLI says `woke Tess from offline and delivered it` or `could not wake
Tess from offline, so it never got the note`. An @ to a removed conversation, by its name or its key, is refused
with the reason, since nothing can reach it anymore. What a member receives says who said it in which channel and gives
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
post can be reacted to by a member, you and the Assistant, and never in an archived channel. 🙋 is how an agent takes a post:
a second agent that adds it is told who took it first. A reaction notifies only when it is on a post that mentions you, which
is a waiting `@boss` post. Any emoji of yours on one clears it and takes it out of the bell at once, and one note follows 3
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
its Solution Lead or the Assistant, and answers `{ killed, refused }`; `POST /api/tasks/:slug/resume` with
`{ keys }` resumes exactly those, which is the kill's Undo. `GET /api/channels` counts the raised posts per channel,
and `channel.changed` carries the new count with every change.

### The channel panel

A workstream's row opens its channel over the main panel, with four tabs: Messages, DMs, Document and Artifacts, the third being
the workstream's document and history as they were. A workstream lands on Messages and a backlog one, which no project
has taken yet, on Document. The channel has no header of its own, since the one top bar names the channel, shows a chip when it is temporary, in the backlog or archived, with no chip on a permanent one, and stacks its
members' icons, the online ones first by name, with who is offline in the tip.

Messages reads like Slack. Each post has the agent's icon, its name, its role and the time, and hovering the name says
what it works on. A post's text draws as markdown through the same `Prose` the conversation and a Markdown page use, in
the stream, a thread, the raise's notice and the DMs tab: bold, links, quotes, lists, tables, headings and fenced code
with its copy button show as written, a closed mermaid fence draws, and a page's path alone on its line frames. A mention
keeps its colour inside a list or a quote, and one in backticks or a fence stays a word, as the server reads it. Where
plain text is right, the reply-to line, the DMs list and a system notification show the text with its markers stripped. Clicking an icon opens that agent's conversation, which its hover card also offers as a button. Join,
offline, online, removed, archive and restore lines sit centred in small muted type, as "Tess went offline · taken
offline by you", "Tess is back online" and "Lou was removed · the posts stay, and an @ no longer reaches them". Such a line shows only on the day it happened, and `sidecar task <slug> channel` keeps them all. A removed agent's posts stay with its name and icon, grayed out with a short gray bar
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
bar: Open the agent's conversation, which a post of yours or of a removed agent does not offer, then Mark read on a
waiting `@boss` post, then Copy link and Copy id, which shows the post's id and is the one `sidecar task <slug> react`
takes. Mark read clears the post's bell row, its red and the tree's count, and a reply or a reaction still answers it,
because the channel leaves a read raise out of what it lists as raised, which is why it stays clear after a reload and in
every window. It is kept in `notices-read.json`, beside `notices-done.json`, and `GET /api/notices` lists the ids as
`read`. `POST /api/notices/read` takes `{ ids }`. Copy link puts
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
author and time at the top left, and the zoom, Open and a close at the top right. A page in a post is a still look with a
title bar and an Open button, and a click anywhere on it opens the preview, where it runs in a sandboxed frame, scrolls in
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
sends with a workstream's slug, from the assistant's door while that workstream is open, joins its history whoever it went to. `sidecar task <slug>` run from a Domain Lead also marks
the history read. The door starts a new Assistant named from the words you typed, and its answer keeps what was said before a Stop hook, so a hook's forced extra turn only adds to it.

History, beside Document in the workstream sheet's bar, opens on where it stands: the fast model's two or three
sentences over the history, cached in `<slug>.stands.json` until the file changes. Below it each entry has its
time, an IC, DL or YOU badge and chips for what it moved, consecutive turns and nearby edits fold into one, a
line marks what is new since the Domain Lead read it, and your decisions filters to those. The entry you pick
opens to its full text in place.

On the document, an open escalation sits above the workstream with its options as one-click choices, the Domain
Lead's pick marked, or your own words, the four parts fold to one line each, and the Individual Contributor's rail row turns
red. Once settled it folds to a row that links to the history, and the strip says it was settled by you. A
waiting workstream says what it waits on, nothing for you to do, and a resumed or archived one says when.

The projects are the `projects` list in `~/.claude/sidecar/config.json`, each
`{ key, name, token, folder, image?, icon? }`, where `token` is the bracketed prefix its conversations' titles
carry, `image` a path to a picture the tree shows for it through `GET /api/projects/:key/image`, and `icon` an
emoji shown when there is no image. With no list there are no projects. A config that is not valid JSON or a list that does not fit also means no projects, so the server log, `sidecar status` and any command that reads the list say which, and a write refuses to replace a broken file.

## Desktop or web

A Web artifact has two setups, and which one you get is the surface you pick in `sidecar setup`. The
light option is the proxy above: a Web artifact is a framed page, and most sites, a sign-in asked once
inside the sidecar and a reCAPTCHA work, while a few sites refuse to be framed and passkeys do not.
Choosing desktop builds a small Electron shell around the same sidecar, packages it to
`~/Applications/Sidecar.app` and opens it. Inside the shell a Web artifact is a real top-level
page on Chromium rather than a framed one, so Gmail, Reddit and anything that refused framing all work,
and the comment layer, the pins and Ask Claude draw over it as before. Since Electron has no find bar of its
own, ⌘F there turns the title island into one for any artifact, searching the page and its frames, with ↵ or
⌘G for the next match and ⇧↵ or ⇧⌘G for the previous; a site with its own ⌘F, such as Docs, keeps it, and the
web surface leaves ⌘F to Chrome. ⌘+, ⌘− and ⌘0, or a trackpad pinch, zoom the whole app the way a Chrome tab
zooms, the page inside it included, and the zoom is kept across launches, while a file preview keeps its own
pinch and zoom pill. The tree's top row and the bar over the main panel are the app's title bar, so either drags the
window and a double click there zooms or minimises it as System Settings says, except while an artifact is
fullscreen, since its islands sit over them. The window keeps at least 760 by 560. The traffic lights sit at the left
of the tree's top row, on the room the page reserves for them and reports to the shell, which moves them with the
zoom, and that room goes while the window is fullscreen, where macOS hides the lights. On first launch the shell copies
your Chrome cookies into its own session, decrypting them with a key it reads from the login Keychain once
(the one macOS prompt you will see), so you arrive signed in to the same accounts as in Chrome. The app was
called Claude Code Sidecar until 0.75.0, and the install retires it: `tools/migrations/claude-code-sidecar-to-sidecar.ts`
quits the old app, moves its data folder to the new name and removes its bundle, and `--dry` shows the plan.
`sidecar import` re-reads them later, with the app closed. The cookies are a copy rather than shared live,
so a session that expires is refreshed by importing again. A site's own sign-in popup, Continue with Google
and the like, opens as a sheet centred over the page with the rest dimmed rather than a separate window,
staying a real child window underneath so the sign-in still completes, though a fresh Google sign-in from
scratch may still be refused inside any embedded browser, with an Open in Chrome item in the View menu as
the escape hatch. A normal quit, ⌘Q or Quit from the menu or the Dock, asks when an agent is online, with Keep running and
quit as the default, Stop all and quit, and Cancel, and it leaves with no question when none is. A logout or a shutdown never
asks, and neither does `sidecar setup`, which quits the running app by launching it with `--quit`. Force Quit ends the app at
once, since no app can catch SIGKILL, so the agents keep running and the More menu stops them. On the desktop surface
`sidecar open` opens the app rather than a Chrome window;
`sidecar uninstall` removes it and all its data, back to a clean slate. The shell is `desktop/`, its own
pnpm package, so the Electron binary is downloaded only when you build the app and never by the light
setup.

## Events

Claude talks to the sidecar through events, the way a Kafka producer talks to its consumers. Each
event is one line appended to `~/.claude/sidecar/events.jsonl` under a topic, with the conversation's
key, the time and a payload, and the sidecar streams that log to every open window, so an event
published while the sidecar is down still arrives once it starts. The topics and their payloads are
`Topics` in `shared/types/events.ts`, and a topic only exists once it has a parser in
`lib/sidecar/events.ts`, which refuses a payload that does not fit it.

| Topic                  | Payload                                       | Published by                                                                                                                                                        | What the sidecar does                                                                 |
| ---------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `artifact.created`     | `slug`, `title`, `path`                       | the sidecar, when a conversation's list first records a page it was not showing                                                                                     | Lists the page, and a notification opens it                                           |
| `task.changed`         | `slug`, `state`                               | the workstream lane, for every stamp change and every history entry                                                                                                 | The open workstream reads itself again                                                |
| `task.escalated`       | `slug`, `title`, `thread`, `kind`, `question` | `sidecar task <slug> escalate` and `hire`                                                                                                                           | Shows the escalation and notifies you                                                 |
| `task.decided`         | `slug`, `thread`, `text`, `who`               | `sidecar task <slug> decide`, and a choice on the open workstream                                                                                                   | Settles the escalation on the workstream                                              |
| `terminal.changed`     | `following`, `held`                           | the server, when `sidecar terminal` connects, leaves or attaches a conversation                                                                                     | The rail's Attach and a chip's terminal mark                                          |
| `dock.changed`         | `tabs`                                        | the server, when a dock tab opens, ends or its running program changes                                                                                              | The dock's tabs and the shells still running, and each run's status and failing lines |
| `runs.changed`         | `project`                                     | `sidecar run <project> add` and `remove`                                                                                                                            | The run widget's menu reads the project again                                         |
| `conversation.changed` | `key`, `doing`, `asking`, `compacting` while it compacts, `presence` | the turn bus, when a conversation's turn opens or ends, a compaction starts or ends, a question opens or closes, or a kill or a wake changes its `presence` | The tree's marks, working, waiting on you or offline |
| `conversation.unseen`  | `key`, `endedAt`                              | the turn bus, when a turn ends, and again without `endedAt` once the turn is looked at                                                                              | The tree's dot, while `endedAt` is there                                              |
| `conversation.folded`  | `key`, `ids`                                  | `POST /api/sessions/<key>/fold`, with the conversation's whole list of hidden blocks                                                                                | The chat draws a block's stub or the block itself                                     |
| `agent.changed`        | `key`, `id`, `state`                          | the server, when the mod tells it a specialist's turn started or ended                                                                                              | The specialist's chip and its lead's mark                                             |
| `question.changed`     | `key`, `ref`, `questions`                     | the server, when the mod opens an AskUserQuestion or a permission prompt and again, without `questions`, when it settles                                            | The door and the chat draw the question and its options                               |
| `login.changed`        | `keys`, `since`                               | the server, when the mod tells it a turn failed for want of a login and again when that ask is answered or the login lands, `keys` being every conversation stopped | The notice stack's login card                                                         |
| `message.landed`       | `key`, `text`                                 | the server, when the mod tells it that a session took a sidecar message                                                                                             | The chat shows the message as landed                                                  |
| `usage.changed`        | `key`                                         | the server, when the usage the mod posts differs from the last it held                                                                                              | The plan block and the context meter read again                                       |
| `relay.sent`           | `from`, `to`, `text`, `slug`                  | `sendToInbox`, for every message whose caller names the conversation sending it                                                                                     | A channel lists the ones between two of its members as DMs                            |
| `channel.changed`      | `slug`, `raised`                              | the channel, for every post, reach and system line                                                                                                                  | The channel reads itself again, and the tree counts its raised posts                  |
| `channel.raised`       | `slug`, `title`, `post`, `from`, `text`       | a post with `@boss`                                                                                                                                                 | Notifies you the way an escalation does                                               |
| `notices.changed`      |                                               | `POST /api/notices/done`                                                                                                                                            | The bell reads its list again, in every window                                        |
| `session.spawned`      | `key`, `by`                                   | `Spawns.record`, when the sidecar or `sidecar relay --new` starts a conversation                                                                                            | The channel's join line names the spawner                                             |

A producer in this repo calls `publish({ topic, data })` from `lib/sidecar/events.ts`, and anything
else runs `sidecar publish artifact.created '{"slug":"…","path":"…"}'`. A component consumes with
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
which the app reads each time its event stream opens, since a restarted server knows none until they grow. A turn
that ends also publishes `conversation.unseen` ahead of that change, and `GET /api/sessions/unseen` returns the
conversations whose last turn nobody opened, each with its end time. `POST /api/sessions/<key>/seen` with the
`endedAt` the window saw clears that turn and no newer one, so a click that races a turn ending leaves its dot.

## Asking Claude

The assistant's door sits at the bottom right of every screen, the mascot with what the assistant is doing and
how many workstreams wait in the inbox. The pill and the panel are one surface: a click on Ask grows the pill's box into
the panel's with the drawer curve over `--duration-base`, the collapse shrinks it back over `--duration-snappy`,
the panel's height eases the same way as its content grows, and reduced motion leaves only the crossfade. ⌥↵ and
esc open and close it at once, since the motion contract never animates a keyboard toggle. Ask, or ⌥↵, opens it on the assistant, the newest live conversation titled
with EA, and what you write goes to it through `/api/sessions/:key/message`. What you are looking at, the
conversation in front or the workstream in front, is offered above the field as a dashed suggestion and never goes with
a message by itself: a click on it, or taking one of the prompt's suggestions, makes it the chip that goes with
your message, × takes it off, and it starts again as a suggestion whenever what is in front changes. A workstream's
slug goes with the message so it lands in that workstream's history. The door follows the assistant's turn off the conversation bus from a snapshot of its
transcript, so the mascot and the step line under it say what it is doing now, reading a file, running a
command or thinking, with a spinner on your message until it answers. Whether it works is read from
`conversation.changed` for its key, and only the last open message carries that line. A message sent while it is
mid-turn shows as queued until the queue hands it over, and once handed over it joins the turn already running, so
the earlier message loses its line and the one answer lands under the last. Beside that it shows a receipt for each workstream it moves, with Undo when it took one out of the inbox. A receipt keeps only the slug and the state change, and reads the workstream's project and title from the catalogue each time it is drawn, so an assign or a rename after the move shows at once, and a workstream that leaves the catalogue keeps the last title it had. Then comes its answer, and the question it asks
back in amber, with an AskUserQuestion drawn whole: its header, the question, each option with its description,
and whether it takes one pick or several. Each question ends on a free text row, as in Claude Code, and a permission
prompt has none. Clicking an option answers it, Enter or Send answers with the typed words, a multi-select collects its
picks and any typed words and sends them on Send, and several questions go back together once each has a pick, posted to
`POST /api/questions/:ref/answer` with the call's tool id and the answers keyed by question text. The door and the
chat learn the question from `question.changed` into one `$questions` store and draw it with the same
`QuestionAsk`, so a pick in either closes the other. The mod hands
them to the waiting call, so the terminal's dialog closes and the model reads the same result a pick in the
terminal gives. The terminal stays a place to answer, with an Attach beside the options, and whichever answers
first wins. A message typed in the field still waits in the queue behind the open question, and an answer
the session never takes, one with no sidecar mod or already answered, says so and points at the terminal.
The block goes back to working once the answer lands. The header's Assistant name opens a menu of every
assistant, each with its mark from the turn bus, as the tree draws it, and its key, and New assistant, whose next
message starts one with no history. With no assistant running the door
says so, and your message starts one through `POST /api/assistant`, which runs
`claude --bg --agent executive-assistant` in the meta project's folder, both set by `assistant: { agent, project }`
in `~/.claude/sidecar/config.json`. An @ in the field lists everyone in the tree, and picking one writes their
title and key into the prompt, so the assistant knows whom you mean while the message still goes to it. When the
inbox has workstreams and nothing was asked yet, the door opens on it with each one's Route to.

A file pasted or dropped into the field, of any type, uploads to `POST /api/uploads?name=<file name>`, which saves
it under `~/.claude/sidecar/uploads/door/` with its own name made safe and a `-2` when that name is taken, keeps the
20 MB cap, and returns its absolute path. The field shows it as `@name` drawn as its own mark, a paperclip in the
info tint, which the conversation picker never reads as a pick, and the message carries one `Attached: /path` line
per file still named in it, never the file's content, so the assistant reads it with its own tools. An image shows
above the field as a thumbnail chip with its name and a ×, which takes its `@name` out of the text, and hovering it
previews the picture.

A comment asks a blank Claude on the side: Ask (⌘↵) in the comment popover opens a side question card where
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

Bare `/sidecar` is `sidecar open`: it starts the sidecar when it is down and points it at this conversation,
brings a sidecar window already open to the front, and otherwise opens it as the surface `sidecar setup`
chose. Typing in a session's prompt still points the sidecar there, at most once every two seconds, and never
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
row, and the door draws it for the assistant. The engine leaves the hook running when the terminal's dialog is answered Yes, so the hook ends its wait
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

It also keeps the review the sidecar's Review face shows. Before Claude's first edit to a file, through
Edit, Write, NotebookEdit or a shell command, it stores what the file held, and each turn it records which
files moved, in `~/.claude/sidecar/review/<session id>/review.json` beside a `blobs/` folder of contents by
hash. Every hook reads the session id afresh, because a `/clear` carries on under a new id with no
`session.start` and a compaction can leave the mod's state empty, so the review and the sidecar both move
to the live id and reload what is on disk. Review's approve and reject, for lines, hunks, files or a whole
folder, arrive as relayed messages whose whole body is the action's JSON, which the mod takes out of the
conversation and applies itself, so it stays the only writer, and a reject tells Claude which files
changed under it. Every decision keeps both sides of what it touched, so Review's ⌘Z undoes the last one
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

The sidecar keeps the latest target in memory and streams it to every open page on `/api/follow/stream`.
While a page listens it also reads Terminal's front tab title with osascript once a second and points the
sidecar at the conversation that tab switches to, so a terminal tab switch counts as moving without typing.

A move by typing or by Terminal's tab no longer switches the sidecar: the page follows only what Claude points it at,
`source: "claude"`, so an explicit `/sidecar` or `sidecar open` always lands, and so does Listening, which has no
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
refuses rather than asking blind. These go through `server/utils/owner.ts`, after the
page check and after the body validates, so a plain request or a broken rule never raises a prompt. It runs `native/owner-check.swift`, built into `.output/native/Sidecar` by `nuxt build`,
so the build needs `swiftc`, which asks with `LAContext`: Touch ID where the Mac has it and the login password where it
doesn't or the touch fails. Only exit 0 writes. Exit 1 is refused, 2 is cancelled, 3 is no login session, 5 is macOS closing
the prompt, and anything else, a missing helper or 60 seconds with no answer refuses too, and the page says which. What asks
and the prompt's words live in `shared/utils/owner-asks.ts`, and the refusals in `server/utils/owner.ts`. One prompt opens at
a time. Allow once stays one press. `SIDECAR_OWNER_CHECK` names the program and `SIDECAR_OWNER_MS` the wait, and the
isolated server points the first at a fake, so no check needs a finger. `Sidecar --check` says whether it could ask, with no
prompt, and the server runs it once at boot and writes the answer to `server.log`, `GET /api/owner` and `sidecar status`,
because a server in a Background session would refuse every touch. This guards the routes and not the files, because an agent runs as the same user and can edit a settings file or
replace the helper, which is an act the classifier can read.

A call with no `Origin` is allowed, because the CLI, the hooks and the agents have none. A browser leaves it out on an
`<img>` or a `<script>` from another site, so `Sec-Fetch-Site: cross-site` or `same-site` gets 403, and same-site counts
because a site the proxy opened sits under the sidecar's own name. `server/middleware/host.ts` refuses a `Host` outside
those names, `127.0.0.1` and `[::1]` on every route, because a page on a name rebound to this machine asks same-origin and
sends no `Origin`. The terminal's websocket passes neither middleware, so it checks its own `Origin` and refuses a call
with none.

A page framed in the chat or a post runs with `sandbox="allow-scripts"` and no `allow-same-origin`, so its origin is opaque
and the API refuses it. Open in the pane runs it in the sidecar's origin, because the user chose that. `?framed=<theme>` on
`/artifact/<slug>`, `files/raw` or `/uploads` puts `lib/web/page/framed.ts` first in the document, which gives back what
the sandbox took: the app's theme, no second theme toggle, `localStorage` and `sessionStorage` held in memory, a pinch that
zooms the frame, an Esc that closes the preview, and links. A web link opens through the app, only on a real press, and a local file or the sidecar's own
host stays behind Open, because there it would run outside the sandbox. A frame still can't load a file beside an attached
page, or reach a relative path through `fetch`, a module script or a font, and it can't show a dialog, open a popup, submit
a form or download. Open does all of those.

Every route answers `frame-ancestors 'self'`, from `routeRules` in `nuxt.config.ts`, because a page that another site frames
would still run in the sidecar's origin, with the API. The desktop app's webview session strips CSP from other sites and
keeps it on the sidecar's own pages. A foreign page can still send a whole tab to `/artifact/<slug>`, where the page runs in
the sidecar's origin, and `pnpm check:origin` prints that as a note.

## Develop

The app is `pnpm dev`, `pnpm typecheck`, `pnpm test` and `pnpm build`. The mod is one hooks module,
`hooks/register.tsx`, with the review logic in `hooks/review/` and one file per other domain beside it
(`pick.ts`, `delivery.ts`, `asks.ts`, `effort.ts`, `report-usage.ts`), checked with `pnpm test:mod`, which runs
`claude plugin validate` on the repo root and `claude plugin test` on a copy of the mod alone, since the
test runner takes every `*.test.ts` under its folder.

`pnpm check:names` scans every tracked file for a client, a ticket, a person or a private path and fails on any hit, with the words stored as hashes so the check holds none of them.

`pnpm check:dead` runs knip in about two seconds and fails on a file, an export or a dependency nothing reaches. A file that
only a glob, a spawn or a read by name reaches needs an entry in `knip.jsonc`, because knip cannot follow those.

`pnpm check:sheet` runs a build on an isolated server in headless Chrome and draws a live page in the sheet, the sheet growing
and shrinking, and a comment from arm to the tray, in about 15 seconds. Run `pnpm build` first.

`pnpm check:door` does the same for the ask door: the pill and its backlog count, the panel with its greeting, prompts and
context, the assistant picker, and Esc and Alt+Enter, in about 30 seconds.

A check that starts an isolated server cleans up after itself on every way out: `close()`, a throw, an exit, SIGTERM,
SIGINT and SIGHUP stop the run's Claude Code daemon and every child it has, and only then remove its folder. A run that
SIGKILL ends cannot, so the next check to start sweeps what a dead run left (`tools/render-check/leftovers.ts`): daemons
and their children, isolated servers, `sidecar-isolated-*` folders and `sidecar-render-check-*` Chrome profiles. A server
names no folder, so it is found by the `CLAUDE_CONFIG_DIR` in its environment, and one with no such variable, like the
shared one, is out of reach. A run writes an
`owner.json` with its pid and that pid's start time, and its folder is dead once that process is. A folder from an older
commit has no owner, so it counts as dead only when its `server.log` has been quiet for 30 minutes. The sweep stops a
daemon by its own pid and never the real one, whose `--json-path` is `~/.claude/daemon.json`, and it never runs
`claude daemon stop --any`. The same sweep counts and stops the probes of the render queue's test, a
`node --input-type=module` running `render-check/queue.ts`, when the `SIDECAR_RENDER_QUEUE` in its environment names a
`render-queue-*` folder of the sweeper's own temp dir that is gone, and the test ends its own probes on every way out.
`node tools/render-check/sweep.ts --dry` prints what a sweep would do without doing it.
`pnpm check:leaks` runs two live runs and a stand-in for the real daemon, ends one run with SIGTERM, one with a throw and
one with SIGKILL, and reads that the next start leaves no process and no folder while the live run and the stand-in
survive, in about 25 seconds.

At most four checks run an isolated server at a time on the machine, across every worktree, because the real-session
checks at once pushed the load past 100 and failed each other. `IsolatedServer.start()` takes a turn first
(`tools/render-check/queue.ts`), and it waits while all four are taken, printing `render queue: waiting for a turn, all 4
are taken by ...`, and also while the one minute load is above 30, printing `... the one minute load is 45, above 30`.
`SIDECAR_RENDER_LOAD_LIMIT` changes that limit. Every timeout in a check counts from when its turn began. All the servers
one check starts share its one turn, and `close()`, an exit, SIGTERM, SIGINT and SIGHUP give it back. `check:leaks` takes
one turn itself and starts its runs with `SIDECAR_RENDER_QUEUE_HELD=1`, which makes them take none, because it needs four
at once. A check that SIGKILL ends cannot, so a waiting check gives the turn of a holder whose process is gone to the next
one, and no order among those waiting is promised. The turns are files in `/tmp/sidecar-render-queue-<uid>-4`, and
`SIDECAR_RENDER_QUEUE` points them somewhere else. `pnpm test` starts the checks at once against its own folder, kills
one holder and runs one with a load limit of 0, and each of its probes ends by itself after a minute.

Each conversation's version history is a git repo in `~/.claude/sidecar/versions/<key>/tree`, made with an empty
template and `gc.auto` at 256, so git packs it by itself once a few hundred loose objects pile up. A store made
before 0.122.3 still holds its loose objects and git's sample hooks, and
`node tools/migrations/pack-version-stores.ts` packs every one of them once. It runs fsck on a store before it
touches it and again after, compares the commit count, HEAD, object count and how many of the hashes in its
`index.json` the store still holds, leaves a store that fails alone and exits 1. `--dry` shows the plan and `--home` points it at another sidecar folder.

The shared checkout, the one every agent's CLI runs from, can be guarded so its branch only moves by a fast-forward to
what origin has: `node tools/checkout-guard/install.ts --repo ~/Notes/projects/Cela/sidecar` copies
`tools/checkout-guard/reference-transaction` into that repo's hooks, and `--check` and `--remove` read and lift it.
Git runs the hook before any update of the branch the shared checkout stands on, from the checkout or from any linked
worktree, and refuses a commit, an amend, a reset or rebase to anywhere origin does not have, a rewrite of origin and a
delete, so a `git merge --ff-only origin/main` is the one way in. Other branches are free, so worktrees work as before.
Git's own `pack-refs` and `gc` pass, because pruning the loose copy of a branch that `packed-refs` holds leaves it where
it is, and a delete is refused whether the branch is loose, packed or both. The installed hook is a copy, so a change to
the script reaches the shared checkout only when `install.ts` runs again, and until it does `--check` says the guard is
not installed, because it compares the copy with the script byte for byte.

Removing a conversation in the sidecar also runs `mode forget` when the Mode
plugin is installed, found through `~/.claude/mode/plugin-root`, so mode's share of it goes too.

## Licence

MIT, in `LICENSE`.
