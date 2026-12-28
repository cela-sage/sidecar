# Events

Claude talks to Sidecar through events, the way a Kafka producer talks to its consumers. Each
event is one row in the `events` table of `~/.claude/sidecar/sidecar.db`, under a topic, with the
conversation's key, the time and a payload. Only the server opens that database, so every event goes
through it, and it pushes each row to every open window as it writes it, with the row's id as the offset a
reconnect resumes from. The topics and their payloads are `Topics` in `shared/types/events.ts`, and a topic
only exists once it has a parser in `server/db/topics.ts`, which refuses a payload that does not fit it.

An event is kept for 7 days (`SIDECAR_EVENTS_DAYS`) and deleted when the server starts and once a day after that. A
channel reads `relay.sent` and `session.spawned` again when it is next opened, which can be weeks later, so those two are kept.
A consumer that throws stops neither the publisher nor the other consumers: it hears the same events again a second
later, three times in all, and each failure is a line in the log.

The database is SQLite through `node:sqlite`, with Drizzle's schema in `server/db/schema.ts` and the
migrations `pnpm exec drizzle-kit generate` writes into `server/db/migrations`, which the server runs the
first time it opens the database.
`config.json` stays a file, because you edit it by hand and the CLI and the app read it without the server.

| Topic                  | Payload                                       | Published by                                                                                                                                                        | What Sidecar does                                                                 |
| ---------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `artifact.created`     | `slug`, `title`, `path`, `isLink`             | Sidecar, when a conversation's list first records a page it was not showing                                                                                     | Lists the page, and a message over the prompt opens it, except for a link             |
| `catalogue.changed`    |                                               | `CatalogueNews`, when a page, a ticket or a file in the catalogue is made, changed or gone, whoever wrote it | The page reads the catalogue again |
| `session.changed`      | `keys`                                        | `SessionNews`, when a row of the list of agents differs from the last look at it | The page reads those rows again |
| `session.removed`      | `key`                                         | `removeSession`, once a conversation and what it kept are deleted | The row leaves the list, and a chat that shows it moves to whoever that agent answered to |
| `dismissal.changed`    | `kind`, `target`, `name`, `goes`, `teams`, `state`, `why` | `DismissLand`, as a project, a team, a domain or an agent the user agreed to remove starts to go, when one that did not stop ends it, and once it is gone | The window shows who leaves, says why it stopped, and names what is gone when it had that chat open |
| `background.changed`   | `keys`                                        | `BackgroundNews`, when a command, an agent or a workflow in the background starts, moves on, ends or gets its name | The dock reads the shells of those conversations again, an open `/tasks` or `/workflows` its list, and the open chat gets its turn's state |
| `output.changed`       | `key`, `id`                                   | `OutputNews`, when a command in the background prints, at most once a second and only while Run shows it | Run reads what came since |
| `offline.changed`      |                                               | `ChannelOffline`, when an agent put to sleep starts to go, waits for its terminal to close, is gone or stays | The report reads where its agent is |
| `folder.changed`       | `key`, `dirs`                                 | `FolderNews`, when a file git does not ignore is written in the folder a conversation works in, when its git moves, and when the conversation goes to another folder, at most every 3 seconds | Git reads the repository again, and Files lists the folders in `dirs` that are open, or all of them without it |
| `git.changed`          | `key`                                         | the server, at each step of a push, a commit or a branch it runs for you | Git reads the repository again |
| `transcript.changed`   | `key`                                         | `TranscriptNews`, when a conversation or one of its agents wrote to its transcript, at most every 5 seconds | Files and History read what each turn did |
| `task.changed`         | `slug`, `state`                               | the workstream lane, for every stamp change and every history entry                                                                                                 | The open workstream reads itself again                                                |
| `task.escalated`       | `slug`, `title`, `thread`, `kind`, `question` | `sidecar task <slug> escalate` and `hire`                                                                                                                           | Shows the escalation and notifies you                                                 |
| `task.decided`         | `slug`, `thread`, `text`, `who`               | `sidecar task <slug> decide`, and a choice on the open workstream                                                                                                   | Settles the escalation on the workstream                                              |
| `ticket.chat`          | `slug`, `live`                                | the board assistant starting or ending a turn on a ticket                                                                                                           | The ticket's thread reads again and says the write-up is going on                      |
| `dock.changed`         | `tabs`                                        | the server, when a dock tab opens, ends or its running program changes                                                                                              | The dock's tabs, and each run's status and failing lines |
| `runs.changed`         | `project`                                     | `sidecar run <project> add` and `remove`                                                                                                                            | The dock's list reads what the project can run again                                         |
| `projects.changed`     |                                               | a project created or edited through the routes                                                                                                                      | The tree reads the projects again                                                     |
| `project.asked` | `project?` | `sidecar project new`, and `sidecar project folder <key>` with no path | The window opens New project, or the folder picker for the project it names |
| `settings.changed` | `theme`, `chatDetail`, `hasLatest`, each where it changed | `sidecar settings`, and `Power.setAwake`, when you switch Keep the Mac awake in Settings | The window keeps what it holds itself, Settings reads the rest again, and the app starts or stops keeping the Mac awake |
| `rule.changed`         | `project`, `domain?`, `team?`                 | a rule saved, or Opus finishing one                                                                                                                                  | A rule on screen reads again                                                          |
| `proposal.changed`     | `id`                                          | a proposal job moving: a folder read, a domain proposed, done or failed                                                                                             | The New project flow reads the job again                                              |
| `conversation.changed` | `key`, `doing`, `asking`, `compacting` while it compacts, `presence` | the turn bus, when a conversation's turn opens or ends, a compaction starts or ends, a question opens or closes, or a kill or a wake changes its `presence`, and `Follows.notice`, when its process starts, comes to rest or is gone | The tree's marks, working, waiting on you or offline, the restarts on a new Claude Code and the ticket sweeps |
| `conversation.quiet` | `key`, `since` | `Alarms`, 50 minutes after a turn ends, unless a new one starts before that | `Compaction` compacts the conversation while its prompt cache is still warm |
| `conversation.unseen`  | `key`, `endedAt`                              | the turn bus, when a turn ends, and again without `endedAt` once the turn is looked at                                                                              | The tree's dot, while `endedAt` is there                                              |
| `agent.changed`        | `key`, `id`, `state`                          | the server, when the mod tells it a specialist's turn started or ended                                                                                              | The specialist's chip and its lead's mark                                             |
| `question.changed`     | `key`, `ref`, `questions`                     | the server, when the mod opens an AskUserQuestion or a permission prompt and again, without `questions`, when it settles                                            | The chat draws the question and its options, and the Project Lead's count follows        |
| `login.changed`        | `keys`, `since`                               | the server, when the mod tells it a turn failed for want of a login and again when that ask is answered or the login lands, `keys` being every conversation stopped | The line in the Project Lead's chat                                                       |
| `message.landed`       | `key`, `text`                                 | the server, when the mod tells it that a session took a Sidecar message                                                                                             | The chat shows the message as landed                                                  |
| `reaction.changed`     | `key`                                         | `Reactions`, when you or an agent puts a reaction on a message of a chat, takes one back, or yours reached the agent or did not                                              | An open chat reads its reactions again                                                |
| `press.changed`        | `key`                                         | `PressStore`, when what a press in a chat does starts, prints, ends or is taken back | The line of that button reads how it goes |
| `pull.changed`         | `of`, `state`                                 | `PullLooks`, when a PR that a chat shows or an agent waits for differs from the last look at it: every 30 seconds at first, less often the longer it stays the same, and not at all once it is merged or closed | What a chat shows of it is read again, and `Waits` tells the agents who waited |
| `wait.changed`         | `key`                                         | `WaitStore`, when an agent starts to wait for something, and when that is over | The row that waits says so |
| `usage.changed`        | `key`                                         | the server, when the usage the mod posts differs from the last it held                                                                                              | The plan block and the context meter read again                                       |
| `conversation.rewound` | `key`                                         | `Rewind.rewind`, after it cut the transcript                                                                                                                        | An open conversation reloads from zero                                                |
| `claude.changed`       | `installed`, `latest`, `isUpdating`, `output`, `isNew`, `isAutomatic`, `behind`, `agreed`, `restarting`, `failed` | the server, when the installed or newest version changes, for each line `claude update` prints, and as agents restart on a new one                                                    | Settings, the foot of the sidebar, the config screen and the Chief of Staff's count                                         |
| `claude.updated`       | `isAsked`, `isOk`, `words`                               | the server, when `claude update` ends                                                                                                                               | A toast with Claude Code's own words, where the user pressed Update                                                  |
| `setup.changed`        | `kind`, `reason` when it failed or the sign-in was refused, `method` while one waits in the browser | the server, when it starts installing Claude Code, when that ends, and when Claude Code comes to this Mac or goes from it | The Project Lead asks for what is missing before the folders, and Waits for you gains or loses its row |
| `relay.sent`           | `from`, `to`, `text`, `slug`                  | `sendToInbox`, for every message whose caller names the conversation sending it                                                                                     | A channel lists the ones between two of its members as DMs                            |
| `channel.changed`      | `slug`, `raised`, `latest`, `said`, `raiser`  | the channel, for every post, reach and system line                                                                                                                  | The channel reads itself again, and the tree counts its raised posts                  |
| `channel.raised`       | `slug`, `title`, `post`, `from`, `text`       | a post with `@user`                                                                                                                                                 | Notifies you the way an escalation does                                               |
| `helper.changed`       | `id`                                          | `HelperStore.put`, when a little one starts, is done, goes home or hears from you                                        | The cards, the room and the sidebar read the little ones again                                     |
| `notices.changed`      |                                               | the asks store, whenever a row opens, closes or changes                                                                             | The Project Lead's count and chat read their asks again, in every window                         |
| `session.spawned`      | `key`, `by`                                   | `Spawns.record`, when Sidecar or `sidecar relay --new` starts a conversation                                                                                            | The channel's join line names the spawner                                             |

A producer in the server calls `publish({ topic, data })` from `server/db/events.ts`. A component consumes with
`useEvents().on("artifact.created", ({ data, key }) => …)`, typed by topic and dropped with the
component's scope. `useKeyReads("background.changed", read)` reads what the server holds of a conversation when it is first asked
for and again when an event names it. Every stream the app opens takes a host name of its own under the page's, such as
`stream-1a2b3c4d.sidecar.localhost` on the same port, because Chrome gives one host six connections and a stream holds
one for good, so a page's document, a frame or a picture would otherwise wait behind the streams of its windows. Outside
the app, `/api/events/stream` is plain server-sent events: each message is
named after its topic and its id is the offset to resume from, `?topic=` narrows it, and `?since=` or a
`Last-Event-ID` header replays from an offset where a new connection starts at the end.

Three looks in `server/utils/event/news` make the events of what no single place writes. `server/plugins/news.ts` watches the folders
Claude Code and the agents write to (`Watched.under`), and any write there, a turn, or an event that can move a list wakes the
look at that list half a second later. It reads the list, compares it with the last one and publishes only what differs, and once a
minute it looks by itself.

Two more in the same folder tell of what one window has open. `FolderNews` watches a conversation's folder from the first time Git
or Files reads it until a minute after the last window with that chat closed (`SIDECAR_NEWS_GRACE_MS`), a worktree's shared git
folder with it, and asks git which of the written files it ignores before it publishes. `TranscriptNews` hears every transcript
and publishes for the chats a window has open. Neither reads what changed: the event names the conversation, and a pane reads it only
while it is on view, through `useShownReads({ key, read, topics })`.

`OutputNews` waits for one write to the output Run just read, and that event has Run read it again, which waits for the next.
`ProgramNews` watches the folders a `claude` command can be in, and wakes the look for Claude Code and the restarts on a new one.

Work of the server's own that has to run when something moved is an `EventSweep`: it runs when an event of its `topics` lands, once
for a burst of them, never twice at a time, and once a minute besides, for what reached the disk unheard. A crashed agent writes
nothing, so `Follows.notice` looks at the agents' processes four times a second and tells the rest through `conversation.changed`.

Inside the server every row an agent adds reaches `LiveTurns.heard.on("turned", ({ key, path, turns, cursor }) => …)` from
`server/utils/conversation/turn/live.ts`, fed by the mod's posts to `POST /api/sessions/<key>/live`. The rows are read into
the chat's turns once, so the chat stream, the turn bus, link adoption and the newest line of the list hear the same turns,
and a `turn_duration` entry arrives as an `end` turn that settles the reply. `written` carries the reply as far as it is
written, and `missed` says only the transcript has some of the rows, so whoever keeps something reads it again.
The chat stream lets the messages of a burst in one by one, each once the one before it could be read: 25 ms for each of
its characters (`SIDECAR_MESSAGE_CHARACTER_MS`), and between 1.5 and 3 seconds (`SIDECAR_MESSAGE_APART_MS`,
`SIDECAR_MESSAGE_LONGEST_MS`). They come closer when many wait, so none shows more than 7 seconds after it was sent
(`SIDECAR_MESSAGE_TRAIL_MS`), and all at once when the user writes back. What came after a waiting message waits
behind it, the reply being written included, and the stream says so with `behind`. The agent waits for none of it.

The same stream carries `state`, which is what runs in the background, its cost and its tokens, whole each time.
`TurnStates.follow` sends it when the chat opens and again whenever one of them moved, so none of it is an event in the
database.

Whether a turn is open comes from the mod, which posts each main-loop `turn.start` and
`turn.complete`, and each compaction's start and end, to `POST /api/sessions/<key>/running` in `shared/utils/conversation/busy.ts`'s
`Edges`, so a row Sidecar appends, a note, a `/clear` or a `/fork` never opens one, and a `/compact` shows its own
`compacting` flag from its real start to its real end. Where the login passes over the mod's word on a compaction, the
plain `PreCompact` hook opens that flag for a `/compact`, and its end or the next row the conversation keeps closes it. A /clear moves the key with no `session.start`, so the server
carries the mod's word to the new key. A row then only says a question is open: an open AskUserQuestion is
a call with no result, which reads like any tool still running, so the mod tells the server it
waits on you, and that marks the conversation asking. Each flip is
published as `conversation.changed`, and `GET /api/sessions/busy` returns the conversations with a turn open,
which the app reads each time its event stream opens. A turn the mod opened before the server restarted was posted to
the last server, so at start the server reopens the turn of every live process whose mod has posted and whose own
status in `~/.claude/sessions` is busy or waiting, timed at that status, and the mod's next edge settles it. A turn
that ends also publishes `conversation.unseen` ahead of that change, and `GET /api/sessions/unseen` returns the
conversations whose last turn nobody opened, each with its end time. `POST /api/sessions/<key>/seen` with the
`endedAt` the window saw clears that turn and no newer one, so a click that races a turn ending leaves its dot.
