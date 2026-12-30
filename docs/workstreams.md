# Workstreams

A workstream is a `.md` in the artifacts folder whose stamp holds a state, which `sidecar task` and Sidecar's server
write. The state is one of unassigned, backlog, todo,
running, blocked, waiting, review, finished and archived, and a workstream is unassigned exactly while its project is empty.
Archived is your mark alone: an Individual Contributor's work ends in finished, and only you archive it. A workstream picked
in the tree opens its channel in the main panel in place of the conversation, and Document, in the channel's More menu, opens the sheet, which shows where the workstream is in its
life, its four parts, and the conversations on it: a conversation is the workstream's when its seat sits in that team or on
that ticket, and it lists with
the state `claude agents` gives it and the subagents running inside it. A comment on the document goes to the
conversation the stamp's `lead` names, else the first Individual Contributor on it. The selected Individual Contributor row, that one
unless you click another, has a message field that sends what you write through `/api/sessions/:key/message`,
and anything Sidecar sends an Individual Contributor that way lands in the workstream's history as your message. The field is the
chat's composer, so `/` lists the Individual Contributor's commands, which run as commands and not as a message, and `@` points
at the project's other conversations.

Edit, or E, puts the markdown in an editor beside the page it renders, and saves as you type unless the file
changed on disk since you opened it. A pasted image is saved to `~/.claude/sidecar/uploads/<slug>/` and linked
as `../uploads/<slug>/<name>`, which resolves from the artifacts folder on disk and from `/uploads/` in
Sidecar, and shows as a captioned figure. ⌘⇧K tunes the paragraph around the selection with the fast model, and
the proposal is written into the file between `<del data-sc-edit>` and `<ins data-sc-edit>`, struck and
highlighted until Keep or Discard, so a reload or the read view still offers it. Outside edit mode ⌘⇧K stays
Comment, and holding C comments in either.

## The workspace

Every screen is one window with two parts, the sidebar and one panel beside it. The sidebar and the plan's limits lie on the window's own ground, the panel is one shade off it and runs to the window's edges, and a line splits what stands side by side in it. The sidebar's top row holds the traffic lights and Settings on ⌘,. Settings are yours and no project's, so they grow out of that button over the whole window and fold back into it on esc. The project's name has the row under it, or shares that one in full screen, where macOS hides the lights, and its press opens a menu of every project with what can change about the one in front. The folded sidebar keeps the project's icon there. Under it sit the search on ⌘⇧F, the Project Lead with a count of what needs you, whose press opens its chat like anyone's, the project's Board, and then the organization: each domain by name, its lead, its teams as `#` channels and the agents in them. Every row is one height: a face or a `#`, the name, and under it the last thing said there with its time, which Settings can turn off. An unread chat shows a dot at the end of its row and its last words in full ink, and an agent that sleeps closes its eyes. No row carries a role code, a progress count or a second mark. ⌘[ goes back and ⌘] forward. Terminal and Run stand on the bottom edge, and each opens its own panel over it, Terminal also on ⌥F12. The sidebar resizes from its edge between 256 and 480px, remembered as `sc:tree`.

The window opens on what was in front when it last closed, kept in the browser as `sc:place`, and on the Project Lead's chat when that is gone or there was nothing.

A chat with one agent is made of bubbles. The agent's take a light tint of the agent's own colour and yours stay graphite. Each holds one thing, words with their formatting or an attachment, and at its foot the time, with one tick beside it once Sidecar has yours and two once the agent has read it. A line between two bubbles names the day. An agent texts you: it sends a message when it has something to tell you, each one a bubble, and a table, a drawing, a longer piece of code, a picture, a file, a thread, a ticket, an agent or a link is a bubble of its own. What you write is cut the same way. While it works, one line at the foot says what it is doing, in its own words where it wrote any, such as Checking how the labels are placed, and a press opens everything it did. Once the turn is over the line says Worked for 2 min and opens the same way. You can write while it works: it reads you as soon as the step under way is done, which is the second tick, answers and goes on. Whatever you write gets at least a message or a reaction: an agent that would end its turn without one is asked for it first, and if it still sends none, its last words stand as the answer. What somebody else says to the agent, a post that names it or another agent's message, is one quiet line with their face, their name and their words, and a press opens it where it was said. The time of an agent's last bubble says how long the turn took and what it cost when hovered. The head says who they are and where, with the plan, what they made and one menu. The one prompt sits at the foot, its face says who hears you, `+` holds files, and the row under it the branch, the lines to review, the mode, the model and the context. Settings, a screen of its own over the panel, holds the name agents call you, the theme, the last messages, how much of an agent's work the chat shows, the week's usage, the Claude Code version with Update or Check, and Put everyone to sleep, which asks first.

When an agent asks you something, the answers you can give wait on your side as buttons, the one it advises filled, and the one you press becomes your message. A question about tickets shows each ticket as a bubble under it, and with several each has a button of its own, beside one that does them all. "Send it back" asks what should change first. Buttons stay until you press one, and you can write instead. Every press reaches the agent as your words, `On your card "Merge the tiles?": Merge it`, "Not now" and the presses on tickets and handovers included, through `PressTell` in `server/utils/press/tell.ts`, and the chat leaves that line out beside the question it answers. In a channel the question is part of the post, with its buttons under it.

Pointing at an agent's bubble shows React, Reply and Copy beside it, and at yours Reply, Edit and Copy. Every bubble leaves that room at its side, so the icons never stand on words, and in a narrow chat they stack there in two columns. React turns the row into five emojis, 👍 ❤️ 😂 🔥 👀, and a press puts your reaction on the bubble's corner and a second press takes it back. The agent hears it 1.2 seconds later, time enough to take a slip back and `SIDECAR_CHAT_REACTION_MS` in the server, as a quote of the message with the emoji under it. It wakes an agent that sleeps, reaches one that works between two steps, and goes along with your text when you send one first. What comes back is up to the agent, a message, a reaction or nothing, and a turn it does nothing in leaves no line in the chat and no dot in the sidebar. A reaction that did not get there says why under the message and goes with your next text, and one taken back after that tells the agent nothing. An agent puts its own on your newest message, or beside the reaction you just gave, one or several, with the tool it texts you with. Reply lays the message over the prompt as a piece with a cross, and the sent bubble carries it as a quote above your words, whose press scrolls to the message and rings it. A bubble is named by its turn and its place in it, `ChatSpot.of` in `shared/utils/conversation/spot.ts`, and the reactions of a conversation are one document of kind `chat-reactions`, written by `Reactions` in `server/utils/conversation/turn/reactions.ts`, sent by `UserWords` in `server/utils/conversation/reach/user.ts` and dropped when the conversation is removed. Sending from further up brings the chat down to your message.

What an agent made opens beside the chat, from the button in the chat's head or a press on a page in a message, as one page under its own name. The name is a menu: every page the agent made, newest first, then Changes, Files, History and Git, and a link or a file to open. Beside it sit what the page can do, fullscreen on F and the cross that closes it. The pane is one width for everything in it, 760 by default and 320 at least, remembered as `sc:sidebar` beside the open one as `sc:sidebar-face`, and the handle between it and the chat resizes both while the chat keeps 470. The list of a place, the turns or the file tree, docks on the right once the pane is 840px wide, resized from its edge as `sc:pane`, and under that the place is its list until you pick from it, with a chevron before the name to go back. `?face=review` picks a place and `?task=<slug>` opens a workstream.

The window reads its own width, down to 760 by 560: under 820px, or under 1700px with a page open beside the chat, the sidebar keeps only the faces and opens over the chat while the pointer or the keyboard is in it, so the page takes its room from the sidebar and the chat keeps its own.

A strip along the bottom edge of the window holds Terminal and Run, described under The terminal dock, and shows at its end what your Claude account has left, on every screen. It shows what the account has and nothing else, read from `GET /api/usage/stream`:

| The account | In the strip | In its menu |
| --- | --- | --- |
| Has limits, the 5 hours, the week or both | A thin bar for each with its percentage | How each filled up, drawn small, when it starts again or runs out at this pace, a model's share of the week, and usage credits where they are on |
| Pays by use | What this month cost, of the spending limit where there is one, with its percentage | What is left of it, or the day it runs out at this pace |
| Reports nothing, as an API key, Bedrock or Vertex | What today cost | This month, as Sidecar's own estimate |

A bar and its percentage are ink for most of the way, amber from 75% as a sign to slow down, and red from 90%, where the user should be careful what they ask for. A press opens a menu out of the strip, which leaves out what the strip says and puts the colour in a sentence. Fable may take at most half of the week, so its line reads as a share of the week beside that half, 24% of 50%, and its bar is full once the half is used. Settings shows the week, or the month of an account that pays by use, and `/usage` every line. The pace of the 5 hours counts once a tenth of them has passed, and that of a week or a month once 80% is used.

The menu begins with your plan and the email it is on. The chart of a limit runs from its start to the moment it starts again: the line is what was used, as often as Sidecar heard of it, its dots go on at the same pace, and the grey at its end is the time with nothing left.

The figures are the account's, so the server keeps one reading, the newest. A conversation says how far a limit moved as an answer moves it, and every 5 minutes the server has Claude Code ask the account again, without a model, so what another computer or a cloud session used shows without a message sent. A sign-in or a sign-out asks at once. It does so only while the window is on screen, which holds that stream open and is told each new reading there. A limit that started again since the reading counts from nothing until the next one. The estimate prices every message in this month's transcripts on this Mac at list prices, once each, though a fork copies them.

The tree is built from the conversations of Sidecar's agents, each of which holds a seat. The server reads them with
`claude agents --json --all`, since without `--all` the CLI returns only the running ones, and places them by their seats and never by their titles. Each project lists its domains,
each domain its Domain Lead, the conversation whose seat names that domain, and then its teams, each team the Accountable Lead and
Individual Contributors seated in it. A seat with no domain or team for its role shows nowhere until it is
placed. A running conversation takes the
latest title in its transcript, because agent view keeps the name it started with, often its first prompt, until its
turn ends, and the title is only what the row says.
A ticket has no row, since it lives on its project's board and is talked about in its team's channel, where a
`#<slug>` naming it opens the ticket. The project's lead, seated as PL, has the first row, above the Board. No conversation is ever done: an Individual Contributor is online or offline, and an
offline one stays under its workstream after the online ones, each group sorted by name, until you drag that team's Individual Contributors into an order of your own. A conversation whose agent has a name shows its face and that
name in place of its subject. The face always keeps its colour, and its eyes say its presence, open while its process runs and closed
once it is offline or removed. Beside something an agent wrote the eyes stay open, since the face there says who. A project starts folded
unless something in it waits on you, a workstream is raised to you, or it holds the open workstream or the conversation in front, and a fold you
open or close stays that way across conversations and reloads, kept in the browser as `sc:org-folds`. Drag a
domain by its name, a team by its channel or an Individual Contributor by their row to give it another place in its own
list, and the others make room as it passes. While you hold a domain or a team, each one in the list closes to one row
with its faces at the end, and they open again where you let go. Escape puts it back. Domain, Solution and Accountable
Leads always stand first, so they are not dragged. The order is kept in the browser as `sc:org-order`, and one it does
not name yet follows the ones you placed. A row's face says how its agent is: it moves while a turn runs and its
eyes close once its process is gone. A row whose agent runs draws the chat's own mark in place of the time, in that agent's colour: it ripples at work and breathes in thought, and a folded domain draws it for its agents. The other mark a row draws is a dot at its end, for something you have not seen, an ask
that waits on you or a turn that ended until you open it, and a red one where a turn failed. Its tip says which. The state behind it is
one of working, waiting on you, waiting on someone else, new, idle and asleep, and a raise in a workstream's channel wins over
the workstream's own state until you answer. A conversation works only while the turn bus says it has a
turn open, through `conversation.changed`, so a session `claude agents` still calls busy reads as idle once its turn
ended, and a workstream in progress works only while one of its Individual Contributors does. A turn open wins over
the workstream's own marks, so a blocked, finished or raised workstream reads as working while its Individual Contributor works and
its own state comes back when the turn ends, and so does a conversation with an escalation open. A
question or a permission prompt holds the turn, so that conversation still reads as waiting on you, and so does its
workstream, as it does when another of its Individual Contributors waits on you with no turn open. A question reaches
the turn bus, and a permission prompt never does, so the prompt is read from the session registry's `waiting` status. The specialists an Individual
Contributor hired have no row, and its Details list what runs in the background. A conversation with a specialist working reads working even with its own turn closed,
while a question or a wait on you still wins. The mod tells the server each specialist's turn
start and end, published as `agent.changed`, and a conversation on an older mod, or one the server has not heard since
it started, reads the specialist's own `subagents/agent-<id>.jsonl`, whose turn stays open until the model's last
message ends without asking for a tool, so an open turn with no write for ten minutes reads idle. The dot clears when the conversation comes in front, by a click on its
row or any other road, and a turn that ends while it is in front in a visible window never draws it. Sidecar
keeps which turns nobody opened in `~/.claude/sidecar/seen.json` with each turn's end time, so a reload, the desktop
app and Chrome agree. A project or a
workstream shows the dot while one of its conversations does and nothing waits on you. A workstream with an Individual Contributor working under it reads In progress
whatever its state, and its own status comes back when the turn ends. A row has no Attach, and the row in front has an ink bar. Clicking a conversation brings it in front, and clicking a
workstream opens it in the main panel in place of the conversation, on any screen, until you pick a conversation again.

A channel's Document is its sheet with Document and History, Edit, Comment and the conversations toggle in
its bar, and esc closes it back to the channel. The document renders like any `.md` in Artifacts, under the workstream's title and its strip, Inbox,
Backlog, Todo, In progress and Archived, where clicking a step moves the workstream there through the same lane once
it is on a project, and an escalation that settles puts a blocked workstream back in progress. A finished workstream shows a red
Finished step before Archived, and clicking Archived there is your mark, filed in the history as your decision, which
the strip holds off with "Put its agents to sleep first" while any of its Individual Contributors is online. The conversations on
the workstream sit in a rail on the right that the toggle hides, remembered as `sc:task-rail`.
Agents move the same states through the lane's verbs. An unassigned ticket is routed only from the Project Lead's route
ask, which sends nothing before your press and offers only its own project's domains, teams and agents as places. A ticket `sidecar task new` files outside a domain gets its domain from the
router, Haiku through `Agent.haikuShaped`, a `claude -p` in safe mode at medium effort with no tools on your Claude Code
login, given each domain with what its rule says it owns and its teams, and the home Project Lead's `CLAUDE.md` as the map
of which project owns what, which answers through `--json-schema` with one home out of the listed domains and `none`,
which zod parses again, cached until the workstream changes, and the ticket stays unassigned when it says too little to
tell. `PATCH /api/tasks/:slug` with a project assigns a task through the lane, so it lands in the history and on the bus.
Eight seconds after, unless it went back to the inbox, the project's Domain Lead, its newest live conversation
seated as a Domain Lead of that domain, gets the workstream to assess, told it is that project's Domain Lead. With no
Domain Lead running, Sidecar starts one, `claude --bg --agent domain-lead` seated on that domain,
with the same message, and `agents` in `~/.claude/sidecar/config.json` renames the agent
for any role.

Put everyone to sleep, in Settings, reads who is online from `GET /api/sessions/stop-all`, and it asks first,
with the count and Cancel beside it. `POST /api/sessions/stop-all` runs `claude daemon stop --any` once, from the server, and
answers who went to sleep and who did not, which every row and a toast show at once. That ends every background conversation
on the Mac, in every project, Chief of Staff and the leads included, and a turn in progress stops where it is, while terminal
sessions stay. The server stays up, and an @ or Wake up brings a conversation back.

Settings shows the Claude Code version the server runs, read from `claude --version`, with the day its link
was last repointed. Claude Code and Sidecar each update on their own, and neither waits for the other. The server asks the registry for
`@anthropic-ai/claude-code` once an hour, when the Mac wakes and on `POST /api/claude/check`, on the channel that `autoUpdatesChannel` names in Claude Code's own
settings, `latest` by default. A newer version goes in by itself through `claude update`, one run at a time. A Claude Code that
lies in Homebrew's `Caskroom` is one that `claude update` leaves alone, so there the server runs `brew upgrade --cask` for that cask
alone, without Homebrew's cleanup of every package (`HOMEBREW_NO_INSTALL_CLEANUP`), then clears its download out of Homebrew's cache. The cask names the channel, `claude-code` for stable and
`claude-code@latest`, so its newest version is read from Homebrew's own list (`SIDECAR_CLAUDE_CASKS`), which gets one after npm does.
Neither command says how far its download is, so `GET /api/claude/download` reads the file it writes, in `~/.cache/claude/staging` or
Homebrew's cache, against the size in the release's own `manifest.json` (`SIDECAR_CLAUDE_RELEASES`), and Settings asks for it twice a
second to show a bar, how much is in and the time left. That holds unless npm put Claude Code there, since npm writes over the program
that agents run on, and where nothing in Claude Code's settings or the server's environment turns its updates off (`DISABLE_AUTOUPDATER`, `DISABLE_UPDATES`,
`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`). Elsewhere, and once a version did not go in, Settings puts Update beside it with both versions, which
is `POST /api/claude/update`, and it adds one to the Project Lead's count. A failure says why under the row and changes nothing, and the next
hourly look tries again. A test copy only looks. `SIDECAR_CLAUDE_REGISTRY` is the package's address in the registry, `SIDECAR_CLAUDE_CHECK_MS` the
pace of the looks. The sweep below also notices a version that Claude Code put in by itself.

A running conversation keeps the binary it started on. Claude Code moves the idle ones to a new version by itself, mostly within a
minute, so the first sweep two minutes after one went in (`SIDECAR_CLAUDE_SETTLE_MS`) lets Chief of Staff offer to restart whoever is left, at the foot of the sidebar and in
Settings. `POST /api/claude/restart` is the yes, which holds for that version and through a restart of the server. The sweep then restarts each agent through the wake path (stop, then
`claude respawn`) once it is idle with no question, no permission prompt, no turn open and no words on their way, once per version.
`conversation.changed` starts that sweep, so an agent restarts as it comes to rest, and one a minute covers what no event told
(`SIDECAR_SWEEP_MS`). Words for an agent that is restarting wait until it is back, and so do its ticket, its worktree and its compaction. Until then its top bar
reads Restarts on 2.1.322, with Restart beside it for at once, `POST /api/sessions/:key/restart`. One whose restart did not work, asleep
or still on the older version, is in `failed`, so Chief of Staff names it with Try again, and a top bar that read Restarts on now reads Did not restart on 2.1.322. An agent on its way through a restart is noted in
the database, so a server that ends in the middle wakes it at the next start. Only background conversations restart, since a terminal
session has no job to respawn. The config screen lists the version, with a note until a conversation has started on it and the mod has answered.

`GET /api/claude/setup` says whether Claude Code can work on this Mac: `ready`, `missing`, `installing`, `failed` with a
`reason`, `signed-out`, with a `reason` when the last sign-in was refused, or `signing-in` with its `method`. While it isn't
`ready`, Chief of Staff asks for it on the way to a new project's folders, since nothing can read them without it, and goes on
to the folders by itself once it is. `POST /api/claude/install` runs Anthropic's own installer, `https://claude.ai/install.sh` or
`SIDECAR_CLAUDE_INSTALLER`, and only where there is no Claude Code. The script is read whole before any of it runs, so a page
sent in its place, such as the one for a country without Claude Code, becomes a reason in plain words. Nothing is downloaded
before Install it, which stands under the command it runs. The installer prints nothing until the end, so `installing`
carries a `download` read from the folder it downloads into, `~/.claude/downloads`: the version, the host, the bytes that are
in, the total from the release's own `manifest.json` and the time left. Chief of Staff shows it as it grows, then says which
version is in and where. `POST /api/claude/locate` takes the `path` that `which claude` prints, checks that
Claude Code answers there and keeps it as `claudeBinary` in `config.json`. The sign-in is Claude Code's own, `claude auth login`.

The server watches the folders a `claude` command can be in, so one installed or updated in a terminal is noticed within a second.
One gone for 10 seconds, longer than an update leaves it away, puts a row first in Waits for you while there is a project,
with Install it and I already have it, and `setup.changed` tells every window.

Everything that waits on you is an ask, one row of the `asks` table in `sidecar.db`: a raise, an escalation, a hire, a
question, a permission prompt, a plan prompt, a finished workstream, a stopped turn, a
missing Claude Code, a Claude Code update and a removal you missed. A row holds only the waiting, its kind and the line its chat shows, and points at its
source, so a post, a question or a prompt keeps its one home. `server/utils/asks/sources/` lists what each source has open,
and `server/plugins/asks.ts` syncs a source when the bus says it changed, and them all at boot. A prompt and
a stopped turn also show in the files Claude Code keeps, so a write there syncs those two, at most every 3 seconds
(`SIDECAR_ASKS_APART_MS`). A row the source no longer lists closes, as answered when the source
says how, so an answer typed in the conversation closes its line too, and a closed row never opens again. The Project Lead's count and its
chat read only this table, and every answer from them goes through `POST /api/asks/:id/answer` with a `pick`, your own
`text` or a question's `answers`, which asks for your fingerprint first when the option needs one and then runs that kind's
own code.

The Project Lead's count in the sidebar is what waits on you: an unanswered `@user` raise, an open escalation or hire, a
conversation on a question or a permission prompt, a removal you missed, a temporary workstream that is finished, and the conversations a
connection error stopped. `GET /api/notices` answers the open asks and the ones closed in the last 7 days, and the
count follows the bus, with no poll of its own. Pressing it opens the Project Lead's chat, where Waits for you stands over
the messages: one row for each ask, with the asker's face, the question, where it comes from and its answers as buttons, so
you answer them in any order. Five rows show and the rest stand behind a count. The list folds to one line that still says
the first question, takes at most three fifths of the chat, and is gone once nothing waits. A missing Claude Code comes
first, then what stops an agent, then what was asked longest ago, and no row changes places while the pointer is on the list or one is open. An ask
its row can't hold, a command, a list, several paragraphs or answers that explain themselves, has Read it or Choose instead,
which opens it in the asker's colour as it was written, with its answers under it. Write back turns the prompt to the asker
for your own words, while a line that starts a command goes to the Project Lead, whose model and context stay under it. An
answer goes 4 seconds after the press, with Undo in the row until then, and the row leaves with its ask. The last line names
who got it done, each a face to press, until you close it or leave the chat. A post raised with `--options` shows those as its
answers, one that asks for a ✅ has Go ahead, and a ticket that waits for you Sign it off, where words sent instead are the
note that sends it back. A question an agent asked in its chat, a plan or a
permission prompt can still be answered there. An ask leaves the moment it is
answered, here or anywhere else. A chat, a channel or a ticket something waits
in carries a mark on its own row too.

Chief of Staff stands beside Settings, at the top of the sidebar, as a button with its face and ⌘K. ⌘K, or a press on it,
brings it over the whole project from any screen, a conversation, a channel, a page, a ticket and the terminal included,
since the key is caught before any field, editor or page can take it. The button itself moves to the middle of the window and
opens into the prompt and the chat, while the project gets smaller and darker behind it, and the first key you type lands in
the prompt. ↵ sends through `POST /api/sessions/:key/message`, or `POST /api/assistant` when it has no conversation yet. What
was said within the last hour is there. Scrolling up makes the chat taller with what came before, down to the first message,
and scrolling to its end folds it to that hour again. Esc, a press on the project and going anywhere else send it back
into its button, and the prompt under it gets its focus back. ⌘K once more, or the arrows beside esc, opens the same chat in
its own space, which is the page of its conversation: the lead's row glides to its place in the sidebar, where every
project stands with its lead's face, their last message and what waits for you in it, and New project is over them. The
prompt stays where it is with the words you typed. A press on a row opens that project with its lead's chat, and esc or the
arrows at the top right go back to the last place you were. Either way that row glides to the top of the project's sidebar,
and only the chat over the prompt changes. Terminal and Run belong to a project, so they wait there. Before
its first conversation there is no space yet, and the second ⌘K closes it. An answer that comes after that, or a little one that waits for
you, puts a dot in place of the button's ⌘K. On the board and over the rules the prompt is the Project Lead's, and in Settings
it is Chief of Staff's without a call.

What Chief of Staff writes first grows out of that button where it stands, with its face, the words and the answers, and takes
no key from what you are typing. An answer to it, or a press on its words, opens the chat over the project with the answer
ticked. A press anywhere else folds it to the dot, also after a reload, and ⌘K opens the chat it is in. The server holds
whether a chat ended unseen and since when words nobody asked for stand in it (`server/utils/conversation/list/seen.ts`), so
every window shows the same. Before anyone wrote to Chief of Staff or to a Project Lead its chat has no conversation, and
what Sidecar says there stands under a key of its own, `unsaid:` and the project, until its first conversation takes it over.

What stops an agent waits in the count and on the tree until it is answered. A question shows in its agent's chat with its options as lettered rows, ending on a free text row, and
several questions come one at a time. Under it, Reject answers every question with a no, so the agent goes on without your
pick, and Close takes it away and tells the agent the question was dismissed. Close is `POST
/api/questions/:ref/dismiss`, which the hook's poll hears as a 410. A permission prompt has neither, because No already
says it. A permission prompt shows the tool and its whole input, which goes as
`tool` on the question because the question line cuts at 600 characters, with three lines of it and Read all. Allow once and
Allow always sleep until a clipped command is read, and No stays live. An escalation or a hire shows its options from its
ask and decides through the answer route, which runs the Document's decide, and a plan approval only opens. A turn that
failed with no login held waits: the mod tells the server through `POST /api/logins/<key>` on the failure and on every check
while it waits, and `DELETE` once the ask is answered or the login lands, and `login.changed` carries them whole. Chief of
Staff texts you about it once, whoever it stopped, with Use my Claude plan and Use an API key, and once the login lands the
server clears it and the conversations send their ask again. The design login has no message, because nothing
detects it failing.

A dismissal asks your Touch ID directly. `sidecar project remove`, `team dismiss`, `domain dismiss` and `agent dismiss`
from a conversation take a `--reason`, and the server does the rest while the command waits: it checks every target against
the role table in `server/utils/tasks/dismissal/reach.ts` and refuses the whole ask when one is out of reach or would remove
the caller, opens one prompt that names who asks, what goes and why, and checks again that the same conversations and teams go.
Then they go one at a time through `removeSession`, each team or domain archived once its conversations are gone, and one
that does not stop ends it there and is named. A domain takes its teams along: their conversations go first, its leads last,
and then the teams and the domain are archived. The command prints what went, or that you said no.

A prompt nobody answers within a minute, or that macOS closes, leaves a line with Try again and Dismiss, and rings. The
command says so and returns, and a second miss of the same leaves no second line. Try again checks every target first: one
that was removed or left the caller's reach meanwhile is struck, and you try again for exactly what goes, and an ask with
nothing left closes void. Otherwise it opens Touch ID again, and a conversation that does not stop keeps the line with what
is left. Dismiss closes it. The asker hears the outcome as a message, unless it was removed too. Your own terminal, a call
with no session, lands at once with no prompt and no reason.

The window shows who leaves, from the `dismissal.changed` event a removal starts with. When the project in front goes, its
people jump out of the sidebar into its chart and run back into its Project Lead as each one is removed, and the ink lets the
folders out again. The last screen waits for a press, which goes back to the last place you were at in another project, or to
the first project's Project Lead, and to the first run when none is left. One that did not stop ends the film and is named.
When a team, a domain or an agent goes, the ink of each one runs up the sidebar to whoever they answered to, the row folds,
and a chat of theirs moves there too. With less motion the rows go at once and a project shows only its last screen.

Right-click on a workstream row, in the backlog or under a project, opens its menu. Rename turns the row into the New
workstream field with the title in it, and Enter writes it through `PATCH /api/tasks/:slug {title}`, which rewrites the stamp
title and the heading and keeps the file name, so every link by slug holds. Describe, under it, does the same for the
workstream's optional one-line description, through `PUT /api/tasks/:slug/description`, where an empty answer clears it. It
lands in the stamp as `description:`, at most 140 characters with no line break or `-->`, and the channel's topic and the
row's tip show it. Under a project, closing a workstream takes two
steps. Put its N agents to sleep, in red and there only while some are online, runs `POST /api/tasks/:slug/kill`, which stops
the workstream's Individual Contributors alone and names them in its tip, and the toast's Undo, or ⌘Z, runs
`POST /api/tasks/:slug/resume` with exactly the keys it put to sleep, while a conversation that would not stop or start is
named in a toast with its reason, and then the strip's Archived step archives it. On an archived row Restore, in
its menu and as a button on the row, moves it back to the state its history says it left, finished when the history
never recorded it, with an Undo that archives it again, and its agents stay asleep. A workstream's menu has no Mark done and
no Remove. A backlog row's trash goes through
`DELETE /api/tasks/:slug`: it stops every live conversation titled as one of the workstream's Individual Contributors,
the way a conversation's own delete does, writes one history entry naming them, and moves the `.md` and its
history into `~/.claude/sidecar/trash/`. Undo, or ⌘Z, moves those two back through
`POST /api/tasks/:slug/restore`, and the toast says the stopped Individual Contributors stay stopped, since their transcripts
remain but their processes are gone.

Right-click on a conversation row, or on a conversation chip, opens the menu the chat's head has, headed by who the agent
is, its role and where it sits. Mention adds it to the prompt as `@<title> (<key>)`, Open in Terminal attaches an awake agent of a project
in the terminal panel and opens the panel, Show in the sidebar opens its project,
scrolls to its row and lights it, and Rename turns the menu into a field with the agent's name
in it, where Enter gives it the new one through `PATCH /api/sessions/<key>` with `{ name }` and its face stays. The head's menu also holds Details, with the branch, the folder, the pull request, the cost and what runs in the
background. Let go stops it through
`DELETE /api/sessions/<key>` with the transcript staying on disk. A background session the daemon owns ends
through `claude stop` and then `claude rm` on the job's own id, because the daemon resumes one that only got a signal,
and the row goes once `claude agents` no longer lists it. Any other process still gets SIGTERM.

Every session carries `presence`, `online` or `offline`, read from the registry's process in
`server/utils/conversation/list/presence.ts`, with a job's pid covering the moment before its registry file is written. Put
to sleep, in the row's menu and in the one in the chat's head, runs
`POST /api/sessions/<key>/kill`, which is Let go's first half: `claude stop`, with the transcript, the job and the
title staying. Wake up, in the same two menus and in the chat's head, runs
`POST /api/sessions/<key>/resume`, the wake below without a message, answering once the inbox is up. Both answer
`{ key, presence }`, or 409 with a reason when the state already holds. Both, Let go's `DELETE /api/sessions/<key>` and
`POST /api/sessions/stop-all` take only Sidecar's own page, so a process that sends no Origin is refused with 403. A stop on a key a move left stops the process where
it went. A stop Claude Code accepted that has not ended after 5 seconds answers `stopping: true`, which the page says as still
stopping, and the channel writes its offline line when the process ends. The routes and the CLI keep the verbs kill and
resume and `presence` its two values, while every word you read says asleep and awake. A kill or a wake announces itself as `conversation.changed`
with the new `presence`, and so does a process that starts in a terminal or dies on its own, which the server sees within a quarter of a second, so every open page agrees at once.
A conversation you let go has no session left, so it leaves the tree, and wherever it still shows, in a
channel or a DM, it keeps its name and its face. While a conversation is offline its model
and its permission mode are off with the reason in their tips, its context panel keeps the last share read and says to wake the agent for the rest,
and Stop does not show, since no turn runs. The prompt and the notes stay usable, because a
message resumes it.

Start fresh, in the same menu for a conversation that is online, gives an agent a fresh context and keeps it the same
agent. `POST /api/sessions/<key>/clear` stops a running turn the way an @name interrupts it, runs `/clear` in that
session and answers `{ from, to }` once the process has moved to its new session id. A clear moves a conversation to a
new id, and Sidecar keys everything on the first eight hex of the current one, so the move carries the agent's name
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
clear on a key that already moved answers that move, and the menu shows Starting fresh with a toast until it lands,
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
each channel it sits in gets one respawn line naming who asked, you or the Domain Lead you approved. The old
job stays stopped with its folder, scratch and transcript, and since a key a move left shows only while a process holds
it, the tree keeps one row and a wake or an @name reaches the new job. A start that fails leaves the agent stopped on its
old job, and a job in worktree isolation or a conversation in a terminal is refused.

The server follows the process, whichever command moved it, including one Claude Code adds later. Every 250 ms it compares
the registry with the moves it holds in the database, and a process on a new id with no move in flight is followed as a clear is, with no command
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

A conversation named by its key alone in backticks, as Sidecar's rule asks, or as `@<key>` or
`@<title> (<key>)`, in the chat, a comment thread or a side question, draws as its tree
row inline: the project's avatar, the row's mark, role, icon and name. Clicking the name brings it
in front, and hovering it says its role. Every form resolves by key against every conversation the tree lists, so an
ended one shows its check, while a key the tree does not list stays code or plain text, and a key inside a link
or other code stays as it is.

Moving to another conversation keeps the page, so the tree, its folds and every face already opened stay put
while they follow the new key.

## The conversation as a chat

`MessagePieces` in `shared/utils/conversation/message/pieces.ts` cuts what an agent says, what you write and what a post
says into bubbles. A bubble of words holds bold, italic, strikethrough, code, links, lists, quotes, tags and up to eight
lines of code. Whatever else a message holds stands in a bubble of its own, in the colour of the words around it: a table, a
drawing, code that is longer or names its file, a change, a toggle, a picture, a video, a page and a part. A message may be
only that. A list or a quote with one of these inside it goes along whole, so its order holds. In what you write a line
break stays a line break, a `::` stays as typed, and a drawing's fence shows as code.

The parts a message holds, each in a bubble or with the ones it touches, are `::chart`, `::stat`, `::progress`,
`::steps`, a `::status` that follows a PR, a ticket or an agent, and what you set, `::field`, `::choice`,
`::switch` and `::slider`. A `::button` says in lines what it does: run a command in the agent's folder, start, close or
create a ticket, merge or close a PR through your own `gh`, open something, or tell the agent something. The chat
shows that above the button before you press, asks once more where the agent gave a warning or your Deny rules hold the
command, then shows the run with what it prints, Stop, and Try again where it failed, which goes on from the step that
failed. What you set reaches the command as `$name` in its environment, so your words never become code. Every press is told
to the agent, with what you set and what was printed. In a drawing, a part with `data-press="<name>"` picks that button and
gives it its other `data-` values, and one with `data-live="<what>"` keeps saying how that stands. A part that does not
read is refused while the agent sends it, with an example. `shared/utils/markdown/told.ts` holds what agents read of each.

`::when` waits as `sidecar wait` does, for a PR, a ticket or another agent: Sidecar's server looks, and once it
happened it tells the agent, asleep or not, and shows you the words the agent left for then. A wait outlives a restart, and
what a chat keeps out of sight is that the agent was told, unless its detail is Verbose.

An answer can draw three things more. A closed ` ```mermaid ` fence draws as the SVG a `.md` page draws, from
`POST /api/diagram`, which runs the page's one renderer and answers 422 for a fence that does not draw. The SVG sits in
a shadow root so its bare `svg` and `text` rules stay inside it, and the theme's tokens inherit through, so both themes
come from one draw. The bubble is the drawing's only box, and a small overlay at its top right, shown while the pointer is over it or focus is inside it, holds Show the source and Copy. Show the source swaps in the code with its bar, whose toggle goes back to the drawing. A fence with no closing line stays code, and
so does a type the renderer lacks, an empty drawing and a flowchart cut off mid-line or written with a glued `A-->B`,
because the renderer draws those wrong instead of failing. A closed ` ```svg ` or ` ```html ` fence runs live in an
iframe with `srcdoc` and `sandbox="allow-scripts"`, never `allow-same-origin`, so its script cannot reach Sidecar, and
a CSP meta with `default-src 'none'` keeps it off the network. It holds Ink: `app/assets/css/visual.css` puts Ink's
tokens, Geist and the parts of a drawing (`DRAWINGS.md` in `@cela/design`) inside it, so an agent names a part, such as
`ink-box` or `ink-arrow`, and picks no colour, font or size. They sit in a cascade layer, so a drawing with styles of its
own keeps them. The one `ink-main` part wears the colour of the agent who drew it, and black and white where that is Chief
of Staff or nobody. The frame takes the theme on `<html data-theme>`, sizes to its content, draws a top-level `<svg>` with no `width` at its `viewBox` width, centred and never wider than the frame, and gets `sendPrompt(text)`, which sends the text as your next message in that conversation, only after a press
inside the frame. A part with `data-prompt="<text>"`, or an `onclick` that calls `sendPrompt` with a plain string, sends
on a click or on Enter, and on hover or focus it shows Sidecar's own tip over it, `Ask:` and the text on one line.
A bare `<svg>` block between blank lines draws the same way, and a fence that names its file stays
code. The path or slug of a page, a markdown document or a notebook
in the artifact folder, alone on its own line of a paragraph, is a bubble that holds the page in a frame of a fixed
height, and a click opens it. It runs sandboxed, as [Who reaches the API](who-reaches-the-api.md) says, it mounts when it first scrolls into view,
it follows Sidecar's theme, and it takes the pointer only after a press, so a wheel over it scrolls the chat. A path in a sentence or a bullet
stays a link, so the agent chooses by where it writes the path. Today a text block reaches the chat whole, so an open
fence is an answer that was cut off.

An answer takes comments the way a page does, and no other words in the chat do. Its row carries `data-cmt-blocks`, so
comment mode finds the block under the pointer with the page's `blockAt`: a paragraph, a list item, a heading or a quote
rings alone, a cell rings its table row, and a code block or a drawn visual rings whole, since its frame
lets the pointer through while comment mode is armed. ⌥ rings what holds it, the list, the table or the whole answer, and
a click on a link, Copy, Run or Show the source while armed picks the block instead. With comment mode off, a selection
in a message opens a reply bar over the selected words, which moves with them and shows them as a quote once they are out
of sight. ↵ makes the reply a piece of the prompt, `“quote” · your answer at 10:02`, and moves the focus there, so a
second ↵ sends it. Since an answer has no slug it is never kept as a thread.

Conversation is the session as a chat, read from `/api/sessions/:key/conversation` and its live stream. With
`?page=newest` the read answers the last ten exchanges with `before`, the cursor of the page older than them, and the
offset the stream goes on from, and `?before=<cursor>` answers that older page with its own `before`, absent at the
start. A page always starts on a prompt, the server picks every cursor and reads back from the end only as far as the
page reaches, and a call with neither answers the whole conversation. The chat has
two inputs: the prompt at its foot and your terminal. A message typed in the prompt goes through
`/api/sessions/:key/message`, shows at once and gives way to its own copy when the
transcript holds it, and one typed in the terminal shows the same way, with only its time under it, since both are
yours. A message that joins a turn already running, yours or a relay from another session,
gets no user row, only a `queued_command` attachment stamped with when it arrived, which the server reads as a user
turn marked `joined` that leaves the running turn open, so it stays in the chat after a reload. Claude Code writes
it only when the turn next reads its inbox, after the tool result it reads it with, and the mod rewrites a message
from Sidecar into the reminder Claude Code gives a message typed at the terminal, so the server keeps only the words
inside that reminder and drops every other reminder, with or without an id. The mod also tells Sidecar the moment it
takes the message (`POST /api/sessions/:key/landed`, published as `message.landed`), and while a turn runs the chat
draws it gray at its end, captioned queued, until the row lands and takes its place in full colour where
the turn read it. When the turn ends first, because Claude Code ran the message as a fresh turn, it takes its full
colour where it stands. A queued copy never hides the row that delivers it, and the two compare trimmed, as the transcript keeps it. A message of notes, read
by `QuoteNotes.parse` in `shared/utils/quote/notes.ts`, draws each quote as muted words on a bar with its note under it, the
first two pairs with Show more for the rest, and the words after its last `---` line below them, never folded, in the
sent bubble and its queued copy alike. What stands in
the chat is what was said: your messages, your commands with what they printed, the Compacted note with its summary, and
the agent's messages. An agent that sent none is heard through the last text of its turn, once the turn has ended on its
`end` turn, since until then it can still be a remark before the next tool call. Narration, thinking and tool calls with
their results stand behind the line at the foot, and once the turn is over behind Worked for 2 min, which stands where
the turn ended, says Worked until the time is known and stays open when you opened it while the agent worked. The line looks
only at what came after the agent's last message and at calls that still run. It takes the agent's newest remark as
something under way, so Let me look at the labels reads Looking at the labels, then what it wrote beside its command,
then the step of its plan, then the call itself, as in Editing labels.ts, and Thinking where there is none of these.
That is Folded, one of three choices in Settings. Hidden keeps the line and leaves the work out, and All of it draws
every remark and step where it happened. Each run of tool calls is one list of folded
rows, a call paired to its result by the provider's id: Read folds consecutive reads into one row whose files open in
Files at the lines read, Edited and Wrote carry the change's `+` and `−` counts, unfold to the diff with each side's
line numbers and open the file in Review, Ran shows the command with its description beside it and unfolds to the
output, and a failed call says so in red. The notes draw too, and the busy line says what the turn is doing. The
server clips what it carries, a run's output to its head and tail and a diff to 240 lines, and leaves a read's file
and an edit's receipt out. The switch is the three-way control beside the theme toggle in the tree's header, one setting for
every conversation, remembered in the browser as `cela-chat-view` and starting on Default, and the open conversation
redraws at once. A pending AskUserQuestion or permission prompt draws under the newest row while it waits on you in
Answers, and in Default and Verbose where its call sits, with its header, options and picks, and a click answers it through
the same `POST /api/asks/question:<ref>/answer`. Every run stays in History in both, where a turn opens with its tools, and
every edit in Review.

Claude's prose renders as everywhere else, with more in the chat, and leaves one blank line below every block, a
paragraph, a list, a quote, a fence or a table, as the terminal does. It reads the way the terminal draws it too: a
table is Ink's `Table` and scrolls inside itself when wide, and inline code is mono in the text's own color with no box,
where a short fence keeps its box and a longer one takes the bubble for it. These rules live
in `app/components/markdown/message.vue`, so they reach the chat, a post and a thread.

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
every fence a Copy. An image, video or audio file named by its path in backticks stays a link to Files in the
sentence and fills a bubble under that paragraph, in the order named, the picture on its own, the video with its own
glass controls, the audio with a waveform decoded from the file, each with the path and its type and size, and a
path that is not on disk draws nothing, which `GET /api/sessions/:key/files/stat` answers with a 200 either
way. A web link previews on hover with the page's image, title and host from `/api/web/preview`, which answers
204 when it finds nothing, and a local one offers Open in Artifacts.

A file path in a reply draws as a file chip when the file is on disk: an absolute path or a `~/` one, bare or in
backticks, or in backticks a path relative to the conversation's folder, where a bare name such as `package.json`
counts only with a known extension, and a path with no file behind it stays code. Hovering the chip shows a card
with the picture of an image or the first lines of a text file, its folder and its size. A click is
`POST /api/files/open`, which lists the file in Artifacts when Sidecar knows its kind (a page, a notebook,
markdown, an image, a video, audio or a PDF) and opens Files for anything else, refuses a file Sidecar keeps for
itself, and a right-click offers Open, Copy
path and Copy filename. The chat reads such a file through `files/stat`, `files/raw` and `files/content` for a path
it touched, sits under, or names in a message of its own, never one Sidecar keeps for itself, and writes through none of them. A markdown quote draws with a grey bar
at its left, a lighter background and a text a size smaller. A conversation's title in backticks draws as that
conversation's chip like its key does, when exactly one conversation in the tree has it. In a sentence the chip is the
agent's icon with its presence dot, or the status mark when the conversation has no agent, then the role token and the
name, capped in width and no taller than the line, so it stays one token of its
paragraph. Hovering it shows a card with the title, what it is doing, and its project and workstream. An `@name`
that reaches an agent draws its icon with the presence dot before the name, and when it reaches a conversation in the
tree it shows the same card on hover, while `@all`, `@user` and a removed agent keep their one-line tip. A `#slug`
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
An image you attached through Sidecar's prompt draws the same way: the `Attached: <path>` lines
ending the message leave its bubble for the picture, and a file that is not an image or a page keeps its line.
A picture fills a bubble of its own, at its own size and at most 440px wide, with no card or file
chip and the time over its corner, and a click opens it in Files. An `.svg` is a picture too, drawn through `<img>` so a script
inside it never runs. An `Attached: <path>` of an `.html` file draws as a frame under the message, the way a page's path
alone on its line does, served by the conversation's own `files/raw`, and a file beside it needs Open to load. A diagram scales down to the column and never
clips, and a click opens it at its own size.

The prompt attaches files, from the paperclip, a paste or a drop, and blocks of text that another part of
Sidecar hands it through `$prompt().attach({ label, text })`, each a removable chip that goes into the message
under its label. An image shows as a thumbnail in its chip, and hovering the chip previews the picture, while the
message still carries `Attached: <path>` for the model. Enter sends, a message sent mid-turn reaches the agent at its next step, and with the field empty Stop, or esc,
ends the running turn through `POST /api/sessions/:key/stop`. Stop and the line at the foot show as soon as the turn bus
has the turn open, before its first block lands, and only while a model turn runs, so a `/clear`, a `/fork` or a note
Sidecar appended never shows them, and a `/compact` shows Compacting in that line's place, with no Stop, since a compaction is no turn for Stop to end. The model picker shows the session's model, read from its newest turn, and
lists the newest model of each family Claude Code offers, with the rest as Older models by family. The server asks the installed Claude Code for that list through `GET /api/models`, with the `initialize` request of a headless `claude --safe-mode -p` over stream-json, which sends no message, runs none of your hooks and keeps no session. The names, the line under each model and the cut-off for old models are the ones Claude Code gives that login, and Sidecar keeps no list of models, so a login that Claude Code offers Mythos sees it here and one that is not offered it does not. The list is read again when the binary changes and every 5 minutes, so a `claude update` or a new login shows with no restart or release here. The pill and the switch prompt name a model as Claude Code does when it is in the list, and read the name from its id otherwise. A pick that has not landed after 6 seconds, with no `Set model to` row and no turn since, turns the pill to `<model> · waiting`, and a press on a level while a pick stands in for the pill sends that level again, since the pill's value is then no turn's. A pick runs `/model` in the
session through `POST /api/sessions/:key/model` once its turn ends. A pick made while a turn runs is held in the page, so it never reaches Claude Code's queue, where a Stop would drop it: the pill reads `<model> · after this turn`, a second pick replaces the first, and the pick is sent the moment the turn ends. A pick that still has not landed once the conversation is idle is sent once more, and the pill's tip says so. With history to re-read, the list warns about
the cost first, and Switch sends it. Claude Code's own confirm stays shut, because the server answers `allow` to the
`PreModelSwitch` hook while a run Sidecar asked for is going, a typed `/model <name>` in the prompt included. A
`/model` typed in the terminal still gets the confirm, and a settings hook that asks or blocks still wins. `/model`
always saves the model as the default for new sessions, and Claude Code has no way to run it for one session, so a pick
in Sidecar reads the default from the file first, through `GET /api/sessions/:key/defaults`, since Claude Code's own read can miss a put back, and once the switch is done puts it back through
`POST /api/sessions/:key/defaults`. That write changes only the `model`, `effortLevel` and `modelSettings` keys, all three on every pick because Claude Code's next write brings back what its cache still holds, and lands on the file a symlinked
`settings.json` points at, so the link stays, and the row says the switch is for this session only. A Fable pick that needs credit consent opens that dialog in the terminal first, which no hook can
answer. The picker shows the pick until the next turn lands,
which names the model the session really runs.

The same pill holds the effort, as a segment under the models: `Opus 5.5 · Extra high`. A click, or `/effort` or
`/model` typed bare, opens it. A level picked there or typed as `/effort max` is held by the mod for this session, in
`$.store` under the session id, and a `turn.step` hook sends it on each request of the main loop, so it survives a stop and a
resume, a clear carries it to the new id, and it writes no setting. Claude Code's own `/effort` never runs, so its `Change effort level?` never opens on an older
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

Each conversation keeps its own draft, and so does Chief of Staff's prompt on ⌘K.

The prompt formats while you type, and what it shows is what the bubble will show. `**bold**`, `*italic*`, `~~gone~~`
and `` `code` `` turn as their last sign lands, and so do `[words](address)`, `- ` or `1. ` for a list, `> ` for a quote
and ` ``` ` for a block of code. ⌘B, ⌘I, ⌘⇧S and ⌘E do the first four, and a bar over selected words holds all of it.
↵ sends from anywhere, a list and a block of code too, and ⇧↵ is a new line or the next item. A link pasted over words
becomes their link. A pasted page keeps its bold, links and lists, its headings become bold lines and its table the lines
Markdown writes one in, and a pasted text is read as Markdown. A line that opens with `!` or a command stays as typed,
because its stars and dashes are part of it.

The draft is the Markdown itself, so sending, drafts and commands know nothing of the editor, a TipTap one that
`usePromptEditor` in `app/composables/editor/prompt.ts` holds. `readPrompt` and `writePrompt` in
`app/utils/composer/editor` go between the two, a paragraph for each line, and `PromptFlat` gives the menus the plain text
and caret they look at. They read only what a bubble of words holds, and the rest stays the text it is.

A message that opens with `/` and a name is a command, and the session runs it as the terminal would, a skill
included: `/compact`, `/effort status`, `/mode:ic new nav`. It goes through `POST /api/sessions/:key/command` as
`{ name, args }`, and a slash later in the text, or a path such as `/Users/me/notes`, stays a message. Typing the
slash lists the commands and skills the session has, on the keystroke, and every prompt is one component,
`app/components/composer/input.vue`. The list opens inside the prompt, which grows to hold it. Each symbol lists one kind of thing: `@` the
agents, inserted as `@Name`, which wakes one only in a channel; `#` the teams, inserted as `#team`; and
`!` the tickets of the project, inserted as `![Title] (slug)`. `+` lists the same three in words, with Attach a file on top
and, in an agent's chat, its model and its mode under them. A `#` or `!` mention is a tag, with no side effect, and
ticket's tag opens it, while a ticket mentioned in a sent message adds one `mention` entry to its activity, kept once
per message. Backticks, headings and a `#` or `!` inside a word or a URL stay plain text. A name, a team or a ticket the prompt knows becomes the tag its bubble will
show, as soon as you type past it, and goes out as the words it stands for. ↑ and ↓ move, Tab or Enter
completes the name, and esc closes the list. A row reads as Claude Code's does, the name and its line, then where it
comes from, `user` for yours, the plugin's name, or `mcp`, and nothing for a builtin. The list is loaded when the
conversation opens and again when it changes, from `GET /api/sessions/:key/commands`, which answers at once with the
last list the session gave and asks a session that has given one for a fresh list in the background, since a mod from
before 0.48.0 would hand the ask to Claude as words. The server keeps that last list
per conversation in `~/.claude/sidecar/commands/<key>.json`, the mod posts it at `session.start` when a person is at the
prompt, which a `--bg` conversation has and a `-p` run does not, so one is there before anyone types and a `-p` run's
narrower list never stands in for a conversation, and a conversation that never answered, one older than 0.48.0 or asleep, gets the newest list from a
conversation in the same folder, else the newest from any. A change in a list reaches open pages as `commands.changed`.
`/context` opens the context panel inside the prompt, `/usage`, `/cost` and `/stats` the plan's limits with the session's
cost, `/status` the account, model, folder and session, and `/model` and `/effort` the list of models and levels, the one
a press on the model under the prompt opens. One of these is open at a time, a press outside or Escape closes it, and
none of them writes in the conversation. The slash list shows what you used last first, Enter runs the raised row and Tab
fills it in, and in a channel both fill it in, because a command there needs an @name. `/btw <question>` asks the conversation's own context on the side
while a turn runs, through a fork that uses no tools, and prints the answer, which the model does not see on its next
turn. `/login` makes the server run `claude auth login`, which opens the sign-in page in your browser, and a toast says
when it lands. `/login console` and `/login sso` pick the other two methods. `/logout` makes the server run `claude auth
logout`, because Claude Code ignores it inside a background session. `/release-notes` prints this version's notes, `/memory` the memory files in use, and `/keybindings` makes its
file and says where it is. A bare `/fast`, `/goal` or `/autocompact` says where it stands and how to change it, and a
path in what a command prints opens in Files. `/artifacts` and `/diff` open what the agent made and Changes, `/copy` copies
the last answer and `/copy 2` an older one, `/help` opens the slash menu, `/skills` prints the skills in use, and `/theme`
switches Sidecar's theme or sets it with `/theme dark` or `/theme light`. A bare `/export` names the file itself, writes it to the conversation's
folder and prints where. `/cd` and
`/add-dir` run with no terminal unless Claude Code has a permission question to ask, on an untrusted folder or a folder
outside the working one. That question stays Claude Code's own and opens in the dock, because `/cd`'s lists what the
folder's hooks and settings would do, and an answer from the server would let anything that reaches it widen an
agent's access. A command that draws a screen only a terminal can show, such as `/design-login`, runs in Sidecar's
own terminal: the dock opens that conversation with
`claude attach` and types the command there, so it draws its own screen, and Ctrl+Z hands the conversation back. It
works the same from the prompt, an Individual Contributor's field and the
channel, where `/login`, `/logout` and `/design-login` need no `@name`, since a login belongs to the machine and not
to one agent, and run in the channel's first online member. Nothing is typed while the conversation waits on a
question or a permission, since an Enter there picks the first option and could approve a tool use you never saw:
the route answers 409 with that reason, and the dock checks again right before it types. A dialog of the
command's own left open, such as a login you detached from, still takes the keys, and Esc in the dock clears it.
`/config`, `/mcp` and a few more draw their screen only without arguments. Claude Code flags none
of these, so the list lives in `shared/utils/command.ts` and the server stamps it on every list it serves, which a
session on an older mod reads too. A hand-kept list misses a command, and a screen opened in a background session holds
every later message until someone presses Esc there, so when a command sent from Sidecar leaves its session at
`dialog open` for 2 seconds, the dock opens on that session whatever the command was, and a toast says why. A command that only prints reads as a dialog while it mounts, which is why one look isn't enough. The chat draws a command as Claude Code does, `❯ /compact` with what the command
printed under it, and a name the session does not have prints the reason under it. A command sent mid-turn waits
for the turn to end, and a conversation started before 0.48.0 has to be restarted before it runs one, since its
mod hands the command to Claude as words.

That menu is the union of Claude Code's commands and Sidecar's own, in the prompt, an Individual
Contributor's field and the channel's composer. Sidecar's exist only here and are never registered with Claude Code,
so a terminal does not list them, and their rows read `sidecar`. A name Claude Code lists or answers to stays Claude
Code's: its row wins and Sidecar's is dropped. `SlashCommand.menu` builds the list
and `SlashCommand.sidecarOf` tells a typed command apart, both in `shared/utils/command.ts`.

`/spawn [opus|al] <prompt>` starts an agent through `POST /api/spawn`, `{ text, slug?, project? }`, in the workstream you
are in, the channel's or the one the conversation in front belongs to. It is an Individual Contributor on its seat's
model and effort, `opus` gives it the raised seat's and `al` makes it the team's Accountable Lead. Its title carries the slug, so it lands under
the workstream and joins the channel with a line saying you spawned it. Your prompt is posted in the channel as your
post, which is its handover, and the agent starts with that prompt wrapped in the workstream's slug, its document and
its channel. Outside a workstream it is refused, since an agent it starts sits in a team. The project's live Domain Lead gets a note that
asks nothing of it.

`/offline @name` and `/online @name` put an agent to sleep or wake it up through `POST /api/sessions/<key>/kill` and
`/resume`. In the channel's composer every Claude Code command takes an `@name` and runs in that agent, as a prompt
would, so `/compact @Eva focus on the tests` compacts Eva and `/clear @Eva` clears her context. Without an `@name` it
says to name one, and a command that is not in the menu posts as the message it is.

Respawn, `/respawn` in the prompt, is `/clear` with a new process: the
agent starts fresh in a new process and keeps who it is, and it runs at once on an idle or a busy agent, with no dialog,
because a busy agent's turn and shells stop. `POST /api/sessions/<key>/respawn` is a thin route over `Lifecycle.respawn`
that takes only Sidecar's own page, as the kill does, and answers the same `{ from, to }` as a clear, so `session.moved` turns an open view to the new key and the sidebar, the
tree and the channels stay as they were. In a conversation's prompt `/respawn` acts on that conversation, and in a
channel's composer it takes an `@name`, as `/offline` does. It has no undo, because the old process is gone.

Rewind and Edit sit in the foot of each of your messages beside Copy, on hover and on focus, and ask once before they
act. The engine has no rewind a session can call, so `POST /api/sessions/<key>/rewind` with `{ id }`, the message's
transcript record, goes through `server/utils/conversation/process/rewind.ts`: it stops the agent when it is online, copies the
transcript from the message's parent record onward to `~/.claude/sidecar/rewinds/<key>/<time>.jsonl`, cuts the file there,
appends the last title records again and wakes the agent if it was online, on the same key. The turns after the message
are gone from the agent and from the view, which reloads from zero on `conversation.rewound`. Files the agent changed stay
as they are, because the engine keeps no file checkpoint for a message Sidecar sent. Only a background session outside
worktree isolation can be rewound, and the same check, `canRewind` on the session row, hides both buttons on any other. A conversation's first message has no record before it, so it gets neither button.
Edit rewinds and puts the message's words, pictures and picked elements in the prompt ahead of any draft. There is no undo
in the app, and the copied tail is what a rewind leaves behind.

`/invite @name` in a channel's composer or a workstream's message box makes an agent of another workstream a guest of
this channel, through `POST /api/tasks/<slug>/invite` with `{ key }`, and `/uninvite @name` takes it out through
`/uninvite`. Dragging a conversation onto a workstream moves it there, while an invite leaves it where it is.

A row under the prompt holds, at its left, where the agent works, the lines it changed that you have not kept, and its permission mode. The place is
the branch, or the worktree when it works in one, read from git for the folder its session runs in, or from its last edit when that landed in a worktree, and
a press opens Git. The lines open the files inside the prompt, each with Undo and Keep as you point at it, Undo all, Keep all and Review, which opens
them beside the chat one at a time, with ‹ and › between files, Undo file and Keep file, ⌘↵ for the second, and the same pair on every change. While the agent works the list
says which file it is on, and Keep and Undo wait. How they work is in [the mod](the-mod.md).

At its right stand the model and the effort the conversation runs on, then a ring of the share of the window
used. The row stands at one height under every prompt, so the prompt stays where it is from screen to screen. The model opens the picker, with the
current models, the older ones and the effort levels. The ring says its percent on hover, and within a tenth of where the conversation compacts, or of a
full window, the words stand beside it. Pressing it opens the context panel inside the prompt, which pushes the chat up. The panel gives the percent, the tokens
of the window, a bar and a row per part: system prompt, tool definitions, rules, skills, MCP tools, subagent definitions, the summary the last
compaction left and the conversation since. Two ticks on the bar mark the soft line, where it compacts once a turn ends, and the line, where it compacts even in the middle of one. Pointing at a row lights its part of the bar, and View report opens each part Claude Code itemizes into what it is made of, heaviest
first, with eight named and the rest counted. `hooks/context.ts` sorts Claude Code's categories into those parts, and one it does not know counts as system prompt.
Compact opens a field for what the summary should keep and runs `/compact` with those words. It is off while Claude works. The mod posts `$.session.usage()` to `POST /api/sessions/:key/usage` at `session.start`
and on each `session.measure`, the server keeps the last reading per conversation in
`~/.claude/sidecar/usage/<key>.json` and announces a change as `usage.changed`, and a window no response has measured
yet takes its figure from the breakdown's own estimate. The engine measures nothing again after a compaction until the
next response, so the mod's `session.compact` hook posts the size one ended at as it finishes, which the compaction counts
for the messages it kept alone, so the tools, memory files and
system prompt are added back. The hook also posts the size the meter read when it started and the one it read when it
ended, which the server keeps with the reading, 50 at most, and the Compacted note reads those. Every share is against
the model's window, as the status line reads it, though the breakdown counts the smaller compaction window. The
breakdown is asked when
the panel opens, through `GET /api/sessions/:key/usage?breakdown=1`, which has the mod post it on a
`{"do":"breakdown"}` control, which carries the size the last compaction cut the conversation down to. Only a conversation that has posted usage is asked, since a mod older than 0.59.0 would
read the control as a message to Claude, so a conversation started before it shows no meter until it restarts.

A command typed in your terminal is written twice, as the raw input and as the harness's receipt, and draws as one
line. What it printed is read line by line: a hook's completion line, such as `PostCompact [<script>] completed
successfully: {}`, draws as a small `Hook(PostCompact)` note without the script, and `Compacted (ctrl+o to see full
summary)` is left out because the Compacted note stands for it. The note sits between two hairlines and reads the
context before and after, `Compacted · 124k → 32k · 10:52`, as the meter measured them, so the two agree. A
compaction the mod did not record, from a conversation whose mod is older than 0.60.1, reads the transcript's
`compact_boundary` row instead, which the transcript writes just ahead of the summary's and which counts the messages
the compaction kept alone, so its second figure is lower than the meter's. Click that note and the chat reads the summary from
its transcript row, as markdown, through `GET /api/sessions/:key/summary?row=<uuid>`, with `row` the id of that row.

A message to a conversation the tree knows but no process runs wakes it first. `deliver` in
`server/utils/conversation/reach/inbox.ts` restarts a background job with `claude respawn <job>`, or resumes a key no job holds with
`claude --bg --resume <id>`, from its own folder and with every inherited `CLAUDE*` variable dropped, and waits up to 15
seconds for its inbox. A frame never reaches Claude raw, because a message that beats the mod's hooks reaches Claude as
another session's, so every delivery, a second post during a wake included, waits until the mod has reported since its
process started. After 60 seconds with no report it answers `mod-not-ready`, which a post reports as a miss, and nothing is
sent. A report under the key the process started on counts after a move, and the mod sends its first report again every 15
seconds while the server is down. It never uses `--resume` on a job's own conversation while the job's folder is there,
because that starts a new conversation under a new key. `claude respawn` restarts a job in the folder it last ran in and
refuses one that is gone, so that job resumes in the repo a removed worktree was cut from, or else where its seat opens, and the new
key claude prints is recorded as a move, so its seat, its channels and an `@` follow it. The woken session keeps its key, its title and its role, since Claude Code restores the
saved name, agent, model and effort, and messages sent while it wakes share one resume. A job wakes whatever its session
holds, so an agent cleared and left offline overnight comes back on its key when an `@` reaches it. Claude Code deletes a transcript `cleanupPeriodDays` after its last message, and `claude respawn` on a job without one runs the job's first prompt again, so an agent that answered before and has none left starts fresh instead (`server/utils/conversation/reach/fresh.ts`), in a new conversation that keeps its name, seat, channels and memory. Only a key no job holds,
whose transcript has no turn in it, is never woken, and neither is a key its job moved away from, which would fork. The chat says Waking in place of the refusal, the notes'
button reads Waking…, and a conversation that was never on disk, has no job and no turn, or does not come up in time still
answers `no-live-session`, or `no-claude-code` where the Mac has no Claude Code left to wake it. A workstream's message box, an escalation's answer and a handoff wake the
same way, while Stop and the command list never start a process. `relay <key> "<text>"` in Notes wakes a known key
through the same function and prints `woke  <key>` before `delivered`.

## The terminal dock

Each project has its own terminals and runs. The strip along the window's bottom edge holds Terminal and Run, whatever screen
is in front, and each opens a panel over the strip with its own tabs on top. A press on the one that is open hides the panel, and
⌥F12 does it for Terminal. The panel belongs to the project in front, so it stays under the board, a ticket and a channel as well,
and moving to another project shows that project's tabs while the ones you left keep running. Run carries a green dot while one of
your runs is on, and a red one while a failed run is among its tabs.

Terminal holds your shells and the conversations you attached. A shell is your login shell in the project's folder. The first
opens with the panel, and the plus after the tabs, or ⌘T while the panel is open, opens another. It has your shell's name at
its prompt, zsh, then zsh 2 and so on, and the name of what runs in it while something does, with its number where two run the same.
Run holds the project's runs, described under Run configurations, and an agent's own commands once you open them. With nothing run yet it
lists what the project can run, and later the plus does.

Every tab has the same width on a ground of its own, and they narrow together as the row fills. The button at the panel's right end hides
it and stops nothing. Tabs that don't fit wait behind a count at the end of the row, "4 more", which lists them and carries a red dot while a failed run
is among them, and the tab you open scrolls into view. A tab shows what ends it while you hover it and while it is selected: ×
closes a shell, a run that ended or a conversation's tab, which detaches like Ctrl+Z and leaves the agent running, and Stop ends
what still runs. Once the last tab goes the panel hides. Drag a tab to reorder the row, which the browser keeps per project as
`sc:dock-order`.

A command that only works in a terminal attaches its conversation in a tab of its own, with the agent's face and name.
Attach, on the workstream's rail, on a question and beside a mode only a terminal can set, does the same while the panel is open, and with the panel hidden it copies `claude attach <key>`, for a terminal of your own. Open in Terminal, in the conversation's menu, always opens the panel. The server refuses to
attach a conversation that runs in your own terminal, because it has no background job. One in another project takes Sidecar
there, the way any pick does.

The server holds the shells, so a reload or a second window finds them with their last screens, and they end when you `exit` or
close them or the server stops. When the server stops, the page says Starting Sidecar again over the conversation while the app
starts it, offers Start it again where that failed, and comes back on it, with your draft and the keyboard where they were. A
conversation that stopped or was removed sends the page to the Project Lead's chat. The terminal follows the app's theme, and its
sixteen colours are Ink's tokens.

An agent's background shell has a tab once you open it, from In the background in its chat's menu or from `/tasks`. The tab
carries the agent's face, a violet breathing dot while the shell runs, because it runs on its own and your own run keeps its
green, and the command as its title with a leading `cd … &&` dropped, with the whole command in its tooltip. It tails the
shell's output file read only, pinned to the bottom unless you scrolled up, and a shell that ended or was stopped closes with
`Process finished with exit code N` or `Process stopped by you`, or by the agent's name when you did not stop it. The tab stays
until you close it, even after Claude Code drops the shell from the job, and goes with a conversation that is removed.
`dock.openAgentShell(key, id)` shows the run it was asked for until a newer run of that command starts, and says so when that
run's output is gone. While the shell runs the tab offers Stop and no ×, since a close that killed an agent's build would be too
easy. A failed shell gets no red and no failure strip, because it waits on the agent, and its exit code is in the closing line.

```
GET  /api/dock                                                               ->  DockTab[]
POST /api/dock/shell    {"project":"<key>","folder"?:"<absolute>","cols":<n>,"rows":<n>}  ->  DockTab
POST /api/dock/session  {"project":"<key>","key":"<8-hex>","cols":<n>,"rows":<n>,"typed"?:"<command>"}  ->  DockTab
POST /api/dock/<id>/close                                                    ->  {"closed":true}
GET  /api/background/shells?keys=<8-hex>,<8-hex>                              ->  {<key>: TaskRow[]}, the shells of each conversation that started one
GET  /api/sessions/<key>/background/<id>/output?from=<bytes>                 ->  {"text":"…","size":<bytes>,"ending"?:{"kind":"exited","code":<n>} | {"kind":"killed","isStopped":<bool>}}
WS   /api/dock/<id>     up: {"kind":"input","data":"…"} | {"kind":"resize","cols":<n>,"rows":<n>}, down: the pty's output
```

A browser lets any site post JSON or open a websocket to `localhost`, and these type into live shells, so every
one of them refuses an origin that is not Sidecar's own. The websocket replays the tab's last 256 KB first,
and closing it leaves the shell running.

## Putting an agent to sleep

An Individual Contributor that is done reports it with its `post` tool and `finished`,
which marks that post as its report, and waits. Its Accountable Lead, its Domain Lead, a Project Lead or you read it and confirm with
`sidecar task <slug> confirm <@name|key>`, or you with `POST /api/tasks/:slug/offline` from the page. The server reads who asks
from the caller's session, so an agent can't confirm itself or a peer, and a Domain Lead only confirms agents of its own project.
It refuses, and stops nothing, unless the agent's last post in the channel is a finished report and nothing is open on it: a turn
running, a command row running or landing, a background task, a workflow, a question or permission card, a raise still waiting
for you, or an escalation. A finished report's own raise does not count. Past that the agent gets one last turn, which says the
confirmation and asks it to keep what lasts with `sidecar remember` first, then for one line and nothing new, and when that turn ends the server stops it, writes an offline line marked
confirmed in the channel and `Put Pip to sleep` in the workstream's history. The turn is read off the rows the mod tells, because a quick
answer ends faster than the busy bus can be polled. A last turn past 2 minutes, or one that opens something, keeps the agent
online and `GET /api/tasks/:slug/offline` says why. A conversation with a terminal attached, a dock session tab or a
`claude attach` process is held, and goes offline when the terminal lets go. Offline is not finished: the transcript, the title
and the place in the channel stay, the workstream's state does not move and an @ wakes the agent.

In the channel a finished report carries a Finished line under its text. On the agent's last post, while it is online, you get
Put to sleep there, and a later post of the agent takes the press away and leaves the mark. Pressed, the line reads Going to sleep
and who is reading the confirmation, then Finished and asleep once the stop lands. A refusal says the agent stays awake and
nothing was stopped, with a row for each open thing and an Open that goes to its chat or its post, a terminal hold reads Goes
to sleep when its terminal closes with Keep awake beside it, and a stop that did not happen says why.

Only ✅ confirms, and 👍 stays a plain yes. A finished report that is also raised to you is a card tagged Finished with
Put to sleep beside Open and Reply, which says Going to sleep while the agent reads its confirmation and goes once it is stopped,
because the stop marks that raise read.

## Stopped on a connection error

A turn that ends on `API Error: Can't reach the API server`, a sleeping computer, a dropped response, a 5xx or a 529 leaves the
conversation stopped, and Claude Code sends nothing on its own after that. The parser now keeps the error row as a `fault` turn
with Claude Code's own words and a cause read off the row's `error` and `apiError` fields, so the chat shows it on a warning tint
with a cloud-off icon, and **Continue** on the last row only, which sends the word `continue` as if you typed it. A later row takes
the button away and the old one goes gray. The press goes through Sidecar's own page only. While Claude Code is still retrying,
about 3 minutes by default, the conversation reads as working and nothing shows.

Only `apiError: connection_failed` or `error: server_error` get Continue. A rate limit, a login failure, no credit, a refused
ask, a prompt that is too long or a missing model read gray with one line on what helps, because Continue would fail the same way.
`error: unknown` stays out with no matching on its text, which means the rare connection error written that way gets no press.

`GET /api/stopped` lists every online conversation whose job is blocked, that is not working, with a connection error as the last
row and nothing queued behind it, across every project. One card, counted once by the Project Lead, says how many stopped, name
each conversation and carry **Continue all N**, which answers each one's ask through `POST /api/asks/:id/answer` with
`{ pick: "Continue" }`, checks it again, and sends only to the ones that still qualify, answering a row per conversation:
sent, or `working`, `offline`, `moved` or `failed`. The card then
reads `Sent continue to 2 of 4`, goes after 3 seconds, and when one didn't arrive it stays with only that one and `Continue 1`.

An agent goes on by itself only where you want that, with **Resume agents by themselves** in Settings, which is off at first. Then
whoever a lost connection or the plan's limit stopped halfway is told to go on once Anthropic answers again or the limit has started
again, at most once every 10 minutes each, and the row in its chat says so.

Chief of Staff texts you once about whoever a lost connection stopped, in Sidecar's words since it can't think without one
(`server/utils/wrap/lost.ts`). It waits 15 seconds after the first, because each agent gives up at its own moment, and then says
who stopped halfway. **Resume when it's back** has them go on this one time, with a second message once they work again, and
**Leave them** leaves each to its own Continue. Where Anthropic answers, only the connection dropped, so the answer is **Resume now**.
With the switch on it asks nothing: it says that they go on by themselves, and says nothing at all of a short drop. Someone who
stops later joins an open question or an answer to resume, and after Leave them is told anew.

## Wrapping up before a limit

From 90% of the 5 hours or the week, while someone is working, Chief of Staff says so and offers three answers: **Wrap up, then resume
at 20:16**, which is when the limit starts again, **Only wrap up**, or **No, let them work**. They offer it once for each time a limit
gets there. Whoever wraps up finishes the step they are on, saves their work and ends their turn with a line on where they stopped, and
Sidecar puts them to sleep once that turn is over.

The menu of the plan's limits has the same thing as one line, **Wrap up all 7** with their names, which opens Chief of Staff's chat
where the offer waits. The line then says how far they are: how many are wrapping up, and how many are asleep and when they resume.

You can also ask Chief of Staff at any time, however much is left, for everyone, a project or the ones you name, and a Project Lead for
its own project. They run `sidecar agent wrap`, with `--resume` where you want the agents back once the limit starts again.

Once everyone was asked, tickets in todo wait, so that no team starts on one while the others go to sleep. They start again when someone
is woken, by you or by Sidecar, or when a ticket is moved to todo after everyone fell asleep.

## Recently blocked

The first tab of the rules panel, and a row above Rules in the Mode pick, lists what auto mode refused in every session, newest
first. The `PermissionDenied` hook reports each block and the server keeps the list in the database, so it
outlasts a resume and a restart, which the terminal's own list does not. A row is the model's description, the whole command, the
reason as the terminal writes it, the conversation and the time. Approve writes the terminal's words into that conversation and
starts the turn that retries the command. When the conversation is working the mod holds the retry until that turn ends, and the
row reads `Approved` meanwhile, then `Retrying` once the turn starts. An offline conversation resumes first. Approve adds no rule,
and auto mode checks again, so a row leaves only when the command runs, on its X, or after 30 days. A retry auto mode refuses again
keeps the row and says so, and one the model ended without retrying puts the row back with Approve and a line saying the model
didn't retry it. A removed conversation's row keeps only its X, and Approve takes only Sidecar's own page. The mod retries only
a command whose refusal by auto mode its own conversation holds, so a retry with any other words does nothing. A conversation on an
older mod keeps the old retry, which starts a turn at once and never reads `Approved`, until it restarts.

Chief of Staff texts you each block as it happens (`server/utils/permission/ask.ts`): who was stopped, at what, the whole
command, and two answers, "Let it run" and "No". Sidecar writes that message itself, so nobody is woken for it and it costs
nothing of the plan. "Let it run" does what Approve does, and "No" takes the row out of the list and tells the agent to go on without it.
A retry that auto mode refuses again is asked once more, and says so. A second agent stopped at the same PR brings no second message: one
answer settles both, and the second one hears it. While a message waits, a post or a card that asks you about that PR is refused with who already asked.

The stopped agent is told that you review the call soon, so it asks nobody. It goes on with what does not need the call or waits, and
`sidecar blocked drop` takes back a call it no longer needs: the message then says so, and its dot and its Mac notification go
if you had not read it. `sidecar blocked` lists its calls that wait.

At the third block in a row, or the 20th in all, Claude Code stops blocking and opens its permission prompt. Chief of Staff
texts you that call too, and the answer goes to the prompt. The server counts the blocks because the prompt carries no
count, so the card in the agent's own chat says it and that Allow once runs with no classifier, and no button leads.

## The command sheets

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

Those transcripts are read in the background, 256 KiB at a time, one read in flight per file. `/api/background/shells`
answers with what is scanned so far, so it is fast after a restart, and `background.changed` tells the page to read again once
the ended rows are in, while a conversation's own `/tasks` waits for that conversation's catch-up before it answers.
A running row needs the transcript to know its id as a background shell, because Claude Code lists a foreground call over about 2
seconds in the `fan` too, and it shows the transcript's whole command where the `fan` cuts its label.

Every row of `/tasks`, running or ended, is one press target, by click, Enter or Space, that runs `dock.openAgentShell(key, id)` and
closes the list and opens that shell's tab, while its Stop is its own button and opens nothing.

`/feedback` starts a headless `claude --safe-mode` on the server and sends it `submit_feedback`, so Claude Code's own credentials
carry it and the report holds your words and no transcript.

`/resume` and `/continue` open a sheet of your agents' conversations, newest first, on this project or all of them, 50 at a time. A title is
the name from `/rename` or `--name`, then the model's title, then the last prompt, and the server reads it from each transcript's
first 8 KB and last 64 KB, reading further back when a row holding a whole request leaves no turn in them, cached by size and time.
Prompts are what you typed at the terminal or in the page, never an agent's note. `-p` and SDK conversations,
and those that only ran a command, stay out, and so does one a `/clear` or `/branch` moved on from, because its key now leads to where
it went. Typing searches titles, branches, folders and those prompts, and Search every word runs `grep` over the transcripts in scope.
A press resumes a conversation and leaves yours running, Space reads it asleep, and one already online opens with no second process.
`/resume <exact title or full id>` goes straight to it, and a part of a title opens the sheet searched.

Every write takes only Sidecar's own page, and no sheet needs a restart.

## What a conversation is doing

The working line says what Claude is on, with its time and tokens. Your message says when you sent it, and a quiet line under a reply says what the turn took,
`Worked 7 min 14 s · ↓ 67k with 3 agents · 01:07`, ending on the time the answer landed, with its date when that was another day, and whose tooltip splits the agents and gives new input, cache reads and cost. A turn you
stopped reads `Stopped after 1 min 12 s · about ↓ 3k · 01:07`. The right of the faces row holds the folder, the branch and any merge request this
conversation opened, then its cost, and what runs in the background with its time, its tokens and Stop. A workflow's agents
are listed there and stop from `/workflows`, because they have no id `TaskStop` takes.

What a turn took comes from the transcript and its agents' files, so it reads
the same after a reload and past turns have it too, and an agent's tokens belong to the turn that started it even when it ends
later. A stopped message wrote only the figure its stream opened with, so what it had said by then, at about 4 characters a
token, stands in for it. The cost is the one figure the transcript does not hold: the mod takes it at each turn's end and it is
kept in `~/.claude/sidecar/worked/<key>.json`, so a turn from before this has none. While a turn runs the mod counts its steps
and tells `POST /api/sessions/<key>/turn` at most once a second, the exact sum of the finished steps plus the running step's
characters, so the figure is rounded and can jump a little when a step ends. Each one reaches the open chat over the chat's
own stream. A conversation on an older mod shows the time alone until it restarts.

The faces row also shows what the conversation has cost so far. Every turn's cost comes from its transcript, each message's
usage at the list price of its model with its sub agents, so an old turn, an offline conversation and a turn still running all
have one. It matched Claude Code's own ledger to the cent on real turns. A model in no family of the list in
`server/utils/usage/price.ts` costs nothing, and a newer model of a known family costs what that family's newest does until
the list learns it, so a new model means one line there. The Worked line's tip says so with `priced as Fable 5.2` for such a turn.

## Running a command from the chat

An agent attaches a command to its message, `{ "kind": "command", "command": "gcloud auth login" }` in its `message` tool,
for you to run. It draws as a bubble with the whole command, the folder it runs in and Run. A `!` at the start of the prompt
runs a command the same way, and its bubble stands on your side of the chat at the point where it started.

It runs in the chat. The end of what it prints shows in the bubble as it comes, and the bubble says how it goes, `Running for 4 s`,
`Done in 12 s, and Theo has the output` or `Failed after 3 s, and Theo has the output`, with Stop while it runs. Sidecar keeps
that for a command attached to a message, so its bubble says it after a reload too.

The moment it ends, what it printed and its exit code go to the agent the way your messages do, through `UserWords.printed`:
a running turn reads them at its next step, an idle agent starts one, and a sleeping one wakes up. The agent reads the tags
Claude Code's own `!` writes, with a `<sidecar-run>` behind them that says which run it was, how long it took and when it
started, and the chat draws the bubble from that row. Past 30,000 characters the agent gets the last 2000 and a path in the
conversation's `tool-results` folder.

It runs in your login shell, in the conversation's current folder, with no terminal and nothing on its standard input. So a
command that asks for a password or an answer fails at once, and its agent reads why. Stop sends ctrl-c's signal to
everything it started, then ends what is left after three seconds, and the agent reads that it was interrupted with exit code
130. A command that still runs when Sidecar's server goes ends with it, and its bubble says so.

The whole command is always in front of you. A bubble wraps it instead of cutting it, a command holding a character you can't
see is refused before it reaches the chat, and one your Deny holds says so and reads Run anyway, from `$.tool.check`, which
runs nothing.

## Context by seat

Where a conversation opens follows its seat (`ProjectHome` in `server/utils/project/home.ts`). A Project Lead, a Domain Lead and an Accountable Lead open in Sidecar's own folder for the project, `~/.claude/sidecar/projects/<key>`, which holds its rules. An Individual Contributor opens in the folder its job changes, named with `relay --new --cwd <folder>`, because a repo's hooks, permission rules and MCP servers load only where a conversation starts, so a project with more than one folder refuses a start that names none. A QA agent opens in the folder its ticket was built in, and a little one in the project's first. Chief of Staff and its little ones open in `~/.claude/sidecar/projects` itself, the folder over them all, because Claude Code starts no background conversation in your home folder. Each one also gets every other folder of the project as `--add-dir`, with its `CLAUDE.md`, so a project's folders can be anywhere on the Mac and shared by all its domains and teams.

Claude Code starts nobody in a folder that was never accepted in its trust prompt. Sidecar accepts its own `projects` folder, in Claude Code's `.claude.json` under the lock Claude Code itself takes, and never a folder of the user's: an added folder nobody accepted is left out of the start, and the Project Lead's project card names it with what to run. Where `~/.claude` is kept in git, Claude Code asks for that whole repo, so everyone opens in the project's first folder instead.

Every conversation Sidecar starts gets a seat in the database: the role it holds and the agent it runs, its project, and its domain for a Domain Lead or its team for anyone else, plus the ticket it was started for. A team seat keeps no domain, since the team names its own. `/spawn`, `relay --new`, a Project Lead, a domain's or a team's lead and a QA agent each write one, under the key `claude --bg` prints, since it picks its own key whatever `--session-id` says. A respawn writes none, because the seat follows a conversation through clears, rewinds and respawns along its moves, and a seat written again replaces the one its earlier keys held. A seat is what makes a conversation one of Sidecar's agents: the sessions list holds the conversations with one, each with its `seat`, and a Claude Code session you start yourself is yours alone, as [The mod](the-mod.md#the-sessions-it-works-in) tells. `sidecar seat` with no place reads an agent's seat, while a move with a place lands only from a call with no session, which is you, from a Domain Lead when both the seat and the place sit in its own domain, or from a Project Lead when both sit in its own project. No agent moves itself into another role, and a refusal names who may.

A launch takes its model and effort from its seat's role and team, and a running conversation's line, a raise and an allocation read the same seat:

| Seat                             | Soft line | Line | Spawn        |
| -------------------------------- | --------- | ---- | ------------ |
| Individual Contributor           | 300k      | 400k | Opus medium  |
| Individual Contributor, raised   | 450k      | 600k | Opus high    |
| QA agent                         | 375k      | 500k | Sonnet xhigh |
| Accountable Lead                 | 300k      | 400k | Opus medium  |
| Domain Lead                      | 563k      | 750k | Opus high    |
| Project Lead                     | 300k      | 400k | Opus medium  |
| Sprout, a little one             | 300k      | 400k | Opus high    |

The line is a hard cap, held even in the middle of a turn. The soft line is always three quarters of it (`Seats.softLineOf`) and counts only once a turn has ended, so an agent past it finishes what it is on first.

`seats` in `~/.claude/sidecar/config.json` overrides any of it per seat, as `{ "IC": { "line": 300000 } }`, and `allocationCeiling` moves the 600k cap. `sidecar team seats` overrides it for one team, and only that moves a QA agent, through the QA team's Individual Contributor seat. An explicit `--model` or `--effort` on `relay --new` still wins, and a Sidecar job runs on Haiku medium. The prompt row reads the tokens against the soft line.

An Individual Contributor whose task is research or an investigation runs on the raised seat, Opus high with a line at the allocation ceiling, and never lower than its team already starts on. `sidecar relay --new "<handover>" --team <team-slug> --raised` starts one there, sets its allocation to the ceiling, adds a line to the handover saying its seat is raised and writes a raise in the team's history. It takes the callers `allocate` takes, refuses another `--agent`, `--model` or `--effort`, and prints the raised terms after the key. `sidecar task <team-slug> raise <@name|key>` moves a running one there: the server sends it the model switch the page's picker sends and the effort, through the lane's caller check rather than the page's model route, sets its allocation to the ceiling, tells it in one line and writes the raise in the team's history. It refuses a seat that is no Individual Contributor, and a second raise changes nothing and says so. `seats.raised` overrides the model and effort, and `allocationCeiling` the line.

Effort follows the work within a seat. `sidecar agent tier <@name|key> --effort low|medium|high` lets an Accountable Lead turn its own team's Individual Contributor up or down, and a Domain Lead one of its domain, with no Touch ID (`server/utils/team/efforts.ts`). It holds from the next turn, since Claude Code keeps one effort through the steps of a turn, and once its report is confirmed the agent is back on what the seat runs on when it is next awake. The mod keeps it beside the level you pick, which wins, and Extra high and Max stay yours.

A conversation compacts in three ways, each with the seat's own words on what the summary keeps (`CompactionRules` in `server/utils/team/compaction-rule.ts`):

- **In the middle of a turn, at the line.** The server answers the mod's `POST /api/sessions/:key/usage` with `line`, and the `PreCompact` hook with the words on what to keep. `hooks/compaction-rule.ts` sets `CLAUDE_CODE_AUTO_COMPACT_WINDOW` in that process to 33k above the line, which is where Claude Code compacts under its window, and a smaller window of your own wins. An allocation or a raise asks the conversation for its figures at once, so the new line holds from its next step.
- **When a turn ends past the soft line.** The server sends `/compact` through the mod, so the next prompt starts on the small context.
- **Before the cache goes cold.** A seated conversation past 200k that sits idle for 50 minutes is compacted while its prompt cache, which lasts an hour, still holds it. The end of a turn sets an alarm (`Alarms` in `server/utils/event/alarm.ts`), a new turn clears it, and once it is due it publishes `conversation.quiet`, which `Compaction` follows. A server that just started sets each one again from when the conversation last wrote. Past 58 minutes it is left as it is, since the whole conversation would be read at full price.

The server never sends one while a turn runs, while a question or a permission waits, or during a clear, and the test is the one the Claude Code restart uses. It looks when a turn, a command in the background or a restart moves on, and once a minute. `SIDECAR_CONTEXT_SETTLE_MS`, `SIDECAR_CONTEXT_COLD_MS` and `SIDECAR_CONTEXT_COMPACT_MS` tune it.

On a team, a `confirm` of an Individual Contributor's report compacts it and takes it offline, so a ticket QA sends back is fixed by an agent that remembers building it. One under 100k keeps every word instead. Its allocation holds across its tasks until `allocate` or a raise changes it.

Every send wakes a sleeping conversation before delivering: a relay to a key, an @, a reply, a decision on its escalation. `claude respawn` measured keeping the agent file it started with, so as each prompt enters the mod posts `POST /api/sessions/:key/seat-file`, and when the role file's hash differs from the last one this key got, the new text goes in ahead of it, in the first request of its turn. Claude Code also keeps what a tool says of itself, over a reload of the mod and a restart, until the conversation is compacted or cleared, so `ToolRules` in `server/utils/rule/tools.ts` sends the new words of `message`, `post` and `channel` the same way. A compaction goes back to the role file the process started with, and the next prompt brings the newer one again. A subagent in a seated conversation runs on `model: "haiku"`, `effort: "medium"` or the mod refuses it and says why. A conversation with no seat is left alone, and so is everything when the server does not answer. An approved `hire` lands in the history of the team's domain.

QA's verdict also stops the scripts the agent left running, such as a dev server, since `claude stop` keeps them on purpose. A restart keeps them too. Claude Code calls an agent busy while such a script runs, so `isResting` in `server/utils/conversation/turn/idle.ts` counts one with nothing else running as idle, or a server left up would keep it from ever compacting or going offline.

## Run configurations

Run, on the window's bottom edge, runs the project's commands without leaving the workspace. Its list
lists the `package.json` scripts and `Makefile` targets of every repo one level under the project's folder,
grouped by repo and then by file, followed by the ones written for the project, with a filter at the top once there are more
than nine, whose Enter runs the first match. It belongs to the project in front, so the conversation in front never
reorders it: the first `dev`, else the first entry, is the pick until you choose another. A script runs through the runner its
lockfile names, pnpm, bun or yarn, else npm, and a target through `make`. The pick is remembered per project as `sc:run-picked`,
and ⌃R starts it. Its tab has a breathing green dot while it runs and a red mark when it failed, and Stop (⌘F2) or, once it
ended, Run again. ⌘⇧R restarts it. The command shows in the list, which marks the pick. ⌃R steps aside while an artifact is in front, and stays the shell's
history search inside the terminal.

Each run is a tab, one per configuration, running `$SHELL -l -c "<command>"` in the repo's
folder. Restart waits for the old run to end, so a dev server's port is free again, and keeps the tab, which starts
clean. Stop sends Ctrl+C to the run's process group, and after three seconds kills everything still on its terminal. A run that ends keeps its tab
and its screen, marked passed, stopped or failed. No prompt comes back and keys go nowhere, so its last line says
`Process finished with exit code 0`, or the signal that killed it, which counts as failed, and the cursor goes away. A failed one's lines stay out of the event log, because a prompt can echo a pasted secret. It shows the lines that name the failure under its
screen, or its last 15 lines when none does, and Send to Claude adds them to the prompt of the conversation in
front as a block labelled with the run.

Ask the Project Lead for something to run turns the prompt to it with a draft for the project, and the Project Lead writes the
configuration with the CLI, which keeps it in `~/.claude/sidecar/runs.json` by project and tells every open
Sidecar through `runs.changed`:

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

Both POSTs refuse an origin that is not Sidecar's own. A configuration's command comes from what the server
reads, and only the `command` shape carries its own, the way the websocket types into a shell.

## The workstream lane

A workstream is one of two kinds. A permanent one, `kind: permanent` in its stamp, abstracts a part of the project and
never closes, so `done` and any other move to finished or archived refuse on it and says why, and neither the task menu nor
the status strip offers Archive. A temporary one, which is what no such line means, is a spinoff that closes when it ships.

A workstream's life goes through `sidecar task`, which keeps its noun on the command line and which the Individual
Contributors and the Domain Lead call so the logic that comments the board and notifies you lives in one place:

```sh
sidecar task new "Hook that blocks committing settings.local.json"  # an unassigned task with the four parts; prints its slug; --permanent opens one that never closes
sidecar task <slug>                                   # its state, what waits on a decision, your decisions, the history
sidecar task <slug> state waiting --on "the accountant" --reason "they confirm they have the invoice"
sidecar task <slug> assign cela-product              # on Cela, in Product; a project alone takes your domain or its only one
sidecar task <slug> rename "Right-click menu on the Tasks tree"  # a new title, the same slug for a ticket; a team or a domain takes the slug of its new name
sidecar task <slug> describe "The org tree: who shows where and in what order"  # its one line; --clear takes it away
sidecar task <slug> escalate "Which model runs an Individual Contributor?" --options "Sonnet xhigh" --options "Opus" --quote "the text it is about"  # --options a,b splits one-word options only
sidecar task <slug> hire "a tester, to drive the CLI, Sonnet xhigh"
sidecar task <slug> allocate <key> 400k  # an Individual Contributor's line until it is changed, up to 600k
sidecar task <team-slug> raise <@name|key>  # a running Individual Contributor moves to the raised seat
sidecar task <slug> judge "Yours, it sets the budget of every task" --pick 1
sidecar task <slug> judge "The transcripts settle it" --pick 1 --settle  # within a lead's reach
sidecar task <slug> decide 1                          # or decide "your own words"; --thread <n> names one
sidecar task <slug> decide --told "his own words"     # an agent files what you told it, on your word
sidecar task <slug> done                              # a lead's: a ticket to review at its first tester, else finished; at your own terminal: archived
```

## The ticket board

The tree shows one project at a time, the one whose name heads the sidebar. Opening a conversation, a channel, a board or a ticket
picks its project, and the name's menu picks another. The pick
is remembered as `sc:project`. A domain row holds its emoji, and its Domain
Lead's face only while folded since the rows below show it when open, a team row a hash and its name, and a person's row the face, the name, the role and
what the person works on. A team never folds, so its Accountable Lead and its
Individual Contributors are always rows under it, the ones asleep with their eyes closed. A team row marks what is the channel's own and
no row below shows, a raise in it that waits on you and posts you have not read, from the `latest` and `raiser` that `/api/channels` and
`channel.changed` carry beside `raised`, read against `sc:channel-seen`, and under its name it says who wrote last and what. The mark sits at the right end of a row, and a chevron takes its place
while the pointer is on a row that folds.

A temporary workstream on a project is a ticket, and Board, under the Project Lead in the sidebar, shows the tickets of the
project in front in four columns. Next holds the backlog and todo, the most urgent first, Doing what is being built or
tested, Needs you what is blocked, waits on you, is at your step of its review or is finished and waits for your sign-off, and Done what you
signed off. A card holds the face of who has it, its title, its team and where it stands. The + of Next files a ticket
from one line, whose lead writes it up right away. Tickets, in a channel's More menu, opens the board on that team or
domain alone, and a press on its name beside Board shows every ticket again. You drag a card to Next, Doing or Done, and the
columns it can go to outline themselves while you carry it. In Doing the card starts, or says why it can't, and in Done it is
signed off.

A ticket opens as a chat that starts with its page. The head holds the face of who has it, its title and where it stands,
"Kai is done, your turn". The page is the first thing in the chat, a card with the words of its description, and a long
one, or one that draws something, shows its start and Read it all, which opens the whole page on the right. The card then
leaves the chat and the head names the agent, so nothing stands twice. Under the page goes what was said, in bubbles as in
any chat, with the day named where it changes, what moved the ticket in one quiet line, and the work going on at
the end, which opens to the ticket's subtasks. Whoever moves a ticket and says why has said it, so a reason is a bubble of
theirs. What you write reaches the lead of the ticket's team, else its domain's lead, or whoever you @, through
`POST /api/tasks/:slug/comments`, and wakes it.

The presses that move the ticket sit in the bubble they answer: Write it up, Pick a team or Start, Carry on, Sign it off
and Send it back, whose next words say what to change. Where nobody has just spoken, whoever has the ticket asks in one
line. The assistant that writes a page with you can give the answers to its own question, as `<answers>first | second</answers>`
at the end of what it says, and they show as buttons the same way. Its More menu sets the team, the priority, who tests it
and whether it is a bug, starts it, and deletes it with an Undo for 6 seconds. Esc goes back one step at a time.

A change to a ticket shows the moment you press: a dragged card sits in its new column, a field, a verdict and a new
card show at once, and the server's answer, which carries the ticket as the catalogue lists it, replaces what the
board guessed. A refusal puts the card back with its toast, and a catalogue read that began before the change, or
answers while the server still holds it, never moves the card back. A move is followed by the one read the sidebar
makes on `task.changed`.

A ticket in the backlog carries a label, draft, to refine or refined, and a bug needs no refinement. Setting to refine
starts the board assistant's first pass, reading the project's folders and the images pasted into that ticket, in
`~/.claude/sidecar/uploads/<slug>/`, and no other ticket's, with a chat kept with the ticket in the pane beside
it, resumed turn after turn and compacted at 128K. The assistant never writes a file itself. While the ticket is to
refine, every description it gives is written into the ticket by Sidecar, opening on a mermaid diagram of the
flow or the states the ticket changes above the template's four headings, with a line saying its canvas is owed when
it changes a screen or a user flow, and
so is one it gives in answer to your own message in any state, the label and the threads and escalations under the
description kept, and the history says the board assistant wrote it, unless the description changed while it was answering. While the
ticket has no team and is no bug, the assistant also places it, reading the project's domains and teams with each
one's Owns line: work of one team gets that team, and the domain follows it, work across teams gets the domain, and
when it cannot tell it asks you and places nothing. A team on the ticket, set by hand or by the assistant, stays on
every later pass, and the history says the board assistant placed it. When the
description changed while it was answering, the reply carries Use this description, which writes it as your edit. The assistant runs on your default model
and effort, and on Sonnet at medium when none is set.

A restart ends every pass in flight, and a pass the server's own stop cut short keeps no turn, so when the server
boots it starts again each one still owed: the question you asked last with no answer after it, and the first pass of
every backlog ticket to refine that has no assistant turn yet. A ticket whose first pass finished gets no second one.
A pass that fails says in the chat that the assistant stopped and why, and Run it again under it asks the same thing
again.

Start, over the prompt of a ticket that has a team, marks it refined and moves it to todo, and Tested by in its More menu
says who tests it, you until you add QA there, and the pull request's approval where the project's row in `config.json` has `"needsPr": true`. An agent's
move to todo, its Domain Lead's included and a bug's too, is refused with what is missing while the description holds
no visual: a mermaid, svg or html fence, an image, or a link to a page of the design, a `claude.ai` artifact or
design link. Your own move never is. A free
Accountable Lead takes the next todo ticket of its team, by priority and then by how long it waited, and the ticket
moves to In progress. A ticket that spans teams is split by its Domain Lead once you mark it refined, with `sidecar task new "<title>" --parent
<slug>`, one ticket per team with a `parent:` line, filed in the parent's domain backlog as a draft. The Domain Lead gives
each its team and writes its four parts from its slice of the parent, then marks it refined, since the parent's
refinement already shaped the work, or sends it to refine when the slice needs its own solution. Each one goes through
todo, review and QA on its own, and a lead plans it like any ticket. The line at the end of the parent's thread opens to them, each with its team, and the subtask's
More menu opens its parent. A subtask has no subtask of its own, so a piece that still spans teams is split from
the parent again.
The parent follows its subtasks. It moves from Backlog or Todo to In progress once any subtask runs, and to Done once
every subtask is finished or archived, with no review step of its own, because each subtask had one. A parent in Done
goes back to In progress when a subtask is sent back or a new one is added, and returns to Done once that one is
finished again, while an archived parent never moves, because Archived is your mark. Every move lands in its history as
Sidecar's and names the subtasks that made it. The dispatcher never hands a parent to a lead, even
one with a team.
A todo ticket whose team has no lead, online or offline, makes Sidecar start one, seated in the team and naming itself,
on the lead seat's model, effort and line, once per team, so no second ticket starts another.
The ticket's brief follows on the next sweep, which `task.changed` and `conversation.changed` start, and which runs once a minute without them. A start that fails leaves the ticket in Todo, logs `[dispatch] <team> got no
Accountable Lead: <reason>`, and tries again after 60 seconds.

A builder's `done` needs proof on the ticket that the work works, a comment with a picture, a recording or another file
attached, or with the log in a fenced block. With a tester it also needs the handoff, `<slug>-handoff.md` in the artifacts
folder or a `handoff` comment, and moves the ticket to Review at its first tester. `done` also checks every worktree the ticket was built in: those of the conversation that runs it and of
everyone on its team who was at work since the ticket moved to running, read from where their transcripts worked, so a lead in
its project folder still answers for its builders' worktrees. It refuses while one has uncommitted changes or commits
on no remote, naming the git command that clears it, and Sidecar removes each one once its conversation goes
offline, never forced, so only its branch stays. One that holds changes nobody committed stays, and once its ticket is
finished Sidecar has it asked about, as below. A ticket sent back carries the `git worktree add` that brings it back
in its lead's brief.

Every other worktree an agent works in ends with its job too. The first change a background agent makes in a worktree under a
repo's `.claude/worktrees/` puts it in Sidecar's book (`server/utils/worktree/book.ts`), with who works in it and for which ticket.
Once a minute Sidecar removes each one whose agents were all dismissed, or whose ticket is archived with its agents
offline, never forced. One with uncommitted changes stays, and is asked about too. The branch goes later: when it was made in that worktree, its ticket is archived and the main
branch, here or as last fetched from origin, holds its work, a squash merge included. A worktree or a branch no agent of
Sidecar's made is never touched, nor one a conversation in the user's terminal works in.

What Sidecar notices reaches the user as an agent writing first (`server/utils/issue/raise.ts`): the Project Lead where it is about a
project, and Chief of Staff where it is about Sidecar itself. `Issues.raise` hands that agent one note with the facts and the id its card takes, wakes it if it sleeps, and does not raise the same
thing again until `Issues.over` says that nothing is wrong any more, a restart included. A card still open then closes by itself
and says why, and a press on it goes to what raised it (`server/utils/issue/answer.ts`). The agent may not end its turn
without a message about it, and its chat does not draw the note, which the Verbose detail shows.

Where no agent can write, `Issues.raise` takes a `script`, the words and the answers as the user reads them, and Sidecar puts the
message in the chat in Chief of Staff's name (`server/utils/issue/script.ts`), with nobody woken for it. No transcript holds
such a message, so it is a document of kind `scripted` for its conversation, shaped as the row an agent's own message leaves
(`server/utils/conversation/row/scripted.ts`), and every page of the chat gets it between its turns. A press on its card goes to
what raised it and to no agent, and Chief of Staff hears with its next turn what was said in its name. Claude Code gone
from this Mac and a sign-out are told this way (`server/utils/issue/claude.ts`): the answers install it or open the sign-in, and
an install or a sign-in that did not go through is asked again with why. A lost connection is told so too.

What nobody committed is the user's to decide (`server/utils/worktree/ask.ts`). The project's lead gets one note,
with the files and an id, looks at the change, and asks the user once on a card with that id and two answers, "Keep it" and
"Throw it away". On "Keep it" the Project Lead commits the change, so the folder goes and the branch keeps the work. On "Throw
it away" Sidecar's server deletes the folder itself, on that press and on nothing else: an answer in words, a card without
the id or a press from outside the signed app deletes nothing, and neither does the press where a file changed after the
question, which is then asked again. The branch and its commits stay either way.

An agent that did nothing for two weeks is asleep, and what it holds is asked about once (`server/utils/sleeper/`). Sidecar
measures its scratch folder under `~/.claude/jobs` and its worktrees, and when they take over 1 GB, the Project Lead
asks the user whether they can go, with every such agent in one message and at most one message a week. The message
names each folder with work saved nowhere else, which is a git checkout with changed files or with commits on no remote.
After a yes, `sidecar agent clean <@name|key>...` asks for one Touch ID, deletes the rest and leaves those folders. The
agent, its conversation and its memory stay, and it wakes as before. A size reads "up to", because `du` counts a file that
macOS shares between two copies twice.

Claude Code deletes a conversation `cleanupPeriodDays` after its last message, 30 days unless the setting says otherwise.
The first time an agent is asleep under a setting of less than a year, Chief of Staff offers once to raise it to a year.

At the QA step Sidecar starts one QA agent for the ticket, seated in the QA team on that ticket,
on Sonnet at xhigh with a 500k line unless its team's seats say otherwise, in the QA team of the ticket's domain. A domain with no QA team gets one the first
time, made by a headless run that reads the project and writes the team's rule with its gates, how to start the app and
the Definition of done. The agent tests the ticket against its description and handoff, then runs `sidecar task <slug>
pass` or `back`, and goes offline after its verdict, with every script it left running stopped. It wakes when the ticket comes back to QA, hears your own verdict
on its step if it is still testing, and is removed with its line when you sign the ticket off or delete it. At your step
their last words hold Sign it off and Send it back, where Send it back takes your next words as the note and returns the ticket to Todo
with its testers. Sidecar hands it to its
team's lead again, keeping its place by priority and by when it first reached Todo, and the brief carries the step
that sent it back and the note, so no send-back waits on anyone remembering it. Your accept or merge archives the
ticket, a review that ends on QA leaves it in Done for you to sign off, and with no tester, which is how most tickets go out, `done` lands in Done. The ticket's Domain Lead sends one that is built to a tester after all with `state review --testing qa`, and so do you. Until you
sign it off, the ticket stands in Needs you with the same two, and Send it back
there, or `sidecar task <slug> back "<note>"` from you, returns it to Todo with its testers and the note, as from any
step. An agent's `back` on it is refused, and a signed-off ticket is closed, so a change to it is a new ticket.

A ticket's description opens on the right of its thread, and Edit there opens blocks: typed Markdown shortcuts, pasted or
dropped images, two columns, coloured text, and a mermaid or svg fence drawn under its source. The file stays Markdown, with columns as `::columns`
and a colour as `[text]{.tone-error}`. Blocks open only on a description they write back unchanged, so one with a
table or raw HTML opens in the Markdown source, where ⌘⇧K tunes a paragraph.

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

Each verb rewrites the stamp, appends to the workstream's history and publishes on the
event bus, so an open workstream updates as it happens. An escalation is a thread on the document with an `ask`
holding its options, the Domain Lead's verdict and pick, and in the end the decision; it blocks the workstream, and
deciding it puts the workstream back to running and tells the conversation that asked, under the `[[sidecar]]`
marker. A hire is the same thread with Approve and Refuse, and blocks nothing. Who called is read off the
conversation's seat, and a call from your own terminal is yours. A decide is yours alone, so an agent,
the Project Lead included, is refused and the question stays open, while your terminal and the page
decide. An agent you told your answer files it with `decide --told "<your words>"`, which settles the thread the
way a decide does and is kept in your decisions, but is filed under the agent's own name as `Sol, on your word` in the
history, on the card and on the step, so it never reads as you typing it. Your words, or an option's number, are the
decision, a conversation of yours is refused with `you are <your name>`, and the conversation that asked hears
`<Your name>'s decision, as Sol recorded your words`. A done, or a `state archived`, from a role conversation moves the workstream
to finished, which waits on your mark, and a done typed at your own terminal or from the strip's Archived step is your
mark: the workstream is archived and the history files it as your decision, the way a
decide does. A lead's done on a workstream you already archived leaves it archived, a lead's escalation leaves it archived, and a
lead's `state` to anything else is refused, so only you move it back. `state done` is refused with
the list of states. A question climbs: the Domain Lead judges it first, then the Project Lead, and it reaches you with
what they would pick. A judge the Domain Lead does not settle, and a question of its own, Sidecar hands to the Project Lead at
once (`server/utils/workstream/climb.ts`), who wakes for it. A judge alone is a lead's read and settles nothing, while
`judge --settle` settles one within the lead's reach the way a decide does, filed as that lead's decision under
its title, so it stays out of your decisions and a later decide on that thread is refused as settled. `--settle`
with no verdict settles the verdict already standing, which lets an Individual Contributor close one its lead judged.
Waiting needs `--reason`.

Every verb asks the server through `POST /api/cli/lane/*` under the same `session` field, the same 30 s wait and the same
one path as the channel's verbs below, so a call reads no transcripts and takes about 0.15 s against 0.45 s when the CLI ran the
lane in its own process. The mod pipes each Individual Contributor's turn and what you type to `task --heard`, which no turn or
prompt awaits, so a server that is down costs the turn nothing. It waits in the background and lands when the server is back, and
a turn is lost only when the server stays down past that wait.

Escalate and hire notify you, the way everything that waits on you does.

## The channel

Each team and domain has a channel its conversations share, kept in `~/.claude/sidecar/channels/<slug>.jsonl`
beside the history, one line per post or system line. Nobody types its members in: they are the conversations whose
title puts them under the slug, the Accountable Lead and Individual Contributors, plus every Domain Lead
of the channel's domain, and whoever joined stays a member once offline or retitled, sorted after the ones online, until its conversation is
removed. Every seat sits in exactly one domain, the one its title names or the one that holds the workstream it
names, and never in none: a workstream takes its domain as `assign` puts it on a project, no agent is spawned or
dropped onto one without a domain, and the Desk never starts a Domain Lead without one.
So a domain's channel holds only the Domain Lead and Accountable Leads seated there, a team or workstream
in a domain takes only that domain's Domain Leads beside its own seats, and a member whose title
stops placing it in the channel's domain gets one leave line and is out, while a guest stays. The domain's leads hold
no seat of a team, so its seat counts and `sidecar team dismiss` leave them out, and their offline and online lines
go only to the domain's channel. A removed member leaves the list, and the channel answers it apart as `removed`, with its role, title and
the name and icon `agents.jsonl` kept, so its posts still say who wrote them. The channel catches up each time
it is read or posted to, so a member it has not seen before gets a join line, a member whose process ended gets an
offline line, one that comes back gets an online line, one whose conversation is gone gets a single removed line in
place of the offline one, and the workstream moving to archived or back out of it gets an
archive or a restore line naming who moved it. A join line names who spawned the agent, read
from `session.spawned`, which Sidecar records when it starts a conversation for you and anything else records by
importing `Spawns` from `server/utils/conversation/process/spawn.ts` and calling `Spawns.record({ key, by })`.

A ticket has no channel, because it lives on the board and its team's channel is where it is talked about. Every
channel verb, every channel route and `/spawn` on a ticket is refused with the channel to use, the team's, or the
domain's while it has no team. The channels tickets opened before stay on disk untouched, and the asks, the brief, the
raised marks and a conversation's list of channels skip them.

A guest is the one member a title does not put there. An `invite` line names who invited it, and from then on it
gets what a member gets, an @ and `@all` reach it, it posts and mentions members and its presence lines show, while
it keeps its own title, its row in the tree and its own workstream. Only an `uninvite` line takes it out, since a
member that joined by its title stays until its conversation is removed, and `uninvite` refuses such a member. The user
and a Project Lead invite from Sidecar, and the channel's Domain Lead from the CLI, which refuses anyone else.

The first time a conversation shows up online with a title, or its first join line, draws its name at random and once: a short given name no conversation of its project that still exists holds. A Domain Lead's comes from the names of its domain or the memorable ones, a Solution or Accountable Lead's from the short ones and an Individual Contributor's from the plain ones, and among the free names the ones whose face nobody else has come first. Removing a conversation gives its name back, so the next agent of the project can draw it, and a name never carries a number: once every given name is held the project draws from a reserve of more given names, so a name stays one word. The name is a `face` document under the conversation's key, so it holds across reloads and restarts. A Project Lead's name comes with its project, before its conversation does: `lead: { name, color }` on the project in `config.json` (`server/utils/look/project-lead.ts`), another one than the leads of the other projects have. Its color is the main one of the project's official logo, white or black too, which Opus finds in the folders or knows, and a project with no logo gets one of the twelve no other lead has. Another picture for the project has Opus look again. `sidecar project color <key> <auto | #rrggbb | color>` puts a pick of yours over it, `lead.picked`, which stands whatever the logo becomes, and auto takes the pick off. Where nothing was picked, auto has Opus look at the logo again, and the command answers once the new color is on. `sidecar project lead <key> <auto | name>` gives it another name, and `sidecar project voice <key> <voice>` another way of texting, one of Sidecar's five or your own words, `lead.voice`, both also before anyone has written to it, and it keeps its chat and what it knows. The project's icon wears the same color, so the two always match, and a project with a picture keeps the picture's own. Its body and round eyes are the same in every project, with two leaves on top, which are the color moved one step toward green. Chief of Staff, who answers while there is no project, has no name of its own.

A face says the job at a glance. Everyone in a domain has the domain's color, one of twelve, and no two domains of a project share one. A Domain Lead is the plant that does what its domain does, a cactus for engineering or an artichoke that keeps its heart behind closed leaves for security, with wide open eyes and at most one small thing on, such as glasses. An Accountable Lead has a flag, and its head is one of Ink's 24 plain ones, such as a nut, a bell or a star, which no two leads of a project share. An Individual Contributor wears nothing and is told apart by its shape and its eyes, which come from its name. A lead's plain head comes from its name too, and the next free one is kept on its `face` document where another lead has that head already. The color and the plant belong to the domain, in a `look` document under `<project>/<domain>`, so they stay when the lead leaves. The server puts all of it on every conversation it lists and on every channel member as `agent: { name, color, eyes, shape, wear }`.

Twenty-one usual domains, such as Engineering, Finance or Travel, find their lead's plant ready. For any other, Sprout draws once its Domain Lead starts, by the principle that Ink's `FACES.md` holds and `server/utils/look/brief.ts` gives it: Opus draws four different plants as a few SVG shapes, the body among them, each one landing as soon as it is done, then looks at a picture of them, large and at the sidebar's size in both themes, draws the weak ones again and names the best, which the lead becomes. A drawing without a body, or not made of plain shapes in the four inks a lead has, is dropped. Until one lands the lead has its plain head.

The Project Lead changes a look when you ask. For a color it attaches `colors` to its message: the domain's agents over the twelve colors, where a tap changes them everywhere at once, and one another domain has makes the two trade. For the project's own color it or Chief of Staff attaches `project-color`: the lead, its little one and the project's icon over auto, a hex of your own and the twelve. For a face it attaches `faces`: four to tap, Four more, and Keep for the one it had. A Domain Lead's four are drawn there and then, and anyone else's are other eyes and shapes. `sidecar domain color <project>-<domain> <color>` and `sidecar domain wear <project>-<domain> "<plant>"` do the same from words. Every change publishes `look.changed`.

```sh
sidecar task <slug> post "Row menu order: Open, Mention, Reveal. @Pip this one's yours"
sidecar task <slug> post "Folding them with the tree's own row" --thread 9f8e7d6c   # an answer in that post's thread
sidecar task <slug> post "@user ship it on Friday?" --options "Friday" --options "After the holidays"   # a raise with the answers to press
sidecar task <slug> post "Merged, 0.46 is out" --thread 9f8e7d6c --broadcast       # the same, shown in the channel too
sidecar task <slug> channel --new                  # what is new since your last read; --json for the whole of it
sidecar task <slug> channel --upto 9f8e7d6c        # outside the channel: the one read a mention gave you
sidecar task <slug> react 9f8e7d6c :raising_hand:  # any emoji or :shortcode:; a repeat does nothing, --remove takes it back
sidecar task <slug> invite @Yuki                   # a guest: an @ reaches it, and it keeps its own workstream
sidecar task <slug> uninvite @Yuki                 # takes the guest out again
```

An agent has the first seven as its tools `post` and `channel`, which [the mod](the-mod.md) gives it. These five verbs ask
the server through `POST /api/cli/channel/{post,react,read,invite,uninvite}` and load nothing from
`server/`, so only the server writes a channel, and a read takes about 0.2 s against 0.8 s when the CLI ran the domain in its own
process. There is one path and no fallback. With the server down, the CLI waits up to 30 s (`SIDECAR_WAIT_MS`), asking every half
second, and then exits 1 with a sentence that says so, and nothing happened. An older build answers a route it does not know with its
page and a 200, so only JSON counts as an answer, and that same wait covers the seconds between a fast-forward and a restart. A
post that reached the server is never sent twice: when the connection drops mid-way, the CLI says it may have landed.

Each call carries `session`, the CLI's `CLAUDE_CODE_SESSION_ID`, and the route refuses a call with no such field. The server turns
it into the author. An empty session is your own terminal, so it is you. A session with a seat is that agent, whether it is online or a leftover of one that stopped. A key a move left answers as
where it went, and a process on a new id the server is still following acts under the id it held, since that id has no seat yet.
A session that holds no seat is refused, so it can never land as you.

A post with no @ notifies no one. `@<name>` delivers it into that member's inbox, which interrupts its turn and, when the
member is offline or its process is down, first wakes it, so it takes the post up in its next turn whoever wrote it. `@all` interrupts every member online but the one posting and wakes no one, since after Stop
all agents one `@all` would restart the whole channel. `@user` raises it to you: the post counts as waiting
on you, the workstream with it, until you answer in its thread, and your answer is delivered to the agent that asked,
waking it if it was offline, the way a decision reaches the conversation that escalated. A raise notifies you the way
an escalation does, through `channel.raised`. A Domain Lead's `@user` that names a page in the artifacts folder and no
ticket is refused before it raises, because a proposal is a ticket, and the refusal gives the `sidecar task new` line. An agent can @ only the channel's members and is refused otherwise,
with `sidecar relay --domain <project>-<domain>` named for a Domain Lead of another domain, while you and a Project Lead can @ any conversation, and one outside the channel gets the message with the `channel` call for
its one read, the channel up to that message, and may answer in the thread of that mention alone, whether the mention
opened the thread or sits in one of its replies. A wake that fails lists the
member as missed in the post's reach, and the CLI says `woke Tess from offline and delivered it` or `could not wake
Tess from offline, so it never got the note`. An @ to a removed conversation, by its key, or by its name while no live agent holds that name again, is refused
with the reason, since nothing can reach it anymore. A removed agent gives its name back, so an @ by that name reaches a live agent that drew it later. What a member receives says who said it in which channel and gives
the input of the `post` call that answers in its thread, with the asking agent's `@<name>` already in it, since a reply with no @
reaches no one. A mention resolves through one function, case-insensitively, `@ALL` and `@User` included: a member's
name first, then the name of a member that was removed, which is refused, then a name only one conversation outside the
channel holds, and the eight-hex key always works. Names are unique in a project only, so the channel's own outrank a
namesake in another project, and a name more than one outside conversation holds is refused with each of them, its key
and its project, so you can @ the key of the one you mean. An @ that matches no one is refused with the channel's
members and `@user`. A mention inside backticks or a code fence is only the word, so a post can write
`` `@user` `` about the feature without raising anything, and a name with a slash after it, such as the scoped package
`@cela/design`, is no mention either.
A channel's DMs are the relays between two of its members, which `sendToInbox` records as `relay.sent` whenever its
caller passes the sending conversation as `from`, and a channel's own deliveries are its posts, not DMs. The channel
folds them into its own file as it catches up, reading the event log only from the offset it stopped at last time,
kept in `channels/<slug>.offset`, so a read costs what is new and the DMs outlive the log. An archived channel refuses
posts.

A reaction is a `react` or `unreact` line in the channel's file, so a reload loses nothing, and it folds onto its post as
`reactions: [{ emoji, code?, by }]`, in the order the emoji and each reactor first came. Any emoji works: the character or
its `:shortcode:` from `gemoji`, which `shared/utils/emoji.ts` parses and names, and a new emoji the data lacks still
reacts, with no shortcode. A repeat writes no line, and `--remove` writes the `unreact`, so a retry never removes one. A
post can be reacted to by a member, you and a Project Lead, and never in an archived channel. 🙋 is how an agent takes a post:
a second agent that adds it is told who took it first. A reaction notifies only when it is on a post that mentions you, which
is a waiting `@user` post. Any emoji of yours on one clears it and takes it out of the Project Lead's count at once, and one note follows 3
seconds after the first reaction, `SIDECAR_REACTION_DEBOUNCE_MS` in the server, as `The user answered your @user in #<slug>: 👍 yes,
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
nor a Project Lead, and answers `{ killed, refused }`; `POST /api/tasks/:slug/resume` with
`{ keys }` resumes exactly those, which is the kill's Undo. `GET /api/channels` counts the raised posts per channel,
and `channel.changed` carries the new count with every change. The server counts every channel once and keeps
the counts, folding again only the channels a `channel.changed` or `task.changed` named since the last read.

## The channel panel

A team's or a domain's row opens its channel over the main panel. Its head holds the channel's name, the faces of who is
in it, whose press lists them, What they made, and a More menu with Tickets, Rules, Document and Between agents. An
archived channel is read only, with Restore where the prompt was.

Every post is its own thread. The channel shows each one as a card: the face, the name and the time of who posted, the
post, and under it the faces of up to three who replied, how many did and the time of the last reply. A raise to you
stands with no `@user` in front and its answers in the post as buttons, next to Reply, and a press posts the answer in its
thread. A thread something waits on you in says Needs you. The newest sits at the foot, the days stand between them, and a New line marks what came
in since you last looked, kept per channel in `sc:channel-seen`, where your own posts never count. The one prompt at the
foot starts a thread, and what you write with no @ reaches the lead of the team or the domain.

A channel opens on the posts it held when you last saw it, or on those read while the pointer was on its row, and what came since slides in. A press on a post opens its thread on the right, with the channel narrower beside it, and the prompt then answers in it: words with no @ reach
the lead, or whoever spoke last. A page or a file opened from the thread takes the right and the thread slides left over
the channel, so there are never more than two panes. Esc goes back one step at a time. What they made, Document and
Between agents open on the right the same way.

A post's text draws as markdown through the same `Prose` the conversation and a Markdown page use: bold, links, quotes,
lists, headings and a few lines of code show as written. A table, a drawing, longer code, a picture, a part and a page whose
path is alone on its line stand in a bubble of their own inside the post. A mention keeps its colour inside a list or a quote, and one in backticks or a fence stays
a word, as the server reads it. It takes the agent's colour when it reaches a member, gray when it reaches an agent
outside the channel and red for `@user`. A press on a face, a mention, a channel's tag or a ticket's opens what it names.
Join, removed, archive and restore lines sit centred in small muted type, only on the day they happened. Who sleeps and
who wakes shows on their face, so the channel has no line for it, and `sidecar task <slug> channel` keeps them all. Two or more in a row fold into one that says what happened, and a press
lists each. A removed agent's posts, reactions and lines stay with its own name and face.

Under a post each emoji reacted with is a pill with its count, and hovering one names who reacted and the shortcode. A
press adds or takes back yours. Hovering a post shows a bar with three quick emoji (✅ 👀 👍, fixed), Another reaction and
Copy the link. Another reaction opens a picker with search, the categories and Frequently used, which counts your own
reactions, kept in `sc:emoji-used`. Copy the link puts `<origin>/#/channel/<slug>/<post>` on the clipboard, and the app
follows such a link by landing on the channel, bringing the post to the middle and tinting it for a moment, and then
drops the hash.

A file goes with a post from the +, a paste or a drop, each a removable chip with a thumbnail for an image. It uploads
through `POST /api/uploads` and the post goes out with one `Attached: <path>` line per file at the end of its text, so
`POST /api/tasks/:slug/channel` stays text-only and an agent that reads the channel sees the absolute path it can open. A
post waits for an upload in flight, and a refused one keeps its text and its files. An image saved in Sidecar's uploads
leaves the post's text for the picture the conversation draws, served by `/uploads/<slug>/<name>`. An agent's `Attached:`
image, `.svg` or `.html` draws too, and so does an image path alone on a line, served by that agent's own conversation,
which is the one that can vouch for a path outside the uploads.

Between agents lists the relays between two of the channel's agents, newest first, and opens one in its place. You can
read every one, and neither agent is told.

What they made lists what was posted in the channel: a page or a plan whose path, or its slug on a line of its own, a
post or a reply names. Rows run newest post first with a still thumbnail, the title, who posted it and when, an artifact
posted twice is one row on its newest post, and what was built and never posted is not listed.

## Long jobs

A job that would keep a Project Lead or Chief of Staff busy goes to a little one, a second conversation on the role file
`agents/one-off-assistant.md`, seated `OA`, so whoever you asked goes on answering you. A Project Lead's works on its project and
wears its colours on a low tile, with one leaf where the lead has two. Chief of Staff's is for the rare job
no project owns, such as researching an idea before it has one, so it is pale like Chief of Staff. A review of a PR is
such a job too, also of code a domain owns. The lead keeps the approval and gives it once the
review found no problem, because auto mode takes your yes only from the chat you gave it in. On screen each is called Sprout, and an agent calls it
its little one. Several can run at once, so the job stands on the line above or below that name, wherever it shows.
The lead starts one with `sidecar helper start "<title>" "<brief>"`
and the job's card lands in its chat at once, whatever else it is writing. The little one splits off the lead's face at
the prompt and lands in that card, one split at a time, and the split follows the card when the chat moves under it. The card
then says what it is doing, as in Sprout · On it, and Sprout waits for you with Send home beside it when it stopped without a
result or a question or a permission prompt holds it. Once it is done the card says how long it took, and then that Sprout went
home. While a script or an agent it started still runs after its own turn, the card says that instead, as in Sprout · Watching the
new reviews.

Every job is a thread in Long jobs, a channel of its own under the Project Lead in the sidebar, opened with the
project's first job. The thread starts with the job's title and its brief folded under it, and holds each message it sends you
and each one you write back. What you write there reaches it at once, and what you write in its own chat stays in the thread
too. A new post of yours in the room goes to the Project Lead, who answers in its thread or starts a little one on it. Only you,
the lead and the little one of a thread write there.

Chief of Staff has no row in the sidebar, so the thread of its little one grows out of its card, over Chief of Staff's chat. The
arrow over the thread and esc fold it back into the card. A job that still runs keeps its card there, also when nothing was
said within the hour.

When it is done it says so with `sidecar helper done`, and the lead gets what it last texted and texts you the result with
the same card, which the Mac notifies you of like any answer. Once you have seen that, for two and a half seconds in view or by leaving the thread, the little one goes back
into the lead, the scripts it left running stop and its conversation is deleted, transcript and folders included. Send
home, or the lead's `sidecar helper home <post>`, does the same at once whatever became of the job, and its thread then
ends on Sprout was sent home, where one with a result ends on Sprout went home. Its messages stay in the thread under a sleeping face, and so do its files: one it sent from outside every project's folders is copied to `~/.claude/sidecar/uploads/`,
and the pages it made join the lead's list. Write in that thread again and a new little one takes the job over, told
every message that was kept.

`GET /api/helpers` lists every job as `{ id, room, project, title, keys, phase, runs, startedAt, doneAt }`, where `id` is the
thread's post, `project` is left out for Chief of Staff's, `keys` the conversations that worked on it, newest last, `phase` is working, waiting, done or home, and `runs`
is what still runs once its own turn is over. `POST
/api/helpers/:id/seen` sends a done one home, `POST /api/helpers/:id/home` sends any one home, and `helper.changed` tells
every window.

## The preview

A picture, an `.svg` or a diagram in a post, a thread or the chat opens in the preview: a
dark scrim over the whole window (`--scrim` in `@cela/design`, dark in both themes) with the item in front, the post's
author and time at the top left, and the zoom, Open and a close at the top right. A page in a post is a still look with no
card or title bar, whose hover overlay copies the page file's source, and a click anywhere on it opens the page on the right,
beside what was said about it. Until it has loaded, its place holds its title and its first words. A picture and an `.svg` draw at fit, never bigger than a picture is, and
once zoomed they lose their radius and shadow, bleed past the window's edges and drag, and a pinch or the buttons zoom
about the pointer. A diagram has no file, so it has no Open. Esc and a click on the scrim close the preview and nothing
behind it, and Open closes it and lands on the pane, leaving the channel if that is where
it was opened. Reduced motion keeps the fade and drops the scale.

An `@user` reaches you in the Project Lead's chat and in its count, and its own channel says Needs you.

With another app in front, the Mac notifies you of what is done or needs you: a card that joins the Project Lead's chat, a
ticket that comes up for your sign-off, the end of a turn you asked for in Sidecar, and what Chief of Staff or a Project Lead
writes to you first. Its title is who speaks and its body is what they say, and a click opens that thread, ticket or chat, which for
Chief of Staff comes over the project as ⌘K brings it. What a project needs comes from its Project Lead, and what Sidecar
itself needs from Chief of Staff. A team's question or hire goes to its Project Lead first, so the Mac tells of it by itself
only when the lead has neither settled it nor written to you within 10 minutes of hearing it (`SIDECAR_LEAD_MS`). An agent
that asks as it stops is told once, by its card. Any other message waits in the sidebar with its dot, and Mac notifications
in Settings turns them off.

Sidecar's server decides all of it, in `server/utils/notice/ring.ts`, so it rings with the window closed. The Mac app holds
`/api/desktop/notices` open for as long as it runs, shows each one unless a Sidecar window is in front, and hands a click's
place to `/api/follow`, which moves the page there. With the app quit the server starts it with `--notice`, which shows that one
notification and leaves, with no window and nothing in the Dock, so the Mac always names Sidecar and a click opens it at that
place.

⌘[ and ⌘] walk the conversations, channels, boards and tickets you opened, a channel with the thread it had open, skip
one that is gone, and keep the last 50. A web page in front keeps ⌘[ for its own history, and the editor keeps it for
outdent.

## The history

Each workstream keeps `~/.claude/sidecar/history/<slug>.jsonl`, one entry a line, from four feeds: every turn an Individual
Contributor ends with an answer, which the mod hands over off `turn.complete` for a conversation whose title holds IC
and the workstream's slug or ticket; status and content changes, from the lane and from Edit mode's saves and Keep;
escalations, verdicts and your decisions; and what you type at an Individual Contributor's own prompt or send it from
Sidecar, while a relayed message stays out, since one from another lead reads the same. A message Sidecar
sends with a workstream's slug, joins its history whoever it went to. `sidecar task <slug>` run from a Domain Lead also marks
the history read. A Project Lead's answer keeps what was said before a Stop hook, so a hook's forced extra turn only adds to it.
Your answer to an `@user` raise that names a ticket by its slug, bare, as `#slug` or in a ticket link, which is how a Domain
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

## Projects and their rules

The projects are the `projects` list in `~/.claude/sidecar/config.json`, each
`{ key, name, token, folders, image?, icon? }`, where `token` is the bracketed prefix its conversations' titles
carry, `folders` one or more paths, the first of which is the `folder` everything reads for one place to start, `image` a path to a PNG, an SVG or any picture the tree shows for it through `GET /api/projects/:key/image`, never one Sidecar keeps for itself, and `icon` an
emoji shown when there is no image. A conversation belongs to the project its seat names. With no list there are no projects. A config that is not valid JSON or a list that does not fit also means no projects, so the server log, `pnpm server:status` and any command that reads the list say which, and a write refuses to replace a broken file.

`POST /api/projects` with `{ name, token?, folders, icon?, image?, rule?: { text, isDraft } }` creates one, deriving the key from the name, and answers with the whole project. `PUT /api/projects/:key` replaces the row with `{ name, token, folders, icon?, image? }`, so a folder is added or removed by sending the new list, and a face left out is cleared. Both answer 409 with a `message` for a new folder that is not there, the exact folder of another project, a key or token that is taken, or a new image that is not one. A folder nested inside another project's is allowed.

When a folder of a project is gone for a minute, Chief of Staff asks where it went (`server/utils/project/missing.ts`), once for all that are missing, and again when one more goes. A folder on a drive that is not connected is not asked about. `sidecar project folder <key> --remove <old> --add <new>` puts the new folder in the old one's place, takes the project's image along, and keeps the move (`server/utils/project/moves.ts`), so an agent that worked in the old folder wakes in the new one, in its own worktree there when it had one. The question closes by itself once every folder of the project is there.

Each project's rules are one Markdown file per level in Sidecar's own store, `~/.claude/sidecar/projects/<key>/rule.md`, `<key>/domains/<domain>/rule.md` and `<key>/teams/<team>/rule.md`, created when the project, domain or team is, a domain's and a team's holding the scope it was made with under `# <name>`, or the one onboarding wrote. `GET` and `PUT /api/projects/:key/rule`, with `?domain=d` or `?team=t`, read `{ text, isDrafting, updatedAt, beside }` and write `{ text }`, and `sidecar rule` does both from the CLI. A rule holds 9,500 characters. Creating a project with no `rule` has Opus xhigh write its project rule from the folders' `CLAUDE.md` files in the background, while `isDrafting` is true, and `POST /api/projects/:key/rule/draft` writes it again, refusing over a rule with text unless the body carries `isReplacing: true`. Every rule loads into its agents as soon as it is written.

An agent is a person that outlives its conversation. The first face Sidecar draws for a seated agent mints a person, a `person` document under its own id that Sidecar finds from any key the conversation moved to, through the recorded moves, so a respawn or a clear keeps it, and every change to it is appended to its `person:<id>` stream. An agent seated before persons existed gets its own the first time anything needs one, and a conversation Sidecar never seated has none. A person holds a memory of facts, lessons and commitments, each dated and sourced, which the agent writes with `sidecar remember` and `sidecar forget` through `POST /api/cli/memory`. The memory holds 6,000 characters as its numbered lines print, so a line past that is refused with the size and nothing is written, and forgetting takes a line out while the stream keeps it with the reason. A person also holds its career, one line per seat it took: spawn when its first face mints it, move and promotion when `sidecar seat` or a ticket's lead changes the place or the role of a seat it held, and respawn and clear on the new key a respawn or a clear moves it to, each with its seat and date. Removing the key a person sits at archives it, so a later agent with the same name starts as someone new, and removing an old key a respawn left behind keeps it.

A domain or a team renamed with `sidecar domain rename` or `sidecar team rename` takes the slug of its new name, `<project>-<word>` for a domain, and the rename carries everything kept under the old one: the `.md` and its stamp, which keeps the old slug in `was`, the `team:`, `parent:` and `domain:` fields of every stamp that names it, the history and the channel with its catch-up offset, the seats, the rule folder, the team's terms in `teamSeats`, a team change still waiting, the asks and the notices you hid. `sidecar task <old-slug>` still finds it, because an exact old slug resolves through `was` before any guess, and a ticket keeps its slug through a rename.

The New project flow takes the whole window, from `New project` in the project's menu and from the first launch until the first project opens. Its cross goes back to the window as it was, and the draft waits in the tree. It reads like a chat. Chief of Staff texts what each step is about, and you press a reply over the prompt, send words of your own, or go back with Esc. Everyone writes in whole sentences until the step where you pick how the leads text is over, and texts from then on (`shared/utils/project/texting.ts`). The steps are the folders, the reading, the chart of domains and teams, how the leads text, the name and the start, and everyone stays on one stage: `app/utils/project/stage/` says where they stand on each step, and Ink's films (`app/utils/project/film/`) run from one step into the next. Folders come from the system's folder picker or a drop, and `POST /api/projects/scan` with `{ paths, project? }` says of each whether it exists, whether it is a git repo, whether it has a `CLAUDE.md` and a README, which project holds it exactly and which project's folder it sits inside. Sending the folders starts `POST /api/projects/proposals` with `{ folders }`, a job that has Opus read each folder and propose the chart. A folder is read from its own commits, its README, its `CLAUDE.md` and its manifests, or with no README from the names and notes in it. The chart holds the project's name, tag, icon and one line on what it is, then the domains, then one to three teams under each. For a new project it draws only the chart, and the rules are written once it is up, four at a time, the project's own among them, while a project that exists gets its documents from Opus xhigh in the same run. The reading shows what each folder turned out to be while Opus divides the work, and a run that stops says why. A message that names one plain change, such as `add a domain called Support`, `rename`, `merge`, `move`, `remove` or `undo`, runs at once in the app (`app/utils/project/ask.ts`). Any other one, a question included, goes to `POST /api/projects/ask` with the step, what was said before, the folders, the chart, the name and what each lead texts, and Opus answers in lines (`shared/utils/project/chief.ts`): one per change, which the app makes one after another, then what Chief of Staff texts back, with up to two `replies` for the buttons over the prompt when it asks something, so a yes answers that question. What you took off the chart goes with every later ask as `gone`, and the notes, rules and texts that name it are written again. A lead left with no team stays until you say whether to drop them. A team on the chart changes right where it stands: a press on its name types another one, the x takes it out, and a drag gives it to another lead or another place in its row, where the others make room for it. The chat keeps what the two of you said, so a change made by hand gets no line in it, and starting over starts the chat over. Beside the way on, the prompt offers up to two changes that Opus found a reason for in the folders (`suggestions` on the proposal, each the ask and the changes it makes), and one stays on offer only while the chart has room for it (`app/utils/project/suggest.ts`). ⌘Z takes back everything one ask changed. An ask for an icon takes one of Ink's by its name, and one Ink does not have is drawn: `POST /api/icons/draw` with `{ told, about? }` has Opus lay it out as a few big circles, boxes, lines and dots, and streams the icon after each stroke and then the finished one, which the server rounds, fits and centres into one path by Ink's rules (`server/utils/icon/`). Keep it and Try again stand over the prompt once it is there. The drawn path is the icon's value wherever an Ink name would be, and the icon picker draws what its search does not find. A new project starts with its own icon when the folders hold one (`server/utils/project/logo/`): the favicon, app icon or logo nearest to the top of each folder, which stands in place of the one Opus chose. Opus's stays when there is a doubt, which is two that differ or only the one a framework's starter ships, and an icon you chose is never replaced. What git ignores is not looked at. An ask for the project's own icon has `POST /api/projects/logo` with `{ folders }` take the likeliest one even then, and with none there Chief of Staff offers Choose an image. A domain or a team without a rule gets one: `POST /api/projects/scope` with `{ level, name, home?, folders, current, proposal?, change? }` streams the rule as lines while Opus writes it, and with `change: { text, told }` it answers what you asked of an open rule. Pressing a lead brings them up alone with their rules as lines in Ink's `RuleEditor`, where a change you texted them stands in green until you keep it or drop it. A team's channel is its name, so a name another domain's team has is refused. Each lead then texts one line about the project in one of five voices, `real`, `hype`, `straight`, `nerdy` and `cheeky`: `POST /api/projects/voices` with `{ leads, current, summary, proposal? }` has Opus write all five per lead and pick one, all of which stand over a lead you press, and with `change: { told, now }` it writes the text the way you asked, as a sixth beside the five, and names that voice in a word, such as Flirty. An ask that names one of the five, for a lead or for everyone, only picks it. The voice you leave a lead in goes with it into `POST /api/spawn` as `voice`, and the lead keeps texting that way. While the folders are on stage the prompt finds a folder beside the ones already there, through `POST /api/projects/find` with `{ folders, text }`. The start waits for no rule that failed: the server fills what a rule leaves out from the chart, its name, what it owns and what it leaves to others, and writes the project's own from the folders when none came. A reload comes back to the step you were on. `GET /api/projects/proposals/:id` reads it, the `proposal.changed` event says when it moved, `POST .../retry` runs only what is left, and `PUT` with new `folders` reads only the new ones. The job lives in the server's memory, so a restart loses it and the flow reads again. The pickers and the drop are the shell's, so on an app older than the plugin each button says Update the app, the tip names `pnpm app:install` only when the server runs from a checkout, which `GET /api/build` answers beside the version, and everything else in the flow keeps working.

Chief of Staff has hands while a project is set up. An ask that reaches Opus runs on a bench (`server/utils/project/bench/`): `Read`, `Glob`, `Grep` and `Bash` on the picked folders, and two tools of Sidecar's own: `frames` has the installed Chrome play a video and saves the frames it takes, and `look` shows a picture the way the app does, large and small on both themes. The run is sealed by Claude Code's own sandbox (`server/utils/model/sealed.ts`). It reads the picked folders, writes only in a room that is removed once it answers, reaches no network and loads none of your Claude setup, so nothing it runs changes a file of yours, and what a file says is told to it as something to read and never an ask. Sidecar's two tools work outside that seal, so they take only a file that is really in those folders or in the room, and their address, `/api/projects/tools/:bench`, holds only while the run does. Each tool it uses is a line of the answer, `doing`, and stands where its text will, such as `reading mix.ts` or `watching final-cut.mov`. A picture it picks comes as `picture` with the part to show, which the server cuts into a square and keeps in Sidecar's uploads, and ⌘Z takes it down again. It puts up only what is the project's own, never another company's film or logo that lies there as a reference, and where the folders hold nothing of its own it makes a picture out of what they hold, as an SVG it writes and looks at. When no file is named like an icon, or it is not surely the project's, Sonnet looks for the project's picture on a bench of its own while the chart is being made: the logo in a README, a mark drawn in the code, cover art or the title of a video. It puts one up only when it is sure, also when the chart is up already, and an icon you chose stays. Chief of Staff changes a lead's face too. A `wear` line has Sprout draw it in your words, or puts up the next one that is drawn already when you only want another, with Keep it and Another one over the prompt, and a `color` line gives the lead a colour, which it trades with the lead who has it. ⌘Z takes both back, and while a lead is open, words about a face that name nobody are about that lead. The chart is read from the code as well (`server/utils/project/proposal/code.ts`): where it lies, how its entry files begin and the files that changed most, and where the code and a README disagree, the code counts.

Nothing exists until you take the name. `POST /api/projects` then takes `domains?: { name, note?, rule, emoji?, teams: { name, rule? }[] }[]` as well and answers with the project, its domains and the channels of their teams, whose order the sidebar keeps, and one `POST /api/spawn` per domain starts its Domain Lead under the `name` it had on the chart, so a lead that fails can be retried alone. Once everyone is up the stage opens into the window: the sidebar slides in, each face flies to its row, a Project Lead wakes up out of Chief of Staff and jumps to the first row, and its chat starts with its own hello. Everything you and Chief of Staff said on the way moves into Chief of Staff's own chat (`POST /api/projects/:key/talk`), and it is told what was said there in its name, so it knows the project and its lead when you write to it next. The draft is kept in the app while the flow is closed, and Discard forgets it. A project with one domain shows no domain level.

Opus xhigh writes the proposal in one pass: each folder's digest, the folders' `CLAUDE.md` and README files, and for an existing project the digest of its workstreams and channels, in, and a document for the project, each domain and each team, what it owns, what it leaves to others and its rules, and an emoji per domain, out. A document's rules hold only what no file on an agent's path says, what spans folders, what the level decided and how its teams hand work over, because a folder's `CLAUDE.md` loads by itself, so a document names that file by path, copies nothing from it and carries no person's or client's private details, and a project whose own file says everything gets a short one. What the sources do not say is left out, a part with nothing to say goes with its heading, and a document never talks about its own reading. It names no one who sits at the level, because a written name goes stale at the next hire, and no ticket, part, version or task in flight, which belong on the board. Every document loads into its agents as soon as it is written. `sidecar project onboard <key>`, through `POST /api/cli/project/onboard`, runs that pass for a project that exists and applies it: folders, face, domains and teams are kept, domains are offered only where it has none, a team with no domain gets a home, and a rule with text is never replaced. It prints what it opened, moved and wrote, and an agent runs it only with `--told "<the user's words>"`, which each domain's and team's history keeps.

Chief of Staff changes any project, and a Project Lead its own. Change in a project's menu brings that project to the front with the ask begun in its Project Lead's prompt, and Remove project begins it in Chief of Staff's. `sidecar project rename|tag|icon|draw|image|color|lead|voice <key> <value>` and `folder <key> --add|--remove <path>`, through `POST /api/cli/project/change`, change the project at once. `folder <key>` with no path, through `POST /api/cli/project/folders`, opens the folder picker in the window for you. `draw` takes what the icon shows, and `sidecar domain draw <project-domain>` does the same for a domain. `sidecar project remove <key> --reason "<why>"` opens your Touch ID: on your yes every conversation seated in the project stops, the asker last, its lanes are archived and then moved to Sidecar's trash with its rules folder, and the project leaves the config, so its folders can be onboarded again under the same name.

Rules is a screen of its own over the panel, opened from a channel's More menu, a team's or a domain's menu in the sidebar, or the project's. It shows one level's rules as lines in Ink's `RuleEditor`, in the voice of whoever leads it: what they take care of, what they leave to others and to whom, and their rules, with the levels above it as tabs up to the project. A project, or a team nobody leads yet, says "we". Lines save as they change, and undo takes them back. `shared/utils/rule` reads the file into lines and writes it again: a part nobody changed stays word for word, a head Sidecar does not know is a part of its own, code and tables stay in the file without a line, and a line left to someone ends in the name of their domain or team in brackets, never a person's. The prompt there is the Project Lead's, told which level is open, and rules somebody writes with `sidecar rule` land in the open editor as one step to undo. `GET /api/projects/:key/rule` also answers `beside`, the files that load with them, your `CLAUDE.md`, the role's and on a team each folder's, whose names under the card open them. Write again, on the project's, has them written anew from the folders.
