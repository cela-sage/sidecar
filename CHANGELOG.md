# Changelog

Versions are the number in `package.json`, which `.claude-plugin/plugin.json` carries too. That
number is not only bookkeeping: the plugin's copy names the directory a marketplace install unpacks
into, so bumping it is what makes an update land somewhere new rather than on top of the old copy.

Nobody bumps it by hand. Every push to `main` runs `tools/version.ts`, which reads the commits and the
titles of the merged pull requests since the number last changed and takes the biggest bump among them:

| Commit                                                          | Bump                         |
| --------------------------------------------------------------- | ---------------------------- |
| Breaking: a `!` after the type, or a `BREAKING CHANGE:` footer  | minor before 1.0, then major |
| `feat`                                                          | minor                        |
| `fix`, `perf`, `revert`, `refactor`, `build`, `chore(deps)`     | patch                        |
| `docs`, `test`, `ci`, `style`, any other `chore`                | none                         |

It writes the new number into both files and the entry for it into this one, and commits them as
`chore(release): X.Y.Z`.

Nobody writes an entry by hand either. Each pull request in a release gets one line from its title,
with a link to it, and a commit pushed straight to `main` gets one from its subject: a `feat` under
Added, a `fix` under Fixed, any other type in the table under Changed. A title with no type goes where
the pull request's own commits put it.

This project is pre-1.0, so a minor bump carries new contracts and behaviour, and a patch bump
carries fixes. Nothing here is stable enough to promise otherwise yet.

## 0.403.0

### Added

- Agents handle tickets, relays, search, waits, projects and memory with tools of their own, and each role gets only what is its to use ([#204](../../pull/204))

## 0.402.0

### Added

- Agents show you whatever they hand over, a design, a document or a finding too, and not only code that works ([#203](../../pull/203))

## 0.401.0

### Added

- A decision comes back once its reason is gone, and "remind me Friday" texts you on Friday ([#202](../../pull/202))

## 0.400.0

### Added

- Agents talk to you like a colleague, ask why when you gave no reason, and remember it ([#200](../../pull/200))

## 0.399.0

### Added

- Agents show you that finished work works, with a picture or a log, before they ask to merge ([#199](../../pull/199))

## 0.398.0

### Added

- Search finds decisions, with what was asked and why, and tickets by what they mean ([#198](../../pull/198))

## 0.397.1

### Fixed

- A GitHub PR beside the chat no longer goes gray, and a page that crashes says so ([#201](../../pull/201))

## 0.397.0

### Added

- An agent that is handed a job tells you in one line what it will do, and names who takes it only once it has looked ([#197](../../pull/197))

## 0.396.3

### Fixed

- Notifications show Sidecar's new icon after an update, and long ones end at a whole word ([#196](../../pull/196))

## 0.396.2

### Fixed

- The narrow sidebar stays open while the pointer is on it, and Settings can be pressed ([#195](../../pull/195))

## 0.396.1

### Fixed

- Open Full Disk Access when macOS keeps Chrome's cookies from Sidecar, from Settings too ([#191](../../pull/191))

## 0.396.0

### Added

- Agents answer once, in the message, and pass an ask on right away instead of reading into it first ([#190](../../pull/190))

## 0.395.1

### Fixed

- Your plan's limits are read again when you open their menu or come back to Sidecar, and every three minutes in between ([#189](../../pull/189))

## 0.395.0

### Added

- An agent past its soft cap, 300k for most, finishes its turn and then compacts, and only the hard cap at 400k cuts into a turn ([#188](../../pull/188))

## 0.394.2

### Fixed

- The model, the effort and the mode stay under the prompt after a project lead's first message ([#186](../../pull/186))

## 0.394.1

### Fixed

- Agents that are running take every new rule after an update, how to text you included ([#187](../../pull/187))

## 0.394.0

### Added

- A Project Lead gives a long job, such as a review of a PR, to Sprout and stays free to answer, and Chief of Staff can read every project's rules ([#185](../../pull/185))

## 0.393.1

### Fixed

- A widget an agent draws fills its bubble instead of sitting on a grey card inside it ([#184](../../pull/184))

## 0.393.0

### Added

- The prompt shows bold, lists, quotes, links, code and names as you type, with a bar over selected words ([#183](../../pull/183))

## 0.392.0

### Added

- Chief of Staff splits each project the way that fits it, says why, and one press shows another way ([#182](../../pull/182))

## 0.391.0

### Added

- A bubble holds only words, and a table, a drawing, longer code or a picture has a bubble of its own ([#181](../../pull/181))

## 0.390.0

### Added

- What agents draw works: a button runs a script and warns you first, a PR stays live, and the agent hears every press ([#180](../../pull/180))

## 0.389.1

### Fixed

- Signing in with Chrome's cookies says what stopped it, and opens the setting or the page that helps ([#178](../../pull/178))

## 0.389.0

### Added

- A Project Lead's leaves take a step toward green, its bubbles show in light, and a black and white logo stays black and white ([#179](../../pull/179))

## 0.388.0

### Fixed

- The wrap-up question names only who is still working, and folds once nobody is ([#176](../../pull/176))

## 0.387.0

### Added

- Moving a team writes both leads' rules and the team's again, and leaves the ones you edited ([#177](../../pull/177))

## 0.386.0

### Added

- Agents text you less, Chief of Staff asks for what auto mode stops, and a pinging dot shows who is running ([#175](../../pull/175))

## 0.385.0

### Added

- Agents draw on their own where a picture is faster to read than words ([#168](../../pull/168))

## 0.384.0

### Added

- Every bubble shows its time and your ticks, tickets and files get bubbles of their own, and the answer you press becomes your message ([#172](../../pull/172))

## 0.383.0

### Added

- Sidecar installs into your own Applications folder when macOS refuses the main one ([#171](../../pull/171))

## 0.382.0

### Added

- A small fix you ask for goes from the Project Lead straight to one builder ([#174](../../pull/174))

### Fixed

- Sidecar no longer trusts the compromised eMudhra certificates, on Electron 44.13.3 ([#173](../../pull/173))

## 0.381.0

### Added

- Chief of Staff writes in whole sentences until you pick how your agents text ([#169](../../pull/169))

## 0.380.0

### Added

- Attach a recording of any size, and it plays under your message ([#170](../../pull/170))

## 0.379.0

### Added

- A new project's leads wake together in a second or two, and every agent starts 3 seconds sooner ([#166](../../pull/166))

## 0.378.1

### Fixed

- Every team on the chart stays above the prompt, and a long list of them scrolls ([#164](../../pull/164))

## 0.378.0

### Fixed

- `sidecar uninstall` takes seconds, lists only work you would lose, and shows what it waits on ([#165](../../pull/165))

## 0.377.0

### Added

- Sidecar shows only its agents and leaves the Claude Code sessions you start yourself alone ([#167](../../pull/167))

## 0.376.0

### Added

- Open in Terminal, in an agent's menu, opens its session under the chat ([#163](../../pull/163))

## 0.375.2

### Fixed

- The Move in screen writes in whole sentences ([#162](../../pull/162))

## 0.375.1

### Fixed

- A download that came back damaged is tried again after five minutes, and tests watch the update ([#159](../../pull/159))

## 0.375.0

### Added

- ⌘Q closes all of Sidecar when nothing needs it, and opening it starts it again ([#157](../../pull/157))

## 0.374.0

### Added

- `sidecar uninstall` removes Sidecar from the Mac, or everything but the app for a fresh start ([#156](../../pull/156))

## 0.373.1

### Fixed

- A checkout's background server keeps starting after Sidecar moves to another Applications folder ([#154](../../pull/154))

## 0.373.0

### Added

- Press ⌘K again and Chief of Staff has the whole window, with all your projects beside the chat ([#151](../../pull/151))

## 0.372.0

### Added

- Sidecar moves itself into Applications when you open it from the disk, so there is nothing to drag ([#153](../../pull/153))

### Changed

- Hear an updated Claude Code, a saved file and a waiting agent as it happens, and look for updates when the Mac wakes ([#152](../../pull/152))

## 0.371.1

### Fixed

- A note or an edit on a page that can't be saved says why in plain words ([#150](../../pull/150))

## 0.371.0

### Added

- `pnpm check` refuses a file header, a comment on a field and a long comment ([#149](../../pull/149))

## 0.370.2

### Fixed

- Messages an agent sends all at once come in at a pace you can read, and all at once when you write back ([#145](../../pull/145))

## 0.370.1

### Changed

- A comment stays only where it says why, in one line ([#148](../../pull/148))

## 0.370.0

### Fixed

- Chief of Staff knows who leads each project, and can give a lead another name or another way of texting ([#146](../../pull/146))

## 0.369.1

### Fixed

- `/usage` keeps off the edges of Chief of Staff's panel, and a bar at 0% shows ([#147](../../pull/147))

## 0.369.0

### Added

- When you lose the network, Chief of Staff tells you once who stopped, and has them go on when it's back ([#144](../../pull/144))

## 0.368.0

### Added

- Chief of Staff offers to wrap up before your plan runs out, and agents can resume by themselves ([#143](../../pull/143))

## 0.367.1

### Changed

- ⌘K opens Chief of Staff without a lag, from the first press on ([#142](../../pull/142))

## 0.367.0

### Added

- The menu of your plan draws how each limit filled up, with your plan and its email on top ([#135](../../pull/135))

## 0.366.0

### Added

- Chief of Staff introduces a new project's lead in the logo's color, and your setup talk stays with Chief of Staff under ⌘K ([#141](../../pull/141))

## 0.365.0

### Added

- A question a team can't settle wakes your Project Lead by itself, who answers it or brings it to you ([#140](../../pull/140))

## 0.364.0

### Added

- Chief of Staff texts you first when Sidecar needs you, in the window and on the Mac ([#139](../../pull/139))
- Fewer roles and checks: no Solution Lead, QA only when asked, and a team's question comes to you from the Project Lead ([#138](../../pull/138))

## 0.363.0

### Added

- What your agents ask macOS comes from Sidecar, whichever app started Claude Code first ([#136](../../pull/136))

## 0.362.0

### Added

- ⌘K brings one Chief of Staff over all your projects, who changes your settings, a project or its color when you ask ([#137](../../pull/137))

## 0.361.0

### Added

- Every Domain Lead is a plant that does what its job does, such as a mushroom for Product and a cactus for Engineering ([#130](../../pull/130))

## 0.360.0

### Added

- Keep the Mac awake, a switch in Settings that stops your Mac from sleeping while Sidecar is open ([#133](../../pull/133))

## 0.359.2

### Fixed

- MacOS names Sidecar, with a reason, when Sidecar needs something, and `Sidecar.app.new` no longer shows in Raycast ([#131](../../pull/131))
- The menu of your plan opens and closes without its words breaking or showing twice ([#129](../../pull/129))

## 0.359.1

### Fixed

- Let Add a folder fill the menu row width

## 0.359.0

### Added

- `pnpm backup` keeps a copy of your projects, agents and chats, and `pnpm restore` puts it back ([#132](../../pull/132))

## 0.358.0

### Added

- Launch Electron with hot reload and verified hello on `pnpm dev`

## 0.357.0

### Added

- Every project has a Project Lead with its own name, in the color of the project's logo ([#123](../../pull/123))

## 0.356.0

### Added

- The bottom edge shows the limits or the spending your account really has, and a press opens the rest as a menu ([#128](../../pull/128))

## 0.355.0

### Added

- Terminal and Run stand on the window's bottom edge, and each opens a panel with its own tabs ([#121](../../pull/121))

## 0.354.0

### Added

- Chief of Staff asks where a project's folder went when it is renamed, moved or deleted ([#127](../../pull/127))

## 0.353.0

### Added

- A removed team or domain leaves the sidebar at once and is named when it is gone ([#125](../../pull/125))

## 0.352.0

### Added

- Chief of Staff texts you first when Sidecar notices something, and your Mac tells you ([#126](../../pull/126))

## 0.351.0

### Added

- Removing a domain takes its teams and their agents with it, on one Touch ID ([#124](../../pull/124))

## 0.350.0

### Added

- Removing a project plays the first run backwards, and removed agents run up the sidebar to their lead ([#122](../../pull/122))

## 0.349.0

### Added

- Settings cover the whole window, since they are yours and no project's, and say which version of Sidecar runs ([#115](../../pull/115))

## 0.348.0

### Added

- An agent attaches a command to its message and you run it right there, so no terminal opens inside a chat ([#118](../../pull/118))

## 0.347.0

### Added

- Touch ID opens as soon as an agent asks to remove something, and a missed one waits with Try again and Dismiss ([#114](../../pull/114))

## 0.346.1

### Changed

- `tools/shoot` holds only what takes the README's pictures, and the push script that no hook ran is gone ([#120](../../pull/120))

## 0.346.0

### Changed

- An agent's to-do list is its own, so Sidecar no longer shows it, and a team's lead hands each builder its task ([#119](../../pull/119))

## 0.345.0

### Added

- Comments on a `.md` are kept in Sidecar's database, like every other page's ([#117](../../pull/117))

## 0.344.0

### Added

- An open Git, Files, History, `/tasks` or `/workflows` shows a change within about a second and asks nothing in between ([#113](../../pull/113))
- The window is told what changed instead of asking the server up to 104 times a minute ([#110](../../pull/110))

## 0.343.0

### Added

- The terminal follows the light and dark theme in Ink's colours, where it was a black box ([#116](../../pull/116))

## 0.342.1

### Changed

- A document's page is a third of its size, and the code that nothing used is gone ([#111](../../pull/111))

### Fixed

- A comment on an HTML page is saved without the Mode plugin, which Sidecar no longer uses ([#109](../../pull/109))

## 0.342.0

### Added

- An agent restarts or takes its next ticket the moment it is free, and Chief of Staff says when a restart did not work ([#108](../../pull/108))

## 0.341.0

### Added

- Sidecar asks before it copies your Chrome cookies, on the first page that wants a sign-in or from Settings ([#107](../../pull/107))

## 0.340.0

### Added

- Sidecar and Claude Code each update by themselves, and Chief of Staff asks for the restarts ([#103](../../pull/103))

### Fixed

- Permission cards, rules and reminders to answer you work on Team and Enterprise logins ([#106](../../pull/106))

## 0.339.0

### Added

- Quitting shows each agent as it stops, and asks in one line ([#105](../../pull/105))

## 0.338.1

### Fixed

- A test copy opened with `pnpm try` keeps its log to itself, and the log names the right version of Sidecar ([#101](../../pull/101))

## 0.338.0

### Added

- Agents raise a question to you with `@user` in place of `@boss` ([#104](../../pull/104))

## 0.337.0

### Added

- Tickets, messages between agents and page comments text like every other chat, with the same motion ([#100](../../pull/100))

## 0.336.0

### Added

- Installing Claude Code shows the command it runs, what it downloads, from where and how much is in, signing in asks whether to use your plan or an API key, and opening Sidecar shows no glimpse of the window behind ([#98](../../pull/98))

## 0.335.0

### Added

- Chief of Staff asks you once whether to keep or throw away a change a finished ticket left behind, and a question in a chat is now just its buttons ([#96](../../pull/96))

## 0.334.0

### Added

- What an agent is doing and the steps of a ticket grow out of their line in place, and fold back into it ([#97](../../pull/97))

## 0.333.0

### Added

- A long post in a channel shows whole, with no More or Less to press ([#95](../../pull/95))

## 0.332.0

### Added

- Messages and reactions grow out of their own corner like in iMessage, and the ones an agent sends all at once come in one by one ([#91](../../pull/91))

## 0.331.0

### Added

- Agents ask with answers you press, the songs and pictures they send play and pack together, and every card that waits for you says who gets it ([#92](../../pull/92))

## 0.330.0

### Added

- Menus and lists grow out of the button you press, and floats, labels, keys and counts look the same everywhere ([#94](../../pull/94))

## 0.329.0

### Added

- Selecting words in a chat opens a reply bar over them, which follows as you scroll and puts your reply in the prompt with ↵ ([#87](../../pull/87))

## 0.328.0

### Added

- What an agent draws in a chat looks like Sidecar, and its main part wears that agent's colour ([#93](../../pull/93))

## 0.327.0

### Added

- While you set a project up, Chief of Staff reads your code, runs commands, finds its picture, even in a video, and changes a lead's face ([#85](../../pull/85))

## 0.326.0

### Added

- Sprout draws every lead before a new project opens, and a sleeping agent's eyes are shut everywhere ([#89](../../pull/89))

## 0.325.0

### Added

- A long message in a chat or on a ticket shows whole, with no More or Less to press ([#90](../../pull/90))

## 0.324.0

### Added

- Your reaction reaches the agent right away, and it decides whether to answer, react back or do nothing ([#86](../../pull/86))

## 0.323.2

### Changed

- A domain's stores are one call such as `$project()`, what was repeated has one place, and the first file you drop into an empty chat shows ([#88](../../pull/88))

## 0.323.1

### Fixed

- Every page keeps its tags' brackets whole, and a channel's domain no longer sticks to its name ([#83](../../pull/83))

## 0.323.0

### Added

- New project takes the whole window, and the project's name has its own line under the window buttons ([#84](../../pull/84))

## 0.322.1

### Changed

- Sidecar's longest files are split by what they do, and closing the window during a sign-in no longer throws ([#81](../../pull/81))

## 0.322.0

### Added

- A lead is one piece with its job, so no two look the same ([#82](../../pull/82))

## 0.321.1

### Fixed

- The log no longer reports a command Sidecar ended itself, or a script that already stopped ([#80](../../pull/80))

## 0.321.0

### Added

- Every agent is in colour, a domain shares one, its lead wears the job, and Chief of Staff changes them in its chat ([#79](../../pull/79))

## 0.320.0

### Added

- Chief of Staff installs Claude Code and signs you in when the Mac doesn't have it, and Waits for you says when it's gone ([#70](../../pull/70))

## 0.319.1

### Changed

- One standard way for git, server calls, settings, times and amounts, so they read and work the same everywhere ([#71](../../pull/71))

## 0.319.0

### Added

- The folded sidebar shows bigger faces, with even gaps around the window buttons ([#78](../../pull/78))

## 0.318.0

### Added

- Agents compact at their limit even inside a long turn, and a builder remembers what it built when a ticket comes back ([#73](../../pull/73))

## 0.317.0

### Added

- Chief of Staff asks once about the files of agents asleep for two weeks, an agent's scripts stop when its task is ticked, and one whose conversation is gone starts fresh ([#74](../../pull/74))

## 0.316.0

### Added

- Domains, teams and Individual Contributors drag into the order you want ([#76](../../pull/76))

## 0.315.0

### Added

- Sidecar keeps the last 7 days of what went wrong on your Mac, with none of your words ([#66](../../pull/66))

## 0.314.0

### Added

- Chief of Staff's little ones are called Sprout, with their job beside the name ([#72](../../pull/72))

## 0.313.0

### Added

- Agents post, react and read in their channels with two tools, `post` and `channel`, in place of a shell command ([#68](../../pull/68))

## 0.312.0

### Added

- Chief of Staff answers faster at medium effort, leads turn their builders up or down, and a level you pick survives a clear ([#69](../../pull/69))

## 0.311.2

### Fixed

- Stop all and quit puts every agent to sleep, where Sidecar's server refused it ([#62](../../pull/62))

## 0.311.1

### Fixed

- An agent's last message ends on its answer, with no offer of more help ([#65](../../pull/65))

## 0.311.0

### Added

- What waits for you stands over Chief of Staff's chat, each question with its own answers ([#64](../../pull/64))

## 0.310.2

### Fixed

- Sidecar starts its server again by itself, and a little one says when it still works, waits or went home ([#63](../../pull/63))

## 0.310.1

### Changed

- Chat bubbles, reactions and the pulse of waiting text come from Ink and look the same ([#61](../../pull/61))

## 0.310.0

### Added

- Chief of Staff's little ones show the moment they start, wait for you with "Send home", and what you write always goes to Chief of Staff ([#60](../../pull/60))

## 0.309.0

### Added

- Agents reach every folder of their project, and a git worktree goes away once its job is over ([#58](../../pull/58))

## 0.308.3

### Changed

- Remove `open`, `terminal`, `react`, `stamp`, `task kind` and `task bug`, and plain `sidecar` prints the commands ([#59](../../pull/59))

## 0.308.2

### Changed

- Remove the commands only agents on an older mod called ([#56](../../pull/56))

## 0.308.1

### Fixed

- Typing no longer freezes while questions wait for you, however many old conversations you have ([#57](../../pull/57))

## 0.308.0

### Added

- Agents answer you first: a changed rule comes along with your message, and Chief of Staff says hello before it checks anything ([#53](../../pull/53))

### Changed

- One shared helper for ids, short commit names, file names and waits, and es-toolkit for sums, sorts and groups ([#55](../../pull/55))

## 0.307.0

### Added

- What an agent attaches sits inside its message, not under it as one more bubble ([#54](../../pull/54))

## 0.306.2

### Fixed

- Code in Files, Review and History shows in Geist Mono, like the rest of Sidecar ([#52](../../pull/52))

## 0.306.1

### Fixed

- An edit goes through on any page, such as a list or a table with no closing tags ([#51](../../pull/51))

## 0.306.0

### Added

- Context, changed files, `/usage` and `/status` open inside the prompt, and the `/` list starts with what you used last ([#49](../../pull/49))

### Fixed

- Comments never cover a page's text or each other ([#48](../../pull/48))

## 0.305.1

### Fixed

- File history works in the downloaded app ([#46](../../pull/46))

## 0.305.0

### Added

- The little Chief of Staff has a leaf on its head, so you don't mix up the two ([#47](../../pull/47))

## 0.304.0

### Changed

- Every call to Sidecar's server goes through one api ([#45](../../pull/45))

## 0.303.3

### Changed

- Unused code out, es-toolkit in, repeated logic in shared modules ([#32](../../pull/32))

## 0.303.2

### Changed

- Pull requests stop conflicting, with the changelog and the mod's number written for them ([#43](../../pull/43))

## 0.303.0


### Added

- **Chief of Staff splits off a little one for a long job**, so it goes on answering you. The little one works in its own thread of Chief of Staff's room, where you can write to it, and goes home once you have seen the result. Only its messages and files stay, and writing in the thread again starts a new one from them.
- **You can give a little one a job yourself**, by writing it in Chief of Staff's room.

### Fixed

- **The mode under the prompt opens its list again.** Pressing it showed nothing, because the list was drawn outside the space made for it.
- A channel's row in the sidebar shows its newest message and its dot as they come, where it waited for a reload.

## 0.302.1

### Fixed

- **The `/reload-plugins` lines Sidecar runs by itself are gone from the chat.** It has each agent load its new version after an update. One you type still shows.

## 0.302.0

### Changed

- **An agent answers you while it works.** What you wrote to a busy agent waited until everything it was doing was over. Now it reads you as soon as the step it is on is done, answers, and carries on with what you changed. The second tick says it has read you. Channels and tickets work the same way.

## 0.301.1

### Fixed

- **Claude Code loads Sidecar's mod again.** In 0.300.0 and 0.301.0 a new or reloaded agent ran without it, so it couldn't text you or hear you from Sidecar.

## 0.301.0

### Added

- **Review what an agent changed, from the prompt.** Under the prompt stand the branch or the worktree the agent works in, and the lines it changed that you haven't kept. Press the lines and its files open above the prompt, with Undo and Keep on each and for all of them, and Review goes through them one by one beside the chat, down to a single change. An undone file waits with Put back until the agent's next turn, and `⌘Z` steps back.

### Changed

- **Undo takes back only that agent's lines**, where Reject put the whole file back and took everyone's later lines with it. When two agents changed the same lines you see who, and choose. Work that is already committed is undone with a new commit, so the history stays as it was, and while the agent works Keep and Undo wait.
- Changes lists its files over the prompt, in place of a folder tree, with Undo and Keep in place of Reject and Approve.
- The permission mode sits under the prompt, where it was in the `+` menu, and the branch there in place of Details.

### Fixed

- Changes keeps the files of a worktree that is gone out of the list, where each one read as deleted.

## 0.300.0

### Added

- **What fills the context, part by part.** Press the ring under the prompt, or type `/context`: a panel opens above the prompt with the percent, the tokens and a coloured bar of eight parts, from the system prompt to the conversation. View report shows which rules, skills, MCP servers and messages take the most.

### Changed

- **The model and the effort sit under the prompt**, at the right, beside a ring of how full the context is. Press the model, or type `/model`, and the list opens inside the prompt with every level in view.

### Fixed

- While a question waits in Chief of Staff's chat, `/` opens the commands and runs them there, and the model and the ring stay under the prompt. Other words still answer the question.
- `/model` in the list of commands reads "Switch model", where it could name a model the agent wasn't on.
- What `/usage`, `/cost`, `/stats`, `/status`, `/memory`, `/skills` and `/release-notes` answer shows in the open chat at once, where it waited until you opened the chat again.

## 0.299.1

### Fixed

- **A reminder to answer you stays out of the chat.** An agent that is told to answer you before it stops no longer shows that reminder as your own words, with its reaction on it and its answer sent twice.

## 0.299.0

### Changed

- **An agent texts one short thought at a time.** The next thought is the next message, and it opens with what you most want to know, so that it works again comes before what broke it. Agents that are running load this by themselves the next time they are idle.

## 0.298.0

### Changed

- **The light theme is a grey room.** The window is grey instead of almost white, and messages, search and the prompt are its light part. Text is near black, and the colours of code and of a diff are a step stronger, so everything still reads.
- **Chief of Staff has a pale face in the light theme**, with dark eyes and a thin edge, where it was a black square. The dark theme keeps its look.

## 0.297.0

### Added

- **A team changes right where it stands on the chart.** Press its name to type another one, press the x to take it out, or drag it to another lead.
- **The talk that sets a project up comes along into the app.** Chief of Staff's chat starts with what you two said on the way, and "and we're live" is said once, by the same bubble.
- **A new project starts with its own icon.** The favicon, app icon or logo in your folders is there when you reach the name. With none, or when it's unsure which one is yours, Chief of Staff picks one as before.
- **What Chief of Staff suggests comes from your folders.** It used to offer "Add marketing" on every project. Each suggestion now rests on something that was read, comes with its teams, and leaves once the chart covers it.
- **"Use our favicon" finds it in your folders.** With none there, Chief of Staff gives you a Choose an image button.
- **You see an icon being drawn, line by line**, after Chief of Staff says what it draws. The shapes are big and few, so it still reads at the size of a sidebar row, and Keep it and Try again are buttons.
- **Chief of Staff answers for real in `pnpm try`**, on your login, reading your folders and running nothing. A branch opens with its own test tools.

### Changed

- **A lead you press shows all five voices at once**, close over their face with the others beside them, and "Sounds good" closes them. "Set everyone as Cheeky" picks it for all of them at once, and a voice you describe gets a place of its own under the five, with a name such as Flirty.
- **A team goes above or below the others when you drag it**, they make room for it, and the sidebar keeps that order.
- **The opening ends one thing at a time.** The organization stands whole for a moment and flows back into Chief of Staff, then the whole sentence lifts into place, where everything used to happen in one second.
- **The icon list opens under the project's name**, with Use your own image always in reach and only the picked icon lit.
- Starting over starts the chat over, and what you change by hand on the chart gets no line in it.
- **The sidebar keeps the order of the chart.** Domains and teams stood by name, so the leads crossed on their way in. The project's icon stands next to its name too.

### Fixed

- Your first message to Chief of Staff lands in the chat without the name and the face dropping out for a moment.

## 0.296.0

### Added

- **Your Mac tells you when it's done or needs you.** With another app in front, finished work, questions and tickets ready for your sign-off ring, with the agent's name and what they said, and a click opens the right place. It rings with the window closed too. Everything else waits in the sidebar with its dot. **Mac notifications** in Settings turns them off.

### Fixed

- **A new window opens where you left off.** It went to Chief of Staff's, even when you left a ticket, the board or another chat.
- The sidebar says "Sent a file" when an agent answers with only that, where it kept showing your own message.

## 0.295.1

### Changed

- **An agent that wakes up gets a rule that changed while it slept.** Its project's, domain's or team's rule reached it again only after a `/clear` or a `/compact`.
- **An agent that starts while Sidecar is down still gets its rules**, with the first prompt after Sidecar is back.

## 0.295.0

### Added

- **Agents text you.** An agent sends you messages when it has something to say, each one a bubble, with a picture, a file, a thread, a ticket, an agent or a link under its words.
- **The line under a chat says what the agent is doing**, such as "Checking how the labels are placed" or "Editing labels.ts". Press it for everything the agent did, now or once it is done.
- **An agent can react to your message with several emojis at once.**
- **You never write into silence.** Whatever you write, in a chat, a channel or on a ticket, gets a message or a reaction back before the agent's turn can end.

### Changed

- **A chat holds only what was said.** What an agent writes to itself, its thinking and its steps stay behind that one line, which reads "Worked for 2 min" when the turn is over.

## 0.294.1

### Changed

- **An agent's edits, turns and prompts reach Sidecar straight from the mod.** Each one started a program first, twice for every edit, so an agent now waits less around each edit and each prompt. Agents that are running load the new mod by themselves the next time they are idle.

## 0.294.0

### Changed

- **Your plan's limits stay current while nobody is texting.** With Sidecar on screen they are read again every five minutes, so what another computer or a cloud session uses shows too. Reading them uses none of them.

## 0.293.0

### Added

- **Your plan's limits are back along the bottom of the window**, the 5-hour one beside the weekly one. Hover one for when it resets, and when it runs out if you go on at this pace.

### Changed

- **The window runs edge to edge.** The sidebar lies on the window itself, one shade darker, and the chat stands beside it up to the edges, with no band around them. A page beside a chat is split off by one thin line.
- The last row of the sidebar fades at the window's edge, where it was cut through.

### Fixed

- A question you answered stays away once your answer is sent, and when somebody answered first, Chief of Staff says yours wasn't sent.
- A press that fails says what failed and why in one sentence, where it could start in the middle of one.

## 0.292.0

### Added

- **An agent can offer the answers.** A post to you can carry them, `--options "Friday" --options "Monday"`, and you press one instead of writing it.

### Changed

- **What needs you comes one question at a time.** Chief of Staff's chat asks the next one after your answer, each in the colour and the words of who asks, with its answers as buttons. You have 4 seconds to undo one, and `/skip` leaves it for later. What is finished is one line of faces.
- **Every row in the sidebar is the same height**, with who it is and the last thing said there. The role codes, the counts and the coloured marks are gone, one dot says something is new, and an agent that sleeps closes its eyes.
- **A chat with an agent is the two of you.** What a channel or another agent says to them is one quiet line you can open, and one press under an answer opens the rest of it and how it went.
- **An agent's menu speaks plainly.** Start fresh, Restart, Put to sleep, Let go, and Details for the branch, the cost and the context. Rename gives the agent a new name, and it keeps its face.
- **What an agent made opens as one page with one name.** Press the name for everything else they made, their changes, files, history and git. The sidebar shrinks to faces beside it, so the chat keeps its room, and the pane slides open instead of jumping.
- **A ticket is a chat that starts with its page.** The page is the first thing in it, whoever has the ticket talks to you under it, and what they ask has its answers in the same bubble: Start, Sign it off, Send it back. A long page shows its start, and Read it all opens the rest beside the talk.
- **A channel reads at a glance.** A long post shows its start with More under it, and what an agent asks you there has its answers in the post. Who fell asleep or woke up shows on their face and takes no line.

### Fixed

- A diagram no longer shows its code while it draws, and it fits the page it is in.
- A page with dark text and no background of its own reads in the dark theme, and a page's last line is never cut.

## 0.291.2

### Fixed

- **Setting up a project reads the folder you gave, and only that one.** A folder inside a repository brought the whole repository's history with it. It now brings its own commits, and when it has no README, what lies in it.
- **"yes" answers what Chief of Staff just asked.** It counted as "Love it" and moved you on. The buttons over the prompt answer the question too.
- **What you take off the chart leaves the leads' words too.** Their notes, rules and texts are written again without it, and when a lead has no team left, Chief of Staff asks whether to drop them.
- **An answer stays up until the next one comes**, where the first lines of the step came back for a second.
- **Everything Chief of Staff texts is one size, and a bubble is as wide as its words.** What you text stands clear of the chart and of the prompt.
- **A folder's name shows in full**, and so does each line about what was found in it.

## 0.291.0

### Changed

- **A page in a chat opens beside it.** Press a ticket, a plan or any page an agent sends and it opens on the right, next to what they said about it, instead of over the whole window.
- **React sits with the other icons.** Press it and the five emojis take the icons' place beside the message.
- **The plan says who is on what.** "Iris is labelling the steep valleys", under the team's name and how much is done.
- **A message from Sidecar shows over the prompt**, not in the window's corner, and a link an agent writes no longer raises one.
- **Check for an update answers on its own button.**
- **You see what an agent does as it does it.** Its thoughts, its answer word by word and each step it takes show in the chat the moment they happen in Claude Code, where the chat used to wait for the whole reply to be over. Lists, tables, code and diagrams draw while they are written with no half-typed marks in between, and a card shows once it is complete. An agent that is already running picks this up by itself once it is idle.

### Fixed

- A ticket in a chat reads in dark. It was near white on white.
- The icons of a wide message no longer stand on the message above it, and the same goes for a narrow chat.
- A note you write on a selection opens under the message, not over it, and names the agent it goes to.
- An agent has the same face in the sidebar, at the top of the chat and in the prompt, asleep in all three when they sleep.
- A channel opens on its posts, and a page on its first words, instead of an empty screen.
- Every colour changes together when you switch theme.
- **A message you send while an agent works no longer says it was dropped.** Sidecar knows from Claude Code itself that the message arrived, so your words stay sent and the agent reads them at its next step.
- **Code in an answer no longer stops at its first letters** while the answer is being written.

## 0.290.0

### Changed

- **Opus takes more time to think while you set up a project.** It reads your folders, answers you as Chief of Staff and writes what each lead texts at medium effort, where it ran on low.

## 0.289.0

### Changed

- **Opus does everything while you set up a project.** It reads your folders, answers you as Chief of Staff and writes what each lead texts, where Haiku and Sonnet did.

## 0.288.0

### Added

- **You pick how each lead texts, before they start.** Every lead texts you one line about your project, already in a voice that suits them. Press one to read the same line in all five, Real one, Hype, No fluff, Nerdy and Cheeky, or say how you want it in the prompt. They keep that voice in every chat after.
- **What you texted a lead to change stands in green in their rules** until you keep it or drop it.
- **`pnpm try 17` opens a pull request as a second Sidecar beside yours.** It takes a branch too, and `--chats` fills it with a made-up project. It has its own window and data, agents in it only look awake, and quitting the window stops it.

### Changed

- **Setting up a project is a chat with Chief of Staff.** They text what each step is about, over the prompt, and you press a reply or write your own. Enter sends the first reply and Esc goes one step back. The titles, the steps bar and Continue are gone.
- **Domains and teams are one screen.** The leads come out of Chief of Staff's ink, their teams drop from them, and one Love it takes both. Ask for a change in the prompt, or right-click a lead or a team.
- **Pressing a lead brings them up alone with their rules**, as the same lines you click and type in everywhere else.
- **Your project opens by itself once everyone is up.** The sidebar slides in, each face flies to its row, and you land in Chief of Staff's chat, which goes on from the last thing you said.

## 0.287.0

### Added

- **React to what an agent says.** Point at a message for 👍 ❤️ 😂 🔥 👀. On a question, your 👍 is the answer and goes by itself a moment later. On anything else the agent sees it with your next text.
- **Agents react to you**, with `sidecar react <emoji>` on your newest message.
- **Reply to one message.** It stands above your words in the prompt and in the bubble you send, and pressing it there goes back to the original.

### Changed

- **An agent sleeps and wakes.** Put to sleep and Wake up take the place of Take offline and Resume, and an agent that isn't running is Asleep.

### Fixed

- Sending while you read further up brings the chat down to your message.

## 0.286.0

### Added

- **The sidebar shows the last message of every chat, and when it came.** Each agent's row carries their face, their name, the last thing said in that chat and its time. Settings turns the last messages off.
- **Settings is a screen of its own, on ⌘, and at the top of the sidebar.** It holds the name agents call you, the theme (now with Auto, which follows the Mac), last messages in the sidebar, how much of an agent's work the chat shows, the week's usage, the Claude Code version and Put everyone to sleep. It takes the place of the More menu.
- **Two ticks on your message say the agent has read it.** One tick means Sidecar has it.
- **A message in a channel or on a ticket reaches someone without an @.** In a channel it is the lead, or whoever spoke last in the thread, and on a ticket the lead of its team. The prompt's face says who before you send.
- **# in a prompt points at a team**, beside @ for someone and ! for a ticket, and + lists the three in words.

### Changed

- **Sidecar opens straight into a chat**, the one you left or Chief of Staff's.
- **⌘K turns the one prompt at the foot to Chief of Staff, on every screen.** Its answer stands above the prompt where you asked, and Esc gives the prompt back.
- **What needs you is the newest message in Chief of Staff's chat**: a line for each question, plan, permission and ticket to sign off, answered there or opened where it was asked.
- **A channel is made of threads.** Every post is a card with the faces and the last reply under it, and opens its thread on the right, where the prompt answers. A page opened from a thread takes the right and the thread slides left, so there are never more than two panes, and Esc goes back one step at a time.
- **The board has four columns, Next, Doing, Needs you and Done.** + or N files a ticket from one line, and its lead starts writing it up. Tickets, in a channel's More menu, shows that team's or domain's alone.
- **A ticket opens as its thread.** What was said, what moved it and its description read in one place, the presses that move it stand over the prompt, and team, priority, testers and Delete are in its More menu. Delete has an Undo.
- **The @, #, !, / and + lists open inside the prompt**, which grows to hold them.
- **Rules are lines you click and type in, on a screen of their own.** A lead says what they take care of, what they leave to whom, and their rules. Lines save as they change, undo takes them back, and Chief of Staff changes them when you ask in the prompt there.
- **A chat with an agent is made of bubbles.** The agent's take a light tint of the agent's own colour and yours stay graphite. A short answer lands as one bubble per paragraph, a long one shows its first part with More under it, and How under an answer opens the work behind it. While an agent works, one line at the foot says what they are doing and opens to the whole log. What a turn took and cost shows on hovering the time.
- **The window is a sidebar and one panel.** The title bar, the two side rails and the status bar are gone. The project's menu, at the top of the sidebar, holds Run and Terminal, and Chief of Staff and the Board are the sidebar's first rows. ⌘[ and ⌘] still go back and forward.
- **What an agent made opens beside the chat as one pane with four tabs**, Made, Changes, Files and History, from the button in the chat's head. The plan of a turn, a team or a domain opens from there too.
- **The prompt shows the face of who hears you**, and its text is a size bigger.
- **With little room, the sidebar keeps only the faces** and opens over the chat while the pointer or the keyboard is in it.
- **A name, a channel or a ticket in a message opens on a press**, with no card on hover.

### Removed

- The waiting screen, Chief of Staff's side panel, the ⌘K panel, the cards over the window and hiding them, the channel's tabs and members panel, the ticket's tabs and full page, and the rules' list of layers with its own question field.

### Fixed

- Pressing where you already are in the sidebar closes Settings.
- The last screen's error and Try again no longer stay on screen after Open in the first run.

## 0.285.0

### Changed

- **The dark theme is raised charcoal, in place of black and white.** The frame, the panels and the cards each stand a step lighter than the one behind, and text is off-white, so a full screen is no longer black. The window behind the page and the app's icon take the same shades. The light theme and the agents' colours stay as they are.

## 0.284.0

### Added

- **Chief of Staff answers on every step of a new project.** A question gets an answer above the prompt, and an ask such as "I miss marketing and sales" changes the chart one domain at a time, with one Undo for all of it. It says it is thinking while it does, and it reads what your folders hold.
- **A new project is named, tagged and drawn for you.** Chief of Staff proposes the name people use for the product, a short tag and a fitting icon for the project and each domain, and the icon picker is a grid of the icons that say what something is about.
- **Chief of Staff draws icons in Ink's style.** Ask for "a cat for the project" on any step, or search the icon picker for something Ink does not have, and it is drawn line by line and kept everywhere the project or domain shows. Afterwards `sidecar project draw <key> "<what it shows>"` and `sidecar domain draw` do the same.
- **Onboarding is one continuous motion from the first folder to the open project.** The first run plays folders melting into Chief of Staff, its leads and their teams, then hands its last frame to the first screen. A new Reading step fills each folder as Claude reads it and drops it into Chief of Staff, whose leads pour out on Domains. The cards become Teams, their faces make the project's mark on Name, and on Create the mark pours into Chief of Staff and each lead comes online. Open then grows the button into the prompt, parts the panel into the sidebar and the conversation, and sends each lead to its row. It runs on Ink's liquid engine and `Space`, nothing pressed makes a film faster, a step you come back to is still, and reduced motion shows each finished screen. Until the first project opens it takes the whole window.
- **Domains and teams are added, removed, renamed, merged and moved on the chart.** The plus opens into the next card, named in place. Its lead comes down from Chief of Staff, who writes its rule, and a rule you type in is yours. The x, the menu, a drag or an ask such as "merge App into Product" changes the chart, and Undo or ⌘Z takes it back.
- **A rule opens in place and answers the prompt.** The chart becomes a strip above the editor, on Domains and Teams alike. What you ask of an open rule comes back as a diff with one Accept, scrolled to its first change, and Done keeps it. A long rule scrolls in its editor alone while the card around it holds still, and one past 9,500 characters says so under the editor.
- **The prompt under every step does what it says.** On Folders it finds a folder beside the ones already there, on Reading it leaves one out, on Domains and Teams a plain change runs at once and any other ask is thought about, and on Name it offers another name or icon.

### Changed

- **A lead keeps the name and face its card showed.** Each domain's lead is named on Domains, and `POST /api/spawn` takes that `name`, so the one you met on the chart is the one that starts.
- **Sidecar opens dark.** The light theme stays where you chose it.
- **The domains come first and their rules after.** Claude draws the chart alone, so it is up sooner, every domain has at least one team, and each card shows its rules being written.
- **A reload keeps the step you were on.** It went back to Folders.

### Fixed

- **The plane icon reads as a plane.** Ink's `plane` is redrawn from above, with round corners.
- **No rule stops a project from being made.** Create refused a rule that lists what a domain owns under the label or under a heading, which is how Claude often writes it. Any of those is read, and what a rule leaves out comes from the chart.
- **Motion that script times runs at its real length in the installed app.** The build shortens `600ms` to `.6s`, which was read as less than a millisecond, so a rule, a card or a row that folds away vanished instead.
- **A reading that stops says why.** It said that no folder could be read, and not that Claude Code was signed out or out of quota.
- **A lead that does not start is said once, with its reason.** Create's last screen says each lead that has not started and why, with one Try again for all of them, and the project opens all the same. Chief of Staff's first status names them, where it said every lead was online and nothing waited on you.
- **A project whose icon is one of Ink's is created with it.** The create call refused the icon, so the project was not made.
- **Two domains no longer end up with a team of the same name.** A team's channel is its name, so the second one only failed on Create. The chart now refuses it where you type it and says which domain has it, and a proposal skips it.
- **Long names and many domains or teams fit.** Names shrink, move under the face and then shorten, a long list of teams scrolls, and a long ask grows the prompt up to its limit.

## 0.280.1

### Fixed

- **A channel post of yours draws as a channel note again.** Since 0.280.0 a post of yours reaches the agent as your own prompt, and the chat drew it as a message you typed, with the agent's reply hints in it. The mod now keeps that prompt as two blocks, the post then its hints, a shape no message you type takes, so the chat draws it as a note, and the agent still reads the hints. What you send from Sidecar otherwise draws as yours whatever its words say, so a widget's prompt an agent wrote never draws as a channel's note.

## 0.280.0

### Changed

- **What you send from Sidecar counts as yours in auto mode.** Your words reached a conversation as a peer message, which auto mode reads as another session's, so it refused asks of yours, such as cleaning up a worktree, that it would run if you typed them at the terminal. When Sidecar's server confirms that its page sent a message, the mod now submits your words as your own prompt with `asUser`, and auto mode weighs them as it weighs your terminal. A message you send during a turn waits for that turn to end and then starts its own, because auto mode trusts such a prompt only when it starts a turn, so the agent reads it after its current turn, and Stop lets it in at once. A relay, an agent's note, a socket write and a copied `Origin` stay peer messages.

## 0.279.0

### Changed

- **`pnpm release` shows each upload's share, speed and time left, and folds the build's output.** Every step is one line, and the build's and the landing repo's install output scroll in a six-line window that collapses to one line with the time it took, printing in full only when a step fails. The disk image uploads to Cloudflare and to GitHub with a live bar of the share sent, the megabytes, the speed over the last few seconds and the time left. A broken connection or a 5xx tries the file again, up to three tries, and the line of each failed try says what broke, where it used to say only `fetch failed`. The GitHub release stays a draft until `Sidecar.dmg` is up, and a release whose upload fails is removed.

## 0.278.1

### Fixed

- **Only Sidecar's own page starts a Chief of Staff, seats an Individual Contributor from the Desk or clears a conversation.** `POST /api/assistant` started a Chief of Staff whose first prompt read as your typed words for any local process that copied the page's `Origin`, the way `/api/spawn` did before it was gated. It now takes the page's token like spawn, and so do `POST` and `DELETE /api/tasks/:slug/lead`, which seat a conversation and hand it its role, and `POST /api/sessions/:key/clear` and `/unclear`, which move a conversation to a fresh session and back. A call without the token gets 403.

## 0.278.0

### Changed

- **Edit project and Onboard again leave the app, and Chief of Staff makes those changes.** A project's menu, in the sidebar and the title bar, now holds "Change <project>", which brings that project to the front and opens the quick prompt addressed to its Chief of Staff with "Change <project>: " typed, and "Remove project". A project's Chief of Staff may now open, rename and mark its domains, and `sidecar project rename|tag|icon|image|folder` change the project itself, besides the team, rule and `sidecar project onboard --told` verbs it already had. It changes only its own project and relays an ask about another to that project's Chief of Staff. Folders are still added from the project's menu too.
- **A project is removed through one Chief of Staff ask, with one Touch ID, and its folders stay.** `sidecar project remove <key> --reason "<why>"` files an owner ask like a team or domain dismissal. Once you approve it, every open lane of the project is archived, every domain is dismissed, every conversation seated in it stops, the one that asked last, its lanes and rules go to Sidecar's trash, and the project leaves the config, so its folders can be onboarded again under the same name. Only Chief of Staff, or you, can file it.
- **Onboarding runs Folders, Domains, Teams, Name, Create.** Each step opens on one large title, with Ink's Steps above it. The proposal now proposes teams under each domain for a new project, shown as rows on the Teams step that you rename, leave out or add. A domain's rule and the project's rule open in place under their card, with no Rules step. On Domains and Teams, Chief of Staff's composer is docked under the column, and what you ask re-runs the proposal from what you left, changing only what you asked and keeping the domain rules you typed and the icons you picked. Create shows Chief of Staff, then each lead starting, with Retry on one that fails, and the project's short code is labelled Tag.
- **A rule is never a draft.** Every rule onboarding writes, the project's, each domain's and each team's, loads into its agents at once, as does one `sidecar project onboard` writes for a level that has none. The Draft chips, the accept bands and Use all leave the rule views, and `sidecar rule --draft` becomes `--from-folders`, which writes a project rule that has none. `node tools/migrations/confirm-rules.ts` confirms the rules an earlier version left marked as drafts, and `--dry` lists them first.

## 0.277.3

### Fixed

- **A raise you hide leaves Blocking an agent and every count.** A hidden raise stayed in the door's list as a short row with Open post, and in the door's, Your room's and the title bar's counts, so the list kept everything you had already chosen to ignore. It now stays only on its channel thread, where an answer still reaches the agent that raised it. Other hidden cards keep their short rows.

## 0.277.2

### Fixed

- **The board lists only tickets that live in the artifacts folder.** A stamped file a conversation linked from anywhere else, such as a throwaway server's own folder, showed as a card that could not move and repeated a real ticket's id. A ticket is now a stamped page in `~/.claude/sidecar/artifacts/`, for the board, ticket links, the nav and the notices alike.

## 0.277.1

### Changed

- **A changed house rule or role file reaches an agent as one line on its next prompt.** Sidecar no longer sends the full text as a message of its own, which gave every live agent a turn per edit. A `UserPromptSubmit` hook runs `sidecar claude plugin note`, which prints one line per changed file with the file's absolute path, such as "Sidecar's house rule changed since your copy. Read <path> before you answer." Several edits before a prompt make one line, and the copy counts as held only once the hook has printed the line. A new conversation still takes the full rule at SessionStart.

## 0.277.0

### Fixed

- **Only Sidecar's signed app speaks as you, so a curl that copies the page's `Origin` no longer does.** The app's main process says hello once per launch with `POST /api/desktop/hello`, and the server asks `lsof` which process holds that connection and `codesign` whether it is `local.sidecar.desktop`, signed by team `WHH7D6M363`, which signs Sidecar's releases, and running with the hardened runtime, then hands it a token kept only in memory. An app re-signed ad hoc or under another team is refused. The app adds it as `x-sidecar-desktop` to its own window's top-frame requests and websockets, and every route that answers the page alone demands it beside the `Origin`. Without it a channel post, a reaction or a card's answer gets 403, and words sent to a conversation land framed as another session's. A plain browser tab is refused the same way. After a server restart the stale token gets 401 before anything runs, the app says hello again and the page sends the write once more. Install the new app before restarting the server on this version, because the server refuses an app with no hello.
- **`POST /api/spawn`, `POST /api/sessions/:key/review`, `POST /api/dock/session` and `/shell` answer the page alone.** Before, any process could start a conversation with your words, approve or reject Claude's edits, or open a terminal on a conversation and type a slash command into it with no `Origin` at all, and the terminal's websocket took a copied `Origin` as the page.

## 0.276.3

### Changed

- **A card shows its press while the press runs.** A press whose agent takes a while to take it, such as an ask or a question waiting for its conversation, keeps its label and breathes on the card until it lands, and every other press on the card, its rows and its pickers are off, so a second press sends nothing. A press on a row breathes on that row and leaves the card asked, and a Try again keeps its error line while it runs. It uses Ink's pressing state on `AskCard`, its rows and `QuestionCard`.

## 0.276.2

### Fixed

- **A raise opens on the same words in the channel and the bell.** The channel dropped the boss mention and the handles after it, while the bell dropped only the boss mention, so one raise could open on "@Kaz" in the bell and on the next word in the channel. `Notices.raisedText` now drops the boss mention and every handle beside it, and both cards read through it. `node tools/migrations/raised-text.ts` rewrites the text the bell keeps for raises already stored, with `--dry` to list them first.

## 0.276.1

### Fixed

- **A raise never lowers a seat on Fable.** `Seats` ranked a model among Haiku, Sonnet and Opus only, so a team whose contributors run on Fable or Mythos ranked below Haiku: `relay --new --raised` and `task raise` moved it down to Opus, and a team on Fable xhigh was never told at its start that its seat is raised. Fable and Mythos now share the rank above Opus, so a raise keeps the team's model and takes only the higher effort and line.
- **A seat's role file says what Sidecar does with its context.** The Individual Contributor's file says that Sidecar compacts it past its line, compacts it and takes it offline at its Accountable Lead's tick and clears it when every task on the board is ticked, so what a later task needs goes into the workstream, the channel or a commit first. The Accountable Lead's says that Sidecar clears the team itself at a milestone, so a handover carries what a builder must know. The Accountable Lead's, the Solution Lead's and the QA agent's each say that a turn past the seat's line ends in a compaction. No file names a number, since a line is the seat's, the team's or an allocation's.

## 0.276.0

### Fixed

- **No process running as you can run code inside Sidecar's server or pass as the signed app.** The app ships Node 24.24.0 in `Contents/Helpers/Sidecar Server.app`, signed as `local.sidecar.server` with the hardened runtime, and the LaunchAgent, `pnpm server:start` and the CLI run on it, the server with `--disable-sigusr1`. Before, `kill -USR1` on the server opened a Node inspector on port 9229, past every Touch ID gate. `desktop/build.ts` turns off the app's RunAsNode, NodeOptions and NodeCliInspect fuses, so `ELECTRON_RUN_AS_NODE=1 Sidecar -e '<script>'` starts the app instead of a script that passes the app's code signature. The app grows by about 117 MB. Without the app's Node, `pnpm server:start` and the CLI run on the login shell's `node`, and the CLI takes the one on PATH first. A checkout whose LaunchAgent runs its own server takes `pnpm server:restart` once after the new app is installed, because the old job still names the app's binary.
- **Every piece of the app is signed with the hardened runtime, Developer ID first.** `desktop/signing.ts` signs file by file with `@electron/osx-sign` and a real timestamp, with a Developer ID Application identity when the keychain holds one, else Apple Development, else ad hoc. With Developer ID and the notarytool profile `sidecar-notary`, or the one `SIDECAR_NOTARY_PROFILE` names, `pnpm app:dmg` signs, notarizes and staples the disk image.
- **The app quits at launch when it gets `--remote-debugging-port` or `--remote-debugging-pipe`,** because no fuse covers them and either would let any process drive the window as you.
- **The server listens on both `127.0.0.1` and `[::1]`,** so no other process can take the loopback it left free on Sidecar's port. `server/plugins/loopbacks.ts` opens the one Nitro does not, with the same handler and websocket upgrade, and the app's own calls take `localhost` as the CLI does.

## 0.275.2

### Fixed

- **A card in the Chief of Staff's door presses.** The door drew each answer with no conversation or turn behind it, so its ask, question, route ask and ticket action cards drew a press that sent nothing, with no line on the card and nothing in the console. The door now keeps the turn of each reply it shows and draws it in its conversation, so a card there posts the same press as in the conversation and names its agent.
- **A copy of a card that cannot act says so.** A quoted card, or one drawn where no reply or post stands behind it, answers a press with a line on the card saying to press it where its agent wrote it.

### Added

- **A card in a channel post presses in that post.** A press there names the channel and the post, the server reads the card again from that post by its author and checks the author's seat as it does for a reply, and the record keeps under the author's conversation. A version's reply presses in its own turn too.

## 0.275.1

### Fixed

- **A raise's Yes and No read more of how agents write.** A meaning after `=` or `:` reads, as in "✅ = new repo", a one-word meaning after "to" reads, as in "❌ to hold", and a line that only names the answer, as in "✅ for yes", keeps the line it had. The reader takes the raw post, so a meaning ends at a line break.

### Changed

- **A raise names what ✅ and ❌ do.** `rules/sidecar.md` asks for it, so new raises carry a meaning the cards can show.

## 0.275.0

### Fixed

- **Only words Sidecar itself sent count as yours.** Any process running as you could write to a conversation's inbox with the `[[sidecar]]` marker and `from_plugin: "sidecar-page"`, and the mod took the frame off, read the words as yours during a turn and ran any control in them, such as a `tell`, a config change, a slash command or Retry. The server now notes every delivery it writes, and the mod asks `POST /api/sessions/:key/sent` before it trusts one, which answers once per send. A body with no note keeps Claude Code's "Another Claude session" frame, and a control in it runs nothing.
- **A relay with no sender is no longer your words.** `sidecar relay` and `relay --new` with no conversation, which any agent gets by blanking `CLAUDE_CODE_SESSION_ID`, now open on `Sidecar:`, because the CLI can't tell your terminal from an agent.

## 0.274.3

### Fixed

- **An `@boss` raise shows its whole post, and Yes and No say what the agent said they mean.** The card in the channel, the thread and the bell drew only the post's first sentence, so the question, the evidence and what each answer does were cut. It now draws the whole post, folded after four lines with Read all, and when the post says what ✅ and ❌ mean, in words like "✅ means a new repo" or "A no means we keep it", Yes and No carry those words. A post that names no meaning keeps the line it had. `ChannelRaise` in `app/utils/channel/raise.ts` reads the meanings for both cards.

## 0.274.2

### Changed

- **Sidecar is open source under the MIT License again.** `LICENSE` holds the MIT text with Marco Dong as the copyright holder, and `package.json` says `"license": "MIT"`.

### Fixed

- **The app, the plugin and the release show one number.** `.claude-plugin/plugin.json` had stayed at 0.178.0 while this changelog went on, and the desktop build wrote 0.1.0 into the app. `desktop/build.ts` now reads the number from `plugin.json`, so the app's own `package.json` and its `Info.plist` carry the same one, which is what Finder and the release tag show.

## 0.274.1

### Fixed

- **A message you send while an agent works shows once, where the agent read it.** It waits gray at the end of the chat, captioned queued, and when the transcript writes it, it moves between the tool calls where the turn read it, in full colour. Before, the mod's own rewrite put it in a system reminder with an id that the strip missed, so the whole reminder drew as a second bubble. One matcher now reads every reminder, bare or with an id, keeps only the words of a message typed mid-turn and drops the rest. A message that Claude Code runs as a fresh turn instead takes its full colour when the running turn ends.

## 0.274.0

### Changed

- **An agent does what you asked, as you asked it.** `rules/sidecar.md` now says the user's ask is the spec: an agent does it as asked, may add to it and never gives a smaller, safer or easier version instead, and names a part it cannot do in one sentence, with what blocks it, beside the closest thing.
- **A line an agent adds is about something that is there.** The rule says a line added to a file, rule or page is about something that is there, and what is absent or was removed gets none, since absence is implicit. `CLAUDE.md` carries both for anyone working on this repo, under The ask.
- **Two sentences of the rule moved to the role files of the seats that act on them,** which is where the room came from: a guest's `invite` and `uninvite` to `agents/domain-lead.md`, and the `--finished` report to `agents/individual-contributor.md` and `agents/solution-lead.md`. The rule stays under its 9,500 characters, and `sidecar task` alone still lists every verb.

## 0.273.5

### Fixed

- **Your own message shows only its time, wherever you typed it.** A message typed in your terminal drew "typed in your terminal" with a terminal icon under its bubble, while one typed in Sidecar showed its time only. Both now show the time only, so a mark under a message means someone else wrote it, as the channel block shows.

## 0.273.4

### Fixed

- **An agent reads a quote in the user's message the way the composer writes it.** `rules/sidecar.md` now says that `About your answer at <time>:` then `>` lines quotes the agent's own answer from that time, `About my message at <time>:` quotes the user's earlier message, the text under a quote is the user's note on that part, the text after a `---` line is the rest of the message, and a label line then a fenced block is a piece of a page or file the user attached. The format stays as it was, so Claude's app still draws the `>` lines as quotes. The room came from tighter wording with every meaning kept, and from the Domain Lead's sentence on filing, labels and `judge`, which only that seat acts on and which `agents/domain-lead.md` already carries. "`sidecar task` alone lists every verb" stays for every seat.

## 0.273.3

### Fixed

- **A ticket card whose failure went to its agent shows no press.** It draws one quiet line with the failure mark, "Not done, and" the agent's name "is fixing it", and its time, so a press can no longer send the agent the same message twice. A row whose failure went to its agent draws that line where its button was and leaves the card's press count, a card of rows with nothing left to press collapses to the line with its sent and returned rows under it, and a decision card does the same. The server keeps such a press as returned and refuses a second one. Try again stays only on a failure the agent never heard, such as its conversation not running, and on a press the server did not answer.

## 0.273.2

### Fixed

- **The mod's typecheck no longer depends on which MCP servers the last session had.** Claude Code 2.1.352 writes the built-in tools beside the API when it loads a mod, with a listing of that session's MCP tools, and `pnpm check` took the listing too, so `actOnMcp`'s call by any server's name failed once a session had loaded the checkout with `--plugin-dir`. `tools/mod/types.ts` now lays the API with its built-in tools from one copy, whether they come split or in the skill's single file, and the typecheck reads only those.

## 0.273.1

### Fixed

- **A retry no longer lands any words as the user's.** The mod's Retry control submitted whatever words it carried as the user's own, and any local process could send it, so an agent could make its words count as yours with auto mode. It now submits only the grant wording for a command whose refusal by auto mode its own conversation holds, so a retry with other words does nothing, and Approve on a blocked row works as before.

## 0.273.0

### Added

- **A create card's `in` takes a team as well as a domain.** A team files the ticket in its domain's backlog and gives it to the team in the same press, as `task new` then `team` does, so `::ticket-action{create in="cli"}` files into Engineering for CLI. The card reads "Create this ticket for CLI in Engineering's backlog?", its line under the title links both channels, and the sent line gives the new ticket's id "for CLI in Engineering's backlog". A route ask's row resolves its place the same way, through one resolver. The rule's component list says `in` is a team or a domain.
- **A ticket card's act that fails reaches the agent that proposed it.** The card shows one short line, "Not done, and" the agent's name "is fixing it", and never the raw refusal, while Sidecar sends the proposing conversation a message signed by Sidecar, with the refusal, the domains of the conversation's own project with their teams, QA teams left out, and the card's id to repeat so the corrected card replaces it. When that message cannot reach the agent, the card says why instead. This covers every act of the card and each row of a card of rows.

### Changed

- **A press missing your own input is refused before the act runs.** A decision with no pick or words, or a send back with no note, comes back on the card as before but is not stored as a failed act and does not reach the agent.
- **An ask or a question whose answer cannot reach its agent names the agent**, as "The answer did not reach" the agent by name, "because its conversation isn't running and didn't wake".

## 0.272.0

### Changed

- **Every Sidecar icon is the Chief of Staff, the face the landing page wears.** The Dock and Finder icon, the launcher, the browser tab, the web manifest's icons, the plugin's listing icon and the README logo all come from one master that `tools/icons/face.ts` draws from Ink's avatar spec, at rank chief in its idle pose, so the icon and the live avatar are one face. `tools/icons/module.ts` writes the SVGs, the PNGs and `.claude-plugin/icon.png` on every dev start and build, and `tools/icons/icns.ts` makes the app's icns with `iconutil` when `desktop/build.ts` packages, so `desktop/icon.icns` is no longer tracked and cannot drift. The README's logo takes `sidecar-light.svg`, the same face with ink and canvas swapped, on a light page, where the white tile would vanish.

## 0.271.4

### Fixed

- **The file versions store starts its script again.** The names pass renamed `server/scripts/versions.ts` to `version-writer.ts`, but `server/utils/version/repo.ts` still ran the old name, so no conversation could build, list or restore a file version. `node desktop/build.ts --package` bundles the new name too, so the app packages again.

## 0.271.3

### Fixed

- **A seated conversation's `sidecar` by the checkout's own `bin/sidecar` gets the auto mode allow too**, where only the path the plugin was installed by did, because the plugin can be installed by a symlink to the checkout.

## 0.271.2

### Fixed

- **A press on an agent in the tree opens it from a conversation again.** Ink's `Popover` stopped every click inside a hover card's trigger, and the tree's rows wrap their button around an agent's card, so from a conversation the press never reached the row, while a channel's seats put the press inside the card and still worked. A hover card's trigger now lets the press through, and a press popover keeps it.

## 0.271.1

### Fixed

- **`sidecar open --artifact` with a web address waits on the auto mode classifier again**, because it records a Web artifact for any host and points the live app at it. A slug, a path or a `.html`, `.md` or `.ipynb` name of a local artifact stays allowed.
- `sidecar open --artifact <name>.ipynb` opens the local notebook, where it used to record a Web artifact for `https://<name>.ipynb`.

## 0.271.0

### Changed

- **A seated conversation's own `sidecar` commands no longer wait on the auto mode classifier.** The mod answers `tool.check` for the Bash tool in `hooks/permission/allow.ts`, and allows a line when every part is Sidecar's CLI, bare or by the plugin's `bin/sidecar`, or a `cd`, `cat`, `printf`, `head` or `tail` around it, with no expansion, no command substitution and no write to a file other than `/dev/null`, and the conversation holds a seat with a role. Every other line keeps the verdict beneath, a deny included, and so do `sidecar probe`, `sidecar check`, a `sidecar seat` that moves a conversation and a `sidecar relay --new` with `--cwd`, `--model` or `--effort`. `pnpm check:mod` runs `tools/mod/allow.ts`, a table of lines the allow must pass or refuse.
- **An agent's `sidecar run add` asks the user yes or no** in its channel, or the one `--in` names, showing the name, the folder and the command, and lands on their ✅, because the Run panel starts what it stores. The user's own terminal adds at once.
- The commands a channel note and a move hand an agent say bare `sidecar`, never the CLI's absolute path.

### Fixed

- `sidecar stamp` refuses a slug that names a file outside the artifacts folder, so `../` can no longer rewrite the top of any `.md` on disk.

## 0.270.0

### Changed

- **Every screen draws its parts from Ink.** Menus, popovers, buttons, rows that open, folds, tabs, tags, checkboxes, the composer and the question card are Ink's parts, where the app drew looks of its own, and every pane has the one edge of `ink-pane`. `@cela/design` gains what the app needed for it: the menu parts, `Popover` with its hover card, `ListRow`, `Disclosure`, `Checkbox`, `ErrorLine`, `QuestionOption`, `CutText`, slots on `Composer`, a tip for each tab and a face on the title bar's chip.
- **A failure shows on the thing that failed.** A failed send, save, git action, ticket move or command is a line under its own control, on Ink's error line, and ends on a full stop. A toast stays only where the thing is no longer on screen, and it says where to go next.
- **A team and a domain read by their names.** A ticket, a channel, a notice, a search row and a press card show QA in Product where they showed a slug such as qa-5, and the domain follows the name only where two teams of the project share it.
- **Files, Review and History open from the right rail.** They left the conversation's menu and the More menu.
- **Every board column has one width.** The columns share the room at the same width, with a ticket or with none, and the board scrolls sideways with an edge on the side that has more.
- **⌘R reloads what is in front, and Run's Restart takes ⌘⇧R.**
- **The title bar's project chip shows the project's picture or icon,** where it showed a dot.

### Removed

- **A ticket's workstream page.** A `?task=` link opens the board's ticket view.
- **Archive in a team's menu and Mark read in a post's More menu,** which no row offered in a state where they could act.
- **The emoji button on a domain's row.** A domain's icon changes from its menu.

## 0.269.3

### Changed

- **The product is called Sidecar, with no article, everywhere.** Every toast, refusal, CLI line, prompt and note that said "the sidecar" now says Sidecar, as in "Sidecar could not reach its server" and "Sidecar's review", and so do the README, the house rule, the agents' role files, this changelog and the comments in the code. The Naming section of `CLAUDE.md` now asks for it. The house rule opens on "Sidecar is installed", and a transcript that holds the older opening still counts as holding the rule. The CLI shim in `~/.local/bin` is marked `# written by Sidecar`, and one an older build wrote is still rewritten.

## 0.269.2

### Fixed

- **The open project's acts have a way in again.** The title bar's projects menu shows the open project's name under the list, then Edit project, Add a folder and Onboard again, then New project, where those three opened only from a project row the tree no longer draws.

## 0.269.1

### Fixed

- **Search lists a channel only when its name matches what you typed.** A meaning hit under the floor added a channel row, so a query like qqqzzzxxjj came back with the channels qa and qa-2, whose short titles sat near any word. A channel row now needs a word hit, and meaning keeps finding threads and what an agent knows, with the floor unchanged.

## 0.269.0

### Added

- **`tools/shoot.ts --scroll end` shoots the end of the reader at a normal window.** It scrolls the scroller under the middle of the window until it holds at its end across two reads a second apart, scrolling again when it moves back or grows, and exits 1 with no shot when nothing holds within 20 s, so a shot named end never shows the top.

### Fixed

- **`tools/shoot.ts` no longer saves a framed page blank.** Headless Chrome composited with Skia Graphite on SwiftShader, on the CPU, and under load a sandboxed frame in its own process got no frames, so a tall window often came out as an empty reader. `launchChrome` now composites in software with `--disable-gpu-compositing`, while WebGL still runs on SwiftShader, so `sidecar check` keeps its 3D pages. This corrects 0.268.3, whose line that `tools/shoot.ts` shoots a framed page at its whole length held only for a window tall enough and only when it painted.
- **`tools/shoot.ts` exits once it has shot or refused**, in 5 to 6 s, because the load timeout's timer and Chrome's output pipes no longer keep node alive.

## 0.268.4

### Fixed

- **The tree takes the pointer as soon as it shows.** It drew its rows from the projects and conversations alone, then laid itself out again as the catalogue landed and again as the busy, unseen, raised and stopped marks opened the domains they touch, so rows moved for about a second after a load, and further on a busy server, while a still pointer landed on another row. The tree now shows once every one of those has loaded, laid out in its final place, and nothing in it moves until something arrives.

## 0.268.3

### Fixed

- **`tools/shoot.ts` shoots a framed page at its real width and length.** It starts headless Chrome at scale 2 with `--force-device-scale-factor` and emulates only the size, because a scale emulated over CDP never reaches a sandboxed frame, which runs in its own process, so the page laid out at half its frame on both axes and the shot showed it in the left half and cut after the first screen. The desktop app was never affected, since Electron runs at the screen's real scale.

## 0.268.2

### Fixed

- **`sidecar seat <key>` with a place moves a seat only on the word of whoever owns that place.** A call with no session, which is the user, moves any, a Domain Lead moves one when both the seat it holds and the place sit in its own domain, and a Chief of Staff when both sit in its own project. No conversation moves itself into another role, a conversation with no seat moves none, and the refusal names who may, so an Individual Contributor can no longer make itself a Domain Lead. Reading a seat, with no place given, stays open to anyone.

## 0.268.1

### Changed

- **`sidecar check` runs the page under the policy `/artifact/<slug>` sends itself**, `sandbox allow-scripts allow-forms`, so it no longer adds one of its own through CDP, and its headless Chrome keeps local network checks on, because a page loaded straight from Sidecar reaches it for its own loads. The page still runs with a null origin, and its calls to `/api/cli` and `/api/dock` and its terminal socket are still refused.

## 0.268.0

### Fixed

- **A framed page runs sandboxed with no origin, so its script can no longer act as the user.** The reader, the four ticket views, Files with its paired preview, a stored version and the chat's framed page frame a page with `sandbox="allow-scripts allow-forms"`, and `/artifact/<slug>`, a stored version, a raw page, SVG or XML file and a review original answer with `content-security-policy: frame-ancestors 'self'; sandbox allow-scripts allow-forms`, so a page opened in a window is sandboxed too. Its calls to `/api`, the terminal's socket included, carry a null origin, which the server refuses. A PDF keeps no sandbox, so the browser's viewer still opens it.
- **The reader talks to a framed page by messages only.** The page's agent and the reader speak one protocol on the `sidecar-framed` channel, checked by source and parsed with zod, for picking a comment, a pending edit with Accept and Revert, the theme and zoom, keys such as ⌘K and ⌘⇧K, find and the page's height, and a link or a run asks for a real click inside the page. A stored version loads through `/artifact/<slug>?session=&turn=` instead of `srcdoc`.
- **A Markdown page runs no script.** Its renderer drops `<script>` elements, SVG `<animate>` and `<set>`, every `on*` attribute, `srcdoc`, and a `javascript:` URL in `href`, `src`, `action`, `formaction`, `data` or `xlink:href`, read the way a browser reads it. An `.html` page keeps its scripts, and the `html`, `svg` and `mermaid` fences draw as before.

## 0.267.2

### Fixed

- **No artifact, link or project picture hands a page a file Sidecar keeps for itself.** `POST /api/files/open` refuses such a file with a 403 instead of entering it as an artifact, a conversation's links no longer enter one, an entry made before is no longer listed or served at `/artifact/<slug>`, and `GET /api/projects/face` and a project's picture refuse one too, so a rule, a database, a log or a stored version in `~/.claude/sidecar` reaches no reader page.

## 0.267.1

### Fixed

- **No route hands a page a file Sidecar keeps for itself**, such as the CLI's secret, its database or its logs, even for a conversation whose folder is the home folder. `Sidecar.isPrivate` counts everything in `~/.claude/sidecar` but the artifacts and uploads folders, read through symlinks and letter case, and `FileReach`, which `files/content`, `files/raw`, `files/stat`, a save and a review original all ask, refuses it, and so does git's path guard for a diff, a blame, a stage or a rollback.

## 0.267.0

### Fixed

- **A page on Sidecar's origin can no longer act as the user through the CLI's API.** Every `/api/cli` call carries the secret in `~/.claude/sidecar/cli-secret`, a file only the user reads that the first caller makes and every later one reads, and `server/middleware/cli.ts` refuses a call without it, so a page's call with no session no longer reads as the user. A hook or script that calls `/api/cli` sends it as `x-sidecar-cli`.
- **`sidecar check` opens the page under the chat frame's `allow-scripts` sandbox**, adding the policy itself, so the page runs on an opaque origin whose calls to any `/api` route the server refuses, and its headless Chrome runs with local network checks off so the page's own loads still reach Sidecar.
- The app opens, renames and gives an emoji to a domain through `/api/domains`, so it never calls `/api/cli`, and opening one from the app no longer fails for want of a scope.

## 0.266.10

### Fixed

- A live conversation with no seat no longer acts as the user. Only a call with no session is the user, so such a conversation is refused a team change, archiving or unarchiving, deciding, opening a domain and onboarding, posts as itself, and answers no `@boss` raise.

## 0.266.9

### Fixed

- Only the live server passes the changed house rule to online conversations, so a throwaway server on a copied registry never writes into a real conversation's inbox.

## 0.266.8

### Fixed

- An online conversation takes the house rule through its inbox when `rules/sidecar.md` changed since its copy, at server start and when the file changes, so a lead that stays online for days works by the current rule from its next turn. The same check as a resume, so it lands once.

## 0.266.7

### Fixed

- **The team board, `sidecar task <slug> claim` and a respawn's carry read the task folder Claude Code wrote last.** Claude Code 2.1.347 went back to naming a session's folder by its full id, so a lead who still held old tasks in `session-<key>` saw them on the board, and a claim of a new task said it was gone. They now take whichever of the two folders was written last, and a carry into a session that has no folder yet names it the way the newest folder in `~/.claude/tasks` is named.

## 0.266.6

### Fixed

- A resumed conversation takes the house rule again, framed as changed, when `rules/sidecar.md` changed since its copy, once per change, so an agent started before a change works by the current rule from its next start.

## 0.266.5

### Changed

- **The save check reads one fixture**, `tools/fixtures/text.md`, for text no document holds yet: a bare `::columns`, `::columns` named in the middle of a line, and `CLAUDE.md` ending a heading. Pass 2 also types a word after each document's first heading, one key at a time, and fails when the editor changes what was typed, so a link that autolink adds is caught. The Tests section of Sidecar's `CLAUDE.md` now allows a fixture in `tools/fixtures` only, for the save check alone.

## 0.266.4

### Fixed

- **The team board no longer syncs every team's channel to find who posted `--finished` last.** It read the whole channel for each team with an open owned task, which listed every session and built the members each time. It now folds only the channel's stored posts, which give the same last post per agent under the same key after a clear or respawn, so each read of `/api/boards` builds no members.

## 0.266.3

### Fixed

- **A restart no longer reads every team's board once per board event.** The boards store waits for the read in flight and reads once more after it, so a burst of `board.changed` costs two reads of `/api/boards` instead of one per event.

## 0.266.2

### Fixed

- **The server no longer holds a third of a core while agents run.** The stopped list read every registry file again for each of about 120 jobs, on every turn change, twice. It now checks every job against one read of the registry, the jobs and the moves, and the moves are read once and kept, so a lookup no longer parses the whole stream.
- **The dispatch, QA and landing sweeps read only the seated conversations**, every conversation the full list knows that has a seat, online or not, so an offline lead or QA agent is still the one woken. The worktree tidy reads only the live ones, since it asks only who is online.
- **Search starts 30 s after the server does**, or `SIDECAR_SEARCH_DELAY_MS`, so its sync, model load and first embeds no longer share the first session list and the app's reconnect after a restart. Word search answers from the kept index meanwhile.

## 0.266.1

### Fixed

- **Opening a document never writes it.** Since 0.254.0 every open fired an update and ran a save, `CLAUDE.md` or `README.md` in a block was rewritten as a link to `http://CLAUDE.md` with no edit, and ⌘Z right after opening took the whole file out of the editor. A document now opens, and reloads after a change on disk, as a fresh editor state through `EditorSource.show` in `app/utils/editor/show.ts`, so no plugin runs over it, no update fires and undo starts at the file.
- **A typed word links only where Markdown reads a link**, `http` or `https`, `www.` or an email, so a file name such as `CLAUDE.md` stays text.
- The save check moves to `node tools/editor/save.ts`, and pass 1 now opens each document in a headless editor with the editor's own extensions and plugins, saves and undoes with no edit, and fails on an update, a byte change or an undo that changes the document.

## 0.266.0

### Added

- **Cards and inline components are real blocks in a document.** The ticket, agent, brief, file list, terminal, timeline and tool cards, and an ask, open as one block that holds its comark and draws through the chat's own renderer under the drawings' bar, so a document and a reply draw the same thing. Its source shows behind the eye, a double click or the caret, and an ask draws but does nothing outside a conversation. A diff fence with `file=` draws as DiffBlock. The tag and the state draw as the chat's Tag and StatePill, and badge, key and command are marks you type in place, so a paragraph holding them is a real paragraph. All of them are in the slash menu, and its Ticket and Agent previews draw a sample card.
- **Each registry entry carries an example**, the text an agent writes for it, which the slash preview reads. The save check builds one document from the examples at run time and fails when one opens as source, so a block is covered the day its entry lands.

### Changed

- `tools/fixtures` is gone, since Sidecar keeps no fixtures, and the examples hold no real ticket or person.

## 0.265.1

### Fixed

- **A Web artifact stays visible, dimmed, under the sign-in sheet.** The webview was hidden while an OAuth popup was open, because a webview used to draw over the page's own layers. Electron 44 draws the sheet's scrim and header over it, so the page now shows dimmed under the scrim instead of going flat grey, and a click on the scrim still closes the sheet without reaching the page.

## 0.265.0

### Added

- **A replaced card draws as one quiet line.** An ask, a question, a route ask or a ticket action that a later card with the same id replaced draws Ink's replaced state, Replaced by the card below with the time it was replaced, and no press. A card of rows keeps the rows that were pressed, with their sent lines, under that line. A card already pressed keeps its sent line, and a card whose earlier version was sent says An earlier version was sent with its time above its press.

### Fixed

- **A press acts on the card it is made on.** A card reads its number and its reply reactively, so when a reply is parsed again after the seats load and a route ask stops reading as text, the cards after it take their new numbers instead of drawing and pressing another card's. Until the seats load every card is inert.

## 0.264.5

### Fixed

- **A brief puts a timed line under Prepared.** `- 15:40 Rina: the design round` after `- Decide: Route the editor ticket` went under Decide with a count of 2. A timed line now goes under Prepared, whatever section sits above it, and a section named twice gathers in one place.
- **A file list shows each file's counts.** A line takes its added and removed counts after the path, as `~ app/components/prose.vue +9 -31`, and the rule asks agents to write them. A list written with no counts no longer shows +0 -0 in its header.

## 0.264.4

### Fixed

- **The turn you are reading stays in place when an older page goes in.** Each row was keyed by its place in the loaded turns, so every older page changed every key and the whole conversation drew again. The browser lost the row it holds the view on and kept the distance from the top instead, so the turn moved down by the full height of the new page. A row is keyed by its time and its place among turns of that time now, so it keeps its element and stays where it was.

## 0.264.3

### Fixed

- **A toned callout in a ticket description no longer turns its whole body red.** The callout kept its tone on `data-tone`, which the description editor colours whole, since 0.263.0. It keeps it on `data-callout` now, so only the mark takes the tone.
- **A toned word takes its colour on the document page**, as it does in a ticket description: error red, success green, info and accent secondary, and warning stays ink.

## 0.264.2

### Fixed

- **A `::columns` written with bare blocks opens as columns.** The editor read only the `:::column` form, so columns written the way the chat's `columns.vue` reads them, one block per column, opened as a source block. Each bare block is now a column, and the columns write back bare while every column holds one block, with `:::column` once a column holds two. One column, or more than three, stays a source block.
- `tools/document-save.ts` always runs `tools/fixtures` beside the artifacts folder, a ticket with tone words, both columns forms, `::columns` named mid-line, an image and a toned callout, and exits 1 when a fixture block opens as source.

## 0.264.1

### Fixed

- **A conversation opens on its newest page without the Worked rows of the pages it has not loaded.** While a page before is still unloaded, the Worked rows and shell runs older than the first loaded turn wait for their own page, so each goes in above with that page instead of under a wall of rows at the top. Once the start is reached, every row shows as before.

## 0.264.0

### Added

- **An ask takes an id, and a later card with the same id replaces it.** Each of the four asks takes an `id` of 4 to 8 lowercase letters and digits, which never shows, and two cards of one conversation with the same id are one ask, even when the kind changes. A press on a card that a later card replaced is refused with a line that says so, and nothing acts. A card with no id cannot be replaced. `GET /api/presses` answers `versions` beside `records`, with when each replaced card was replaced and when an earlier version of a card was sent, and a reply that brings a card with an id publishes `press.changed`, so an open page reads them again. The component list in `rules/sidecar.md` tells agents to give every ask a new random id and the same id on the card that corrects it.

## 0.263.0

### Added

- **A callout block.** A `::callout`, with or without a `tone`, opens as the board's callout, a raised box with the alert mark, where the tone colours the mark: error red, success green with a check, warning ink, info and accent secondary. Turn into and the slash menu offer Callout, which wraps the line and saves as `::callout` over it, and an edit inside one writes back only its own lines with its tone. A tone the registry doesn't list keeps the block as source, and a tone has no picker yet, so a callout keeps the tone it was written with.

## 0.262.0

### Added

- **A toggle block.** A `<details>` fold with its `<summary>`, or a `::toggle{title}`, opens as one toggle, folded by default, with a chevron and a title you type in. It writes back in the form it came in, so an HTML fold stays HTML, and Turn into and the slash menu offer Toggle. A toggle's title is plain text, so turning a line with a code span or bold into a toggle drops those marks from the title.
- **Gutter handles.** A hovered block shows an add handle, which opens the slash menu on a new line under it, and a drag handle that moves the block, which saves as that block moved with its bytes.

### Fixed

- **A placeholder written like a tag reads as text.** `<name>`, `<slug>` or `<their name>` in a paragraph, a list or a quote shows and saves as typed, so a block holding one is no longer a raw source block. A real HTML tag still keeps its block as source.
- A `::name` block that no node reads whole, such as a `::columns` of one column, stays one source block instead of breaking into paragraphs.
- `tools/document-save.ts` also edits every toggle's body and title, a word beside every placeholder, and moves one block two places down in each document.

## 0.261.0

### Added

- **A slash menu lists the registry as a catalog.** `/` on an empty line of a document or a ticket description opens the components by group, Text, Cards and Drawings, with a preview of the hovered row beside the menu, and Enter inserts it. The asks are not in it, and a component the editor has no block for yet inserts as its source. Typing filters the list.
- **A selection toolbar with Turn into.** Selected text gets one bar: Turn into, bold, italic, strike, code, link and Comment. Turn into lists Text, three headings, both lists, To-do, Quote and Code with a check on the current one and a preview of the hovered one, and it keeps the text and its marks. Comment and ⌘⇧K open the same note, so the old comment chip is gone. A selected card, drawing or divider wears Ink's focus ring and gets the bar with Comment alone.
- Both menus open above the caret when there is no room below, fade in on Ink's instant motion token, and close with Esc before Esc finishes writing a description. Every change they make goes through one `EditorCommand` in `app/utils/editor/commands.ts` and saves through the patch save.

## 0.260.0

### Changed

- **A conversation opens on its newest page.** The chat asks for `?page=newest` and listens to the live stream from the offset that page ends on, so a 260 MB transcript opens on 0.85 MB instead of the whole conversation. Scrolling within 800 px of the top loads the page before, measured again after each page so it stops once the top is out of reach, and the turn being read stays in place. Once no older page is left, the top says the conversation starts there. A rewind or a switch starts again from the newest page, while the history panel and `/copy` still read the whole conversation.

## 0.259.0

### Added

- **The conversation read answers in pages.** `GET /api/sessions/:key/conversation?page=newest` answers the last ten exchanges with `before`, the cursor of the page older than them, and the offset the live stream goes on from, and `?before=<cursor>` answers that older page with its own `before`, absent at the start. A page always starts on a prompt, and the server reads back from the end of the transcript only as far as the page reaches, so the newest page of a 260 MB transcript is 0.85 MB instead of 13 MB. A call with neither answers the whole conversation as before.

## 0.258.1

### Fixed

- **The server no longer lags after a restart while many agents run.** The transcript index is walked once and kept current by the transcripts folder's watch, so a lookup by key, such as the folder of each blocked row the asks sweep checks every 3 seconds, no longer walks every project folder and stats every transcript. A conversation's title is found by searching back from the end of its transcript, and each transcript's identity and title stay in the database, so the first session list after a restart reads again only the transcripts that changed. A session list reads an agent's meta and tail again only once its files change, and the blocked list reads the registry once rather than once per row.
- **The turn costs of a long conversation no longer fold its whole transcript again on every read.** They kept the transcript's size from the first time they looked it up, so once it grew past that they started again from byte 0.

## 0.258.0

### Changed

- **The door and Your room count what needs you in the open project.** Every notice card now carries its project, found from its ticket or from its conversation's seat or folder. The door's head count, its cards, its sign-offs and its empty greeting take only the open project's, and Your room's count is that same number, with none at zero, in place of the Chief of Staff online, which its mark already shows. A card no one project owns, such as a login, counts in every project. The title bar's count still covers every project.

## 0.257.0

### Changed

- **Your room follows the project in the title bar.** It opens that project's Chief of Staff, and its mark and its count are that one's. In a project with no Chief of Staff yet it opens the door, whose first message starts one. The bell still counts what needs you across every project.

## 0.256.1

### Changed

- **The quick prompt names whose Chief of Staff it reaches.** Its bottom bar reads "To Cela's Chief of Staff, in your room" with the project in the title bar, and it sends through the door, so ⌘K reaches that project's Chief of Staff.

## 0.256.0

### Changed

- **The door follows the project in the title bar.** It keeps only the Chief of Staff seated on that project, and its thread holds that project's exchanges only, so picking another project shows that project's thread with no reload. Its head says Chief of Staff and the project's name, and its greetings and its failures name that project's Chief of Staff. A project with no Chief of Staff yet shows an empty door, and its first message posts the project's key to `POST /api/assistant`, which starts one seated there. A draft stays when the project changes, since the head names who gets it.

## 0.255.0

### Changed

- **One Chief of Staff per project.** `POST /api/assistant` takes the open project's key, or the configured home's with none, and wakes the Chief of Staff seated on that project, so each project's context and memory stay apart. A project with none starts one on its first message, seated on that project in its folder, and no other project's starts. The one seated on meta today stays meta's, with its memory. `sidecar brief` reads each channel from where its own project's Chief of Staff last read it, and marks it read only for that one.
- **A Chief of Staff sees its own project only.** Its brief holds its project's card and the unassigned tickets, its rule layer is its project's card, and its route ask offers only its project's domains, teams and agents as places. `sidecar brief` from a terminal, or from any other agent, still prints every project.
- **A Chief of Staff acts in its own project.** `team`, `domain dismiss`, `agent dismiss` and `agent tier` take its project from its seat, and naming another with `--project` is refused with the reason, as a Domain Lead's already is.
- **The prompts call the EA seat Chief of Staff.** Its role file opens on Chief of Staff, says once that its seat is written EA and that it is its project's Chief of Staff, and no longer says there is one of it. The house rule and the Domain Lead's role file say Chief of Staff where they said the Assistant. The seat's code `EA`, the file `executive-assistant.md` and `--agent executive-assistant` stay.
- **Sidecar calls the EA seat Chief of Staff too.** Refusals, CLI help, the name a channel read shows for it, the member list, the quick prompt, the run widget, Quit's warning, the README and ARCHITECTURE say Chief of Staff where they said the Assistant.

## 0.254.1

### Fixed

- **A probe's agent leaves nothing on the real team.** Its turns and the messages it was told landed in the history of every workstream its seat worked on, so a later agent could read a throwaway's words there. A conversation a probe started now writes nothing into any workstream's history.
- **The probe sweep takes the seat row of every key the agent sat at.** A respawn moves the conversation without writing its seat again, so the row stayed under the key before the respawn, and the sweep dropped only the latest key's row. Unsitting now drops the row under each key the conversation held.

## 0.254.0

### Changed

- **A document opens in the block editor.** A live `.md` artifact opens in `app/components/editor/document.vue` in place of the read-only page, so you edit it where you read it, and a save writes back only the blocks you changed, keeping the stamp, the `rv:seed` block and every untouched byte. A past version or a diff keeps today's view. A change on disk reloads the editor when it holds no unsaved edit, and the next save merges it when it does. The editor opens at the top, takes no focus from the composer, and the bar above it fades while you type and comes back when the pointer moves. The page takes InkDocBlocks' type and spacing, so headings are smaller than the old house style, and the title is the first editable block.
- **Tables and to-dos are real blocks.** A table draws through Ink's Table in both the document and a ticket description, a cell edit rewrites only that table with padded columns, and Tab adds a row at the end. A to-do ticks in place, which changes only its `[ ]` to `[x]` on disk.
- **A drawing sits under its bar with the source hidden.** A Mermaid, SVG or HTML drawing opens as the drawing alone under a bar with its name, show source, copy and more. Showing the source, clicking the drawing or moving the caret into it opens the source to edit, and More holds Delete. In the chat a drawing still opens its full-size preview.
- **An agent's pending edit sits in the text.** The old text is struck and the new text marked, with Accept and Revert under it, and Esc still reverts the first pending edit.
- **Comments on a document.** A selection, or the caret's block when nothing is selected, takes a note through ⌘⇧K or the page's Comment button, and existing threads keep their anchors. The hover pick stays on `.html` pages only.
- **One editor for documents and tickets.** The blocks, the fence and the load and save now live in `app/utils/editor/`, `app/components/editor/` and `app/composables/editor/`, and a ticket description mounts the same editor through its own wrapper.
- **Still to come:** a raw HTML `<details>` fold shows as its source until the toggle block lands, and the slash menu, the selection toolbar, callout, the cards and the inline components follow.

### Fixed

- Bullet and numbered lists in the editor draw their markers again.
- `⌘F` finds text in the editor, since find in page now searches an element as well as a framed page.

## 0.253.2

### Fixed

- **Esc really finishes writing a ticket's description.** 0.253.1 waited for a press nothing had claimed, and ProseMirror claims every Esc typed in the editor, so it never fired. Done now takes Esc on the base shortcut layer, under any open menu's dismiss.

## 0.253.1

### Fixed

- **Esc finishes writing a ticket's description.** The Done button showed an esc hint with no key behind it. Esc now does what Done does, after a menu or the toolbar in the editor has taken its own Esc.

## 0.253.0

### Changed

- **Chief of Staff routes with a route ask.** Its role file has it end a reply on a `::route-ask` card naming the domain wherever it would ask whether to route, and hand nothing over before your press, with no relay or assign of its own even when you tell it to route. When its brief lists unassigned tickets, its answer to a status ask or to Route the backlog ends on one route ask with a row per ticket, the domain it guesses, and no place on a ticket that says too little to tell.

### Removed

- **The door's Backlog block.** The block that listed each unassigned ticket with a button for the project Haiku guessed, and Route all, is gone, so Chief of Staff's route ask is the one way an unassigned ticket is routed. `GET /api/desk` answers only the asks, and the Haiku router stays for `sidecar task new`, which files a ticket outside a domain in the domain it picks.

## 0.252.0

### Added

- **A ticket id in a reply draws as the ticket tag.** An id the catalogue knows, or one a renumbered ticket had before, turns into the tag, and an id it does not know, or one in code, stays text.

## 0.251.0

### Changed

- **A delivered mention draws as a card.** It names who wrote it and in which channel, opens on the sentence that names this agent, clamps at three lines, and has Open thread and who else the post mentions. The two command lines leave your screen, and the note the agent reads keeps both, because the card reads everything it needs from the note's own text.

## 0.250.1

### Changed

- **Who you are holds standards only.** Each role file's Who you are paragraph lost its tone words, such as "A builder, terse and concrete" and "Opinionated and direct", and keeps the standards the role is judged on, because an agent's voice now comes from its personality in the agent layer. Three of those standards are sharpened, because proof runs with and without a personality missed them alike: a contributor's report carries the commit hash, a passing command named with its result such as node test.mjs prints ok, and for a fix the one or two lines the old code printed, pasted as they printed, a lead's post carries the command it ran with the one or two lines of output that prove it, pasted as they printed, never a claim such as tests pass, and a contributor blocked asks exactly one question and puts anything else it found in the same report as a finding for the lead's board. Two stale lines went with it: a Domain Lead's respawned contributor keeps what it saved with `sidecar remember`, so the next message brings it up to date rather than handing over from nothing, and `claim` without an id takes the next pending, unowned, unblocked [AI] task and refuses a [USER] or [WAIT] one by number.

## 0.250.0

### Added

- **A reply draws every registry component as Ink.** `prose.vue` maps each block and inline entry to its drawing, typed `satisfies Record<InkWritten, Component>`, so an entry with no drawing fails typecheck: callout, toggle and columns, the tag with its six kinds, badge, state as Ink's StatePill, key, a command that copies, a tone, and the ticket, agent, brief, file list, terminal, timeline and tool cards on BoardCard, AgentCard, BriefCard, FileList, TerminalBlock, Timeline and ToolCall. A `diff` fence with `file=` draws as DiffBlock. A block whose inside is text, such as a terminal's output or a file list, hands its lines over as written instead of parsing them as Markdown.
- **The references Sidecar finds draw as the one tag.** A ticket id, an agent's key, a `#channel` and a file path become a `tag` node with that kind, drawn by the same component an agent's own `:tag{...}` uses. A command, a line of a side question, a picture and a framed page keep their own drawings.
- **A conversation's own reply is checked against its author's seat**, so an entry whose writers leave out that role draws as written, and an entry can carry `fits`, a check on the parsed node that does the same.

### Fixed

- **The chat's Markdown styles stay out of Ink's components**, so a file list shows no bullets and a terminal's output no second box.

## 0.249.0

### Changed

- **A save writes back only the blocks you changed.** The blocks editor in `app/utils/editor/` maps each top-level block of a page to its own bytes, and on save it reads the file again and splices only the edited blocks into it. A block you did not touch, the stamp comment and the `rv:seed` block keep every byte, and a stamp, a comment or a block written on disk meanwhile survives. An edit on a block that also changed on disk is refused with a toast and nothing is written. A ticket's description saves this way now, still through `PUT /api/artifacts/<slug>/source`.
- **A block the editor can't write back the same opens as its Markdown source in place.** A table, a to-do list, raw HTML or a code span the editor would change opens as one mono block that saves its text verbatim, so a description holding one opens in blocks and no longer sends the whole file to the source editor. Only a page whose blocks don't map to their own bytes still opens whole in the source editor, and today no document does.
- `node tools/document-save.ts` copies every `.md` in the artifacts folder to a temp dir and checks that a save with no edit keeps every byte, that a one-word edit changes only its block, and that a change written on disk meanwhile survives.

### Fixed

- **`::columns` starts only at a line start**, so a paragraph that names it in the middle of a line is no longer clipped with a newline the file does not have.

## 0.248.0

### Added

- **One registry of Ink components that agents write as comark.** `shared/utils/markdown/` holds every component an agent may write, with the Ink component it draws, its props as a zod object, whether it is inline or a block, what it holds, where it may appear, who may write it, whether it acts and what the slash menu shows for it. The chat and the server's page renderer parse through the same `MarkdownTree.parser`, with comark's component syntax on and html still off in a reply, and `MarkdownTree.check` validates each component against the registry, so an unknown name, a prop the entry does not take or of the wrong type, a row outside its parent and a block that never closes draw as the text the agent wrote. A bare `[WAIT]` keeps its brackets and `obj{a}` keeps its braces, because a span needs an explicit `{attrs}` and props bind only to a component.
- **The component list in `rules/sidecar.md` is generated from the registry** by `node tools/component-list.ts`, and `pnpm check` fails when the rule lists other components than the registry holds. It replaces the advice to draw records in an `html` or `svg` fence, which stays for a drawing no component covers, and a few format sentences are shorter so the rule stays under its cap.

## 0.247.4

### Fixed

- **A claim takes only an agent's work.** `sidecar task <slug> claim` with no number took the next pending, unowned task whatever it was, so it handed a lead a [USER] item that only you can do. It now takes the next [AI] task that is pending, unowned and not blocked by an open task, and a claim by number refuses a [USER] task, which is yours, and a [WAIT] task, which waits on someone outside the team, each with the reason.

## 0.247.3

### Changed

- **Only your own terminal writes your profile without a yes.** A conversation Sidecar never seated proposed a profile line and had it land at once, as if it were you, so now only a call with no session, which is your own terminal, adds a line straight away, and every conversation, seated or not, proposes it for your ✅. `sidecar profile drop <n> --reason "<why>"` takes a line out, from your own terminal only, and the profile's history, the `profile:user` stream, keeps every line added and every line dropped with its reason.

## 0.247.2

### Fixed

- **The ! list groups tickets by state.** It still offers the 30 tickets updated last, now laid out in the board's column order with the newest first in each, so each state gets one head where it drew a head on almost every row. The quick prompt and the conversation composer share the list, so both changed.

## 0.247.1

### Added

- **Your profile loads into every agent.** `sidecar profile propose "<line>" --source "<where>"` asks you yes or no in the agent's channel, or the one `--in` names, to add a line that opens on Always, Never or Prefer, and it lands on your ✅ like a team change. The profile holds 4,000 characters as its numbered lines print, so a line past that, or one that opens on another word, is refused at once with nothing posted, and checked again on your yes in case other lines landed first. From your own terminal it lands at once. `sidecar profile` prints it. A fifth `SessionStart` hook, `sidecar claude plugin layer profile`, adds it to every seated conversation as a `<profile>` block, sent again on a resume only when the profile changed since the copy the transcript holds.

## 0.247.0

### Added

- **Every agent Sidecar starts gets a personality of its own.** When a seated agent is launched, one sonnet call drafts its voice while `claude --bg` starts, so the spawn never waits on it. The draft mixes five traits drawn at random, a temperament, a tone, a humour, a taste and where its imagery comes from, with the vibe lines of the project's other agents, so it reads unlike them, and it returns a personality of at most 2,000 characters, voice only, and a one-line vibe. Its prompt says the job wins whenever voice and job disagree, and that a personality never sets a catchphrase, a format or a length. Drafts in flight at the same time draw different traits. The draft is held under the key `claude --bg` prints and lands on the person through `People.soul`, and the agent layer waits on it through `Personality.awaitOf` for at most 20 seconds on a spawn's first session and never on a resume. A draft that fails or comes late never blocks the spawn: the agent starts without one, and an agent with no personality and none in flight, such as one from before this version, gets one drafted in the background, one at a time, for its next session.

## 0.246.0

### Added

- **A person keeps its career.** Sidecar writes one line to the person's career, and to its history stream, each time it takes a seat: spawn when its first face mints it, move when `sidecar seat` or a ticket's lead puts it in another place, promotion when its role changes, and respawn and clear on the key a respawn or a clear moves it to, each with the seat it holds and the date. A seat given again unchanged writes nothing, and an agent minted after it started opens its career on its next move. The memory stays through all of them.

## 0.245.1

### Changed

- **A respawn and a clear tell the agent its memory came with it.** The note that opens a respawned or cleared conversation says its context is fresh and its memory holds what it kept, where it said what it knew before is gone. A confirm's last turn asks the agent to keep what lasts with `sidecar remember` before it answers in one line.

## 0.245.0

### Added

- **`sidecar soul [<key>] --from <file|->` writes a personality through the server.** `POST /api/cli/soul` calls `People.soul`, so a text past 2,000 characters is refused with its length and nothing is written. A write within the cap keeps the old text in the person's history and files one `soul` notice holding the old and the new text, which the notice stack leaves undrawn until its card is designed.

## 0.244.0

### Added

- **Every seated agent starts with its own record.** A fourth `SessionStart` hook, `sidecar claude plugin layer agent`, adds an `<agent>` block to every seat, the Assistant too, apart from the rules on its path. It opens on the six lines on how to use memory, the last saying memory holds only what is true of this one agent, then lists the person's memory numbered for `forget`, its career, and its personality under the line that the job wins when voice and job disagree. A start, a `/clear` and a `/compact` add it, and a resume adds it again only when the person was written since the newest copy the transcript holds, read from the block's `at`. A conversation Sidecar never seated gets none.

## 0.243.0

### Added

- **An agent keeps a memory of its own.** `sidecar remember "<line>" --as fact|lesson|commitment --source "<where>"` adds a dated, sourced line to the memory of the person the conversation is, `sidecar remember` alone prints it numbered, and `sidecar forget <n> --reason "<why>"` takes line n out, while the person's history stream keeps the line and the reason. Both write through `POST /api/cli/memory`, which refuses a line that would take the memory past 6,000 characters, as its numbered lines print, and says the size it would reach, so nothing is written and the agent chooses what to merge or drop. Only a conversation Sidecar seated has a memory, so the Assistant gets its person on its first line, and a respawn or a clear reads the same memory from its new key.

## 0.242.0

### Added

- **A person carries a personality and a one-line vibe.** Both sit on the `person` record, and `People.soul` is the one write for them, used by the drafter at spawn and by `sidecar soul`. It refuses a personality past 2,000 characters with its length, refuses a key no person sits at, keeps the old vibe when a write brings none, and appends a `personality` change to the person's history with the text it replaced and the new one, so every rewrite can be read back. `POST /api/cli/person` returns both.

## 0.241.1

### Fixed

- **A team's board reads the lead's real task list again.** Claude Code writes a session's tasks to `~/.claude/tasks/session-<key>`, and wrote them to the full session id only on the versions from about 2.1.329 to 2.1.341, so the board, `sidecar task <slug> claim` and the copy a respawn makes read an empty folder for every session started since 2.1.345, and claim said each task was gone. They now read `session-<key>` and fall back to the full id for a session that still holds its tasks there.

## 0.241.0

### Added

- **An agent is a person that outlives its conversation.** The first face Sidecar draws for a seated agent mints a person, stored as a `person` document under its own id, with every change appended to its `person:<id>` history stream. The person is found from any key the conversation moved to, through the recorded moves, the way a seat is, so a respawn or a clear keeps it. A conversation Sidecar never seated has none, and the Assistant and an agent from before this version get theirs the first time anything needs one. Removing the key a person sits at archives it, so a later agent with the same name starts as someone new, and removing an old key a respawn left behind keeps it. `POST /api/cli/person` reads the person at a key, its memory and career empty until the verbs that write them land.

## 0.240.0

### Added

- **The Assistant changes what a conversation runs on.** `sidecar agent tier <@name|key> [--model <m>] [--effort <e>]` switches the model, the effort or both of an online conversation in place, the way the page's picker does, so the conversation keeps its context and takes them from its next turn. It runs on your Touch ID, which names the model and the effort, and writes a line in each channel the conversation sits in. Before, only the page could switch a model in place, and a respawn, which starts fresh, was a Domain Lead's on its own Individual Contributors.

## 0.239.3

### Fixed

- **A quick prompt past four lines shows the lines you type.** The prompt scrolls inside its four lines, and the marked copy under it now scrolls with it, so the fifth line and on show where the caret is.

## 0.239.2

### Fixed

- **A message that did not get through names Chief of Staff.** The door and the quick prompt said the assistant's conversation title, such as "[meta] EA assistant refused the message", where every head around them says Chief of Staff. Now they read "Chief of Staff refused the message", and a slash command that could not reach it says it did not reach Chief of Staff.

## 0.239.1

### Fixed

- **Esc and a click outside close the quick prompt.** With a tag menu open, Esc closes the menu first. Otherwise Esc, or a click on the dimmed window around the panel, closes it and drops the draft.

## 0.239.0

### Added

- **↵ sends the quick prompt to Chief of Staff.** It wakes Chief of Staff, or starts one when there is none, then the panel closes and the answer lands in Your room. A draft half-written in the door stays where it was. When the prompt does not get through, the panel stays open with the words, a Failed pill and the reason, and Send reads Wake and send.

## 0.238.0

### Added

- **The quick prompt tags with @, # and !.** An empty prompt lists the three tags, the matches show in place under the prompt as you type a symbol, with ↑, ↓, ↵ and Tab, and a tagged prompt lists what goes with it, its tags marked in the text the way the composer marks them. The bottom bar holds where it goes, ⇧↵ for a new line and Send, off while the prompt is empty.

## 0.237.0

### Added

- **⌘K opens the quick prompt.** One empty prompt to Chief of Staff floats over the whole window, dimmed behind it, from a conversation, a page, a Web artifact, the Files editor or the terminal. It is caught before any field or editor, so Monaco's ⌘K chords and the terminal never take it, and it opens empty every time. On a Web artifact the key is read by the page agent, which ships inside the shell, so that part lands with `pnpm app:install`.

## 0.236.0

### Changed

- **Comment moved to ⌘⇧K.** It arms the picker, opens the note box on a selection, notes the selected lines in the Files editor and tunes a paragraph in a ticket's Markdown source, in the app, in a page and on a Web artifact, and every hint shows the new key. In the Files editor and the ticket editor it takes ⌘⇧K over from Monaco's Delete Line. ⌘K is freed for the quick prompt, and only shift tells the two apart, so ⌘⇧K no longer also fires on a plain ⌘K test. On a Web artifact the key is read by the page agent, which ships inside the shell, so that part lands with `pnpm app:install`.

## 0.235.0

### Changed

- **Every tool run draws as Ink's ToolCall.** A conversation's tool group is an Ink tool list, so each run shows its kind's icon, its verb and target, its line counts for an edit, its status as a mark and how long it took, in Ink's own row. Search tools take the search icon, web tools the web icon and every other tool the wrench. A run's description is its target beside Ran, and a call that ended with no result reads Stopped. What opens under a row is the same as before: the files for a read, the diff for an edit, the command and its output for a run and the output for any other tool, which now scrolls past 20 lines. Review sits on an edit's row, before its status. `app/components/conversation/tools.vue` keeps no row markup, icon map or row styles of its own.

## 0.234.3

### Fixed

- **A channel row's Unread mark says who wrote last.** Its label read "Finished, not opened yet", the label of a conversation's finished turn, so a screen reader heard a channel as a finished agent. It now reads "Unread posts, Yan wrote last", the way the staged design labels it.

## 0.234.2

### Fixed

- **The agents that carried a number get a free name once.** `tools/migrations/free-names.ts` marks every face whose conversation the server no longer lists as removed, which frees its name, then renames each live agent whose name holds a number, such as Mira 2, to a name no other live agent of its project holds. A channel, a post and the search index read the name from the face, so they follow. `--dry` prints the plan and writes nothing.

## 0.234.1

### Fixed

- **A removed agent's old posts keep their own author.** The channel listed as removed only the members still joined, so an agent that left a channel and was removed later showed its posts, reactions and lines under its bare key. The list now holds everyone the channel's record names whose conversation is gone, with its own name and icon marked removed, on the page and in `sidecar task <slug> channel`, so a new agent that draws the same name never takes those posts over. An @ by a name now reaches a live agent before the channel's removed one, on the server and in the page's mention marks, since a removed agent gives its name back.

## 0.234.0

### Changed

- **A channel row marks only what is its own.** It no longer echoes its busiest member's mark, which the rows under it already show. It marks a raise in the channel that waits on you as Needs you and posts you have not read as Unread, in the colour of the agent who wrote them, with the name in 500. `/api/channels` and the `channel.changed` event carry the newest post that is not yours as `latest` and the newest raise's writer as `raiser`, beside `raised`.
- **An open domain heading shows no faces**, since its Domain and Solution Lead rows sit right under it. A folded one keeps them.

## 0.233.2

### Fixed

- **A removed agent gives its name back, and no name carries a number.** A name stayed taken while any face ever drawn in the project held it, so in a project with a few hundred conversations every new agent drew a used name with a 2 after it, such as Mira 2. Removing a conversation, through a dismissal, the remove button, a probe's sweep or a QA agent's removal, now frees its name, and its face stays only so its old posts keep their author. A conversation that moves to a new key frees its old key the same way. Once every given name is held by a conversation that still exists, the project draws from a reserve of 223 more single given names, so a name stays one word an @ can reach and no code adds a number.

## 0.233.1

### Fixed

- **Offline contributors fold behind the pill again.** An offline contributor whose last turn you had not read stayed a row, and since nearly every contributor goes offline on a last turn nobody opens, most channels showed their sleepers as rows and no pill. Unread news no longer keeps one out, so only one that needs you or is the conversation open now stays a row. Past three faces the pill shows a count of the rest.

## 0.233.0

### Changed

- **Every channel stays open.** A team's Accountable Lead and Individual Contributors are always rows under its row, with the role tag before each name, so every working agent of every team shows with no click. An offline contributor tucks into a pill of up to three sleeping faces on the team's row, unless it needs you, has unread news or is the conversation open now. The fold of 0.231.0 is gone, and with it the lead's face on the team's row and the second line for who needs you, since the rows below show both.

## 0.232.0

### Changed

- **Nothing reads a place out of a title.** The mention picker grouped its rows by the `[Project]` token parsed from each title, so a conversation that named itself fell under an empty group. It now groups by the project its seat names, or for a conversation with no role the project the tree placed it under, under that project's token. `Titles.shown` and `Titles.split`, which hid an old title's project, role and work words, are deleted with `shared/utils/titles.ts`, so the door menu, the workstream rail, an escalation, a notice, the history and a channel's cast show a conversation's title as it is, or its agent's name where one names it. `Titles.tagOf` is `Seated.tagOf`, and the spent backfill `tools/migrations/seats-from-titles.ts` is gone.

## 0.231.2

### Fixed

- **`sidecar task new` from a shell lands in the right domain.** The router answered in free text, which a line parser read, so an answer such as `slug: acme: acme-product` or a bare `cela-growth` was dropped and 8 of QA's 11 filings stayed in the inbox while 3 went to another project. The router now answers through Claude Code's `--json-schema`, whose shape lists only the domains it may pick and `none`, and zod checks the answer again. `task new` sends its folder, so the router picks among the domains of the project whose folder holds the shell, and looks at every project only from a folder none holds. Each domain is described by what its rule says it owns and its teams. The Route button keeps routing across every project.

## 0.231.1

### Fixed

- **A probe owns what it starts, by its record.** A conversation that `relay --new` started inside `sidecar probe` was seated in its team, so the tree drew it there, and without `--cwd` it started in the project folder, so the sweep, which went by folder, left it behind. Now the seat of anything started while a probe runs carries that probe, whatever its place or folder: `relay --new` takes it from the check's `SIDECAR_PROBE` and refuses a folder Sidecar did not make, every other start inherits it from the conversation that asked, and a later move keeps it. Under a probe `relay --new` starts in the probe's folder unless `--cwd` says another, and prints the folder it used. The tree draws nothing that carries a probe, and the sweep removes everything that carries it, plus anything running in the folder with no record, such as a bare `claude`, and only for a probe the server made.

## 0.231.0

### Changed

- **Colour means alive in the sidebar.** At rest it is black and white, and a live mark takes its agent's colour: Working ripples while a tool is open, Thinking pulses while the agent reads, reasons or writes, and Unread is a still dot in the last writer's colour, on a channel row too. Needs you is a black and white ringed dot with a bold name and the face's ring, Failed is a red x for a lost connection, Blocked a hollow caution dot, and an offline agent is a grey face with its eyes shut that can still carry Needs you or Unread. Every row is its face, its AL or IC tag in a fixed column, its name and one mark from Ink's `StateMark`, and the description line under a row is gone.
- **A channel opens only while you are in it.** A team is one row with its name and its Accountable Lead's face at the end, and lists its people only with its channel open or one of its conversations in front. Otherwise it shows one more line for each agent that needs you or lost its connection, such as `Leif is waiting on you`, which opens that conversation. The team's fold and chevron are gone.

## 0.230.1

### Fixed

- **A probe folder is one Claude Code trusts.** `sidecar probe` made its folder under the system temp, which has no trusted parent, so `claude --bg` refused to start there with "Workspace not trusted" and the check ran nothing. Every probe folder now sits under `~/.claude/sidecar/probes`, outside every project, which the user trusts once by running `claude` there from a terminal, because Sidecar never answers Claude Code's trust prompt. Until then the start refuses with that one line, read from Claude Code's own config, instead of letting the check fail inside. The sweep still takes only a folder Sidecar made and recorded.

## 0.230.0

### Added

- **`sidecar probe -- <command>`** runs a check in a throwaway folder Sidecar makes outside every project, with `SIDECAR_PROBE` set to it, and when the check exits, whatever its code, removes every conversation whose folder is inside it and then the folder, so a real `claude --bg` started for a check never stays behind or lands in a project. The sweep takes only a folder Sidecar made and recorded, never a path given to it, so a typo cannot sweep real conversations. `rules/sidecar.md` tells an agent to run such a check under it.

## 0.229.1

### Fixed

- **A respawn keeps its board, and `/spawn` on a ticket starts.** A respawn copied the conversation's board to the session id it passed with `--session-id`, but `claude --bg` picks its own id, so the board stayed behind on every respawn. It now copies the board to the id the new job's `state.json` holds, which is written before the key is printed. A `/spawn` on a ticket posted its ask to the ticket's own channel, which a ticket does not have, so it was refused. It now posts and joins in the ticket's team channel, or its domain's until it has a team, and the handover names that channel.

## 0.229.0

### Changed

- **The tree draws seats, never titles.** Each project lists its domains, each domain the Domain Lead and Solution Lead seated on it and then its teams, and each team the Accountable Lead and Individual Contributors seated in it, so an agent that names itself still lands in its team. A conversation of yours, one whose seat holds no role, sits under the project its seat names, or the one whose folder holds it when it has no seat. A Solution Lead seated on a ticket spawns into it, and a notice names the team's lead from its seat.

### Removed

- **The tree's fallback places.** No domain, its leads adrift and its workstreams, the leads and contributors left under a project with no team, the project's own lead row, No project, and the Backlog section with its drag onto a project are gone, and so are New workstream, its N key and the drop that moved a conversation to another project by retitling it. A seat with a role and no domain or team shows nowhere until it is placed, and a backlog ticket is routed from the door. `Titles.parse`, `Titles.belongsTo` and `shared/utils/domain-seats.ts` go with them, since no reader parses a title for a place any more.

## 0.228.0

### Changed

- **A ticket filed from outside a domain lands in one.** `sidecar task new` from a shell, or from any conversation that sits on no domain and in no team, asks the router behind the Route button for the ticket's domain and files it in that domain's backlog, saying it was routed, and leaves it unassigned only when the task says too little to tell. The router now answers a domain, or a project that has none, where it answered a project, and the Route button still reads the project from it. `--domain <project>-<domain>` files a ticket straight into that domain's backlog from anywhere, inside a team too, and takes no `--parent` or `--permanent`.

## 0.227.0

### Added

- **A rename of a domain or a team carries its slug.** Renaming one gave it a new title only, so Navigation kept #sidebar-org and Engineering #cela-tech. Now it takes the slug of its new name, and its file, every stamp that names it, its history, its channel and catch-up offset, its seats, its rule folder, its team terms, a waiting team change, its asks and the notices you hid all move with it. The old slug stays in `was`, and an exact old slug still finds it, so an agent that still types it lands on the renamed workstream and never on another whose name contains it.

## 0.226.0

### Changed

- **Sidecar names no conversation it starts, and the agent names itself.** `/spawn`, `relay --new`, the Assistant, a Domain Lead started from the desk or for an ask, an Accountable Lead from dispatch and a QA agent all start with no name, and `rules/sidecar.md` tells each agent to name itself on its first turn with `sidecar title`, so the name says what it works on and its seat says where it sits. `relay --new` takes no `--name`, and a conversation dropped on a ticket keeps its name. A respawn keeps the name the agent gave itself.

## 0.225.1

### Fixed

- **`/spawn` and a drop on a ticket go through the same door as `relay --new`.** A `/spawn` or `/spawn opus` with no workstream seated an Individual Contributor with only a project, which is a role outside a team. It now starts a plain conversation in the project, and a `/spawn` or a drop on a workstream seats its role only where the door allows, so an Individual Contributor on a ticket no team builds, or an Accountable Lead or Solution Lead off its place, is refused with what it takes.

## 0.225.0

### Changed

- **`sidecar relay --new` refuses a gap.** It starts a conversation only seated somewhere, with `--team <slug>`, `--domain <project>-<domain>` or `--ticket <slug>`, in that project's folder unless `--cwd` says another. An Accountable Lead or Individual Contributor, the default, takes a team, a Domain Lead or Solution Lead a domain, a QA agent its domain's QA team, and the Assistant none, since the door starts it. A start with none of the three, or one that would leave the seat outside a team and a domain, is refused with what it takes.
- **`sidecar title "<name>"` only names the conversation.** It takes no project, role or slug, because where a conversation sits is its seat. `rules/sidecar.md`, every role file and the README drop the title shape.

### Added

- **`sidecar seat`** prints where a conversation sits, this one by default, and `sidecar seat <key> --team <slug>`, `--domain <project>-<domain>` or `--ticket <slug>` moves it there, with the refusals of `relay --new`. It replaces retitling a conversation to put it under a workstream.

## 0.224.0

### Changed

- **Every reader asks the seat, not the title.** Team terms, raises and allocations, channel members and guests, the brief, search, the Domain Lead lookup, who a CLI caller is, dismissal, the boards, QA agents, the rule layers, faces and the app's role tags, rails and ticket leads read a conversation's seat, so renaming a conversation moves it nowhere. A team seat sits on the domain its team names, so an Accountable Lead stays in its domain's channel. The `SessionStart` layer hook asks `POST /api/cli/layer`, which waits out the launches in flight for a seat it does not have yet. A message you send from the page records the role it went to beside its title. An old title still shows without its project and role. The org tree keeps reading titles until it moves to the seat.

## 0.223.3

### Fixed

- **Onboarding tells Product from Engineering.** The proposal read every app folder as build work, so a made-up company's board and channels landed in Engineering with no Product proposed. The prompt now says what people see and do in the product, its features, UI and UX, is Product, and infrastructure, tooling and code health are Engineering, so a project with users splits its app between the two and a library with none has no Product.

## 0.223.2

### Changed

- **Onboarding proposes domains as functions.** The proposal's prompt treats the project as a company and a domain as one of its departments, named with the formal word a company uses, such as Product, Engineering or Marketing, and decided by which kind of expert judges the work, never by which part of the product it is. A team is one lasting part of one function's work, so it sits in the domain whose expert judges it.

## 0.223.1

### Fixed

- **An agent whose folder is gone wakes.** A wake ran `claude respawn` in the job's last folder, so an agent whose worktree was removed while it slept failed with `spawn ENOENT` on every `@`, and `claude respawn` itself refuses a job whose folder is gone. Such a job now resumes in its seat's project folder, which claude does under a new key, so the key is recorded as a move and the conversation's board comes along, and its seat, channels and an `@` follow it.

## 0.223.0

### Added

- **Sidecar keeps each conversation's seat.** Every conversation it starts gets a seat in its database, written when `claude --bg` names it: the role and the agent, the project, the domain a lead sits on or the team anyone else works in, and the ticket it was started for. `/spawn`, `relay --new`, the Assistant, a domain's and a team's lead, a QA agent and a conversation dropped on a workstream all write one, a respawn keeps the one it had, and a seat follows clears, rewinds and respawns through the moves. A launch now takes its model and effort from its seat's team instead of its title, and the sessions list carries the seat. Nothing else reads it yet. `tools/migrations/seats-from-titles.ts` seats the conversations started before this, once, from their titles.

## 0.222.0

### Added

- **A note can quote your own message.** A selection in a message you sent offers Note for Claude and ⌘K like one in an answer, and opens the same note box with its chip, highlight and send. Inside a sent message that already holds quotes and notes, the selection quotes the words you selected. The pair goes out under `About my message at 17:20:`, since the agent reads it and an answer stays `About your answer at 17:21:`, and the sent bubble reads back as a quote above its note.

## 0.221.0

### Fixed

- **A channel post shows its whole body.** A body of more than six lines was cut at six with its bottom fading out and a Show more under it, so a long post could not be read where it sat. The fold, its fade and Show more are gone, and Ink's `Message` loses `clamp` and `open` with them, keeping `face`, `follow` and `foot`. `@cela/design` is at 91587e1.

## 0.220.0

### Added

- **A ticket's id finds the ticket in search, mentions, titles and the board assistant's header.** Search indexes the id and the old ids with the slug and title, so typing `CELA-173` lists the ticket first. The `!` picker matches the id, and a ticket mention written as `![Title] (CELA-173)` reads as that ticket, while the picker still inserts `![Title] (slug)`. A conversation whose ticket slot holds the id, such as `[Cela] CELA-173 AL board subject`, lists on that ticket in the org tree and its rail, and the board assistant's ticket line carries the id beside the slug.

## 0.219.0

### Added

- **A channel reads like Slack.** Every agent post draws as Ink's `Message` with its face, name, time and whole body, where an agent's post was one line cut at the window's edge, opened by a click, and a post with replies could not be read in the channel at all. A body of more than six lines shows six and Show more. Posts from one agent within five minutes of each other share one header, and the later ones show their time in the gutter on hover. A raised post, a system line and the New line each start a new header. A thread shows under its post as its count, the faces of up to three who replied and the time of the last reply. The "Eva to Elio and Sam" lead is gone, and the @ names in the body carry it.
- **Two or more system lines in a row fold into one quiet row.** The row says what happened, such as "Eva went offline and came back 4 times, you respawned Elio", with the span of their times, and a click lists each line. A single system line looks as before. The thread pane and the conversation view are unchanged.
- **Ink's `Message` takes a face, a follow-on row, a clamp and a foot.** The `face` slot swaps the avatar, `follow` draws a row with no header, `clamp` folds a long body at six lines behind Show more, and the `foot` slot draws below the fold so reactions and replies stay in view. Each has a story. `@cela/design` is at 0c0735a.

## 0.218.0

### Added

- **Every ticket on a project has an id, such as CELA-173.** A counter per project that only goes up gives a ticket the next number as it lands on the project, written into its stamp as `id:` in the same step, so an archived or deleted ticket's number never comes back. A ticket moved to another project gets that project's next id and keeps its old ones on `was:`. `server/scripts/ticket-ids.ts` numbers the tickets filed before ids once, per project in filing order, and a second run changes nothing.
- **`sidecar task CELA-173` works.** Every verb that takes a slug takes an id or an old id, ignoring case, and Mode's `artifact stamp` keeps the id.
- **A card and a ticket's head show the ticket's id.** A board card draws the id, such as CELA-173, at its top left in Ink's mono label above the title, which makes each card 22px taller, and a ticket with no id draws no line. The ticket's head shows it before the title as a pill, a real button that Tab reaches and Enter presses, and a press copies the id with the toast `Copied CELA-173`. The card's slug and the head's slug pill went with the move onto Ink, so the id is the ticket's short name there.

## 0.217.0

### Added

- **Several notes in one message.** Selecting a passage of an agent's answer and pressing Note for Claude or ⌘K opens a small box with the passage and a note field, where Enter keeps the note and Esc adds nothing. Each kept note waits in the composer as a chip named by its first words, which opens its box again to edit it and drops with its cross, and its passage stays highlighted in the answer until the message goes, after leaving the conversation and coming back too. On send, every passage goes whole, quoted under its answer's time with its note below it, in the order added, then a `---` line and the composer text, through `QuoteNotes` in `app/utils/composer.ts`. A send that fails brings the chips and their highlights back.

## 0.216.0

### Added

- **A message of notes draws each quote above its note.** A message that quotes several passages of an answer, each with its note, showed as raw text in its bubble, so its `> ` lines and source lines read as noise. The sent bubble and its queued copy now draw each quote as muted words on a bar with its note under it, show the first two pairs with Show more for the rest, and keep the composer text after the last `---` line below them, never folded. `QuoteNotes` in `app/utils/composer.ts` writes that format for the composer and reads it back for the bubble, so the two cannot drift.

### Fixed

- **A queued copy gives way to its landed row when the sent text ends in spaces.** The transcript keeps a message trimmed, while the queued copy compared its text as sent, so a sent text with spaces at either end never matched its row and stayed drawn beside it. Both sides compare trimmed now.

## 0.215.4

### Fixed

- **An agent mid-turn across a server restart keeps its working mark.** The mod posts a turn's start once, and the server held it only in memory, so a restart during a turn lost it. The mod's next edge, such as a compaction's, then started that key from no turn open, and the sidebar, the conversation page and every member list read the agent as idle until the turn ended, with Claude Code's own status saying busy. At start the server now reopens the turn of each live process whose mod has posted and whose status in `~/.claude/sessions` is busy or waiting, timed at that status, so the mod's turn end still closes it.

## 0.215.3

### Fixed

- **The docked terminal no longer cuts its last line.** The terminal's host carried the gutter as padding, and xterm's fit takes the padding off the terminal element and never off its host, so it counted rows and columns for a box 20px taller and 32px wider than the one it had. The prompt line sat half below the dock's edge and long lines ran past the right one. The screens of Terminal, Run and agent shells now hold the gutter themselves and the host sits at the bottom of it, so the last line shows whole and the pixels short of a row sit above the first one.

## 0.215.2

### Fixed

- **A shell run from the prompt stays where it ran.** A running, waiting or landing shell was drawn after the whole transcript, so it sat at the foot of the chat under every later answer for as long as it lived. Every shell now draws at the point it started and scrolls away with the answers below it, and one that lands after a running turn keeps that place, because the ran row now carries its start.
- **A landed shell shows its command again.** Claude Code writes a row the mod appends as a held `plugin_note` attachment, which the transcript reader skipped, so a landed shell showed `!` with no command, and one stopped or run with `respondToBashCommands` off lost its output too. The reader takes the held copy and skips the one sent beside the next request.

## 0.215.1

### Fixed

- **The live `~/.claude` has one server.** A server that starts on it while another one listens on Sidecar's port exits before any plugin starts a sweep, with one line that names the README's throwaway section. Before, a second build started on the live root ran every sweep beside the live server on the same `sidecar.db`.
- **A throwaway server runs no sweep.** Every timer a plugin sets goes through `sweepEvery` in `lib/sidecar/paths.ts`, which runs it only on the live root, so a server on a copy of the config dispatches nothing, starts no QA agent, restarts no conversation, takes up no ticket chat pass a restart cut short and runs no git on a ticket's worktree in a real repo. A sweep added later gets the same check.

### Changed

- **The README's throwaway server is its own section, and it says how to get a real board.** A copy of `sidecar.db` made with `sqlite3 .backup` and of the artifacts folder gives a throwaway the live board's tickets, channels and history, frozen at the copy.

## 0.215.0

### Added

- **A Domain Lead respawns an Individual Contributor of its own domain.** `sidecar agent respawn <@name|key> --reason "<why>"` runs on your Touch ID, and `--model` with `--effort` bring the contributor back on that tier over the one it started on. The prompt shows the reason and the tier.
- **Your own terminal respawns at once.** `sidecar agent respawn` with no session runs with no prompt and no reason, as your `/respawn` does.

### Changed

- **Only a Domain Lead respawns, and only an Individual Contributor seated in its own domain.** An Accountable Lead, a Solution Lead, a contributor, the Assistant, a lead or the Assistant as the target, a contributor of another domain and the caller itself are refused with words that say which. The other acts keep their reach.
- **A working member is refused a respawn,** because it would drop its turn, both before the prompt and after your touch, and every act's state is checked again after your touch.
- **A no holds the act on that conversation for 5 minutes,** whatever reason the agent gives the next time.

### Fixed

- **A respawn writes one line in each channel, naming who asked.** It wrote a clear line by you for every respawn, plus a second line from the Touch ID record for an agent's, and the member's first message said you had cleared it. The line now says you respawned it, or that the Domain Lead did on your Touch ID, and the member's note names who did.

## 0.214.0

### Added

- **A card on the board shows its ticket's slug.** The slug sits in the card's head row between the kind and the priority, in mono and lowercase as agents write it, so a card keeps its height. A slug too long for the column is cut, and its tip holds all of it.
- **The ticket's head shows the slug as a pill that copies it.** The pill follows the title, a long title is cut before it, and one press or Enter on it copies the slug and says `Copied <slug>`.

## 0.213.0

### Added

- **Every ticket opens on a visual.** The board assistant writes a mermaid diagram of the flow or the states a ticket changes under its title and above Problem, and for a ticket that changes a screen or a user flow one line saying its canvas on the product's design is owed.
- **An agent's move to todo needs a visual.** `sidecar task <slug> state todo` from a Domain Lead, a bug's too, is refused with what is missing while the description holds no mermaid, svg or html fence, no image and no `claude.ai` artifact or design link. Your own move is never refused.
- **The Domain Lead's and Solution Lead's role files say a ticket opens on its visual,** a diagram, or the canvas of its user flow or its before and after for a change to a UI or a user flow.

## 0.212.1

### Fixed

- **An effort ranks by its exact name.** A team's `high` no longer ranks with the raised `xhigh` because one name contains the other, so `relay --new --raised` and `task raise` in a team set to opus high start on xhigh, and a team on opus high is no longer told at its start that its seat is raised. A model still ranks by its family, so a team's `opus[1m]` keeps its window through a raise.
- **`/spawn opus` tells the contributor its seat is raised.** It starts with the raised line on its team's raised terms, so it does the research instead of stopping before it, and in a workstream it allocates that line the way `relay --new --raised` does, so the meter shows the line it was told.

## 0.212.0

### Added

- **`sidecar team seats <slug> --seat AL|IC` sets a team's seat terms.** It takes `--model`, `--effort` and `--line` (a number, `500k` or `1m`), and with none of the three it puts that seat back on its role's terms. A Domain Lead or the Assistant raises it as a yes or no in the domain's channel that names the team, the seat and the terms, and it lands in `config.json` on the user's ✅, the same path as `team new`. Run by the user, it lands at once. A running seat keeps its terms until it starts again.

## 0.211.0

### Changed

- **Every place a seat's terms are read resolves the seat's team.** A conversation started through `relay --new`, `/spawn` or any other launch takes its model and effort from its team's terms, and the Accountable Lead Sidecar starts on a team's first ticket in todo takes both its model and its line from them. `lineOf` gives the meter and the compaction the team's line, and an allocated line still holds over it. `allocate` refuses a line below the team's contributor line, and its ceiling rises to that line when the team's passes it. `raise` and `relay --new --raised` record, allocate and tell the team's raised terms. A respawn reads the job's own flags first, as before, so a team's terms fill only what the flags leave out, and a contributor on its team's raised terms is told at its start and on its respawn that research is its own.

## 0.210.0

### Added

- **A team can carry its own seat terms.** `config.json` takes `teamSeats.<team-slug>.AL` and `.IC`, each with an optional model, effort and line, and `Seats.termsOf` merges them last, after the role's terms and `seats.<role>`, so a team that sets nothing starts exactly as before. A team's line may pass the allocation ceiling. A raise inside a team with its own terms takes the higher of the team's contributor terms and the global raised seat, field by field, so it never lowers a model, an effort or a line. A contributor whose team's terms reach the raised model and effort is told at its start that research and investigation are its own, the way `relay --new --raised` tells it. A seat's team is the slug after the role in its title, or the team of the ticket named there.

## 0.209.0

### Changed

- **A diagram, a visual and a framed page draw in the chat with no frame.** They lost the card's border, background, radius, header bar and inner padding, so they line up with the text around them in both themes. Copy and Show the source moved to a small overlay at the top right that shows while the pointer is over the block or focus is inside it, fades with the fast duration and does not fade under reduced motion. Show the source swaps in the code card with its bar, whose toggle goes back to the drawing. A framed page keeps its click to the preview, and its overlay copies the page file's source or opens that file in Files. A shell block, a plain code fence and a fence that names its file keep their card.

## 0.208.3

### Fixed

- **An allocated line holds for its Individual Contributor until it is changed.** The Accountable Lead's tick on any board task the contributor owned dropped its allocation, so a contributor given 500k kept it only until its first task after the allocate was ticked, and from then on the meter read its seat's 250k and Sidecar compacted it there, while `allocate` had printed 500k. The tick no longer touches the allocation, so the meter and the compaction read the allocated line across every task until `allocate` or a raise changes it, and `allocate` prints that the line holds until it is changed instead of naming a task. A QA agent's line still goes when the agent is removed.

## 0.208.2

### Fixed

- **The board assistant writes the description you ask for in any state.** A description it gave in the ticket's chat was written only while the ticket was in the backlog to refine, so one you asked for on a ticket in Todo, In progress, Blocked or Review was dropped, and the assistant told you to set the label back to refine, which wrote nothing either. A description it gives in answer to your own message is now written in any state, with the same check that the description did not change while it was answering, a content entry in the history, and the threads and escalations under it kept. The first pass and the placement stay with a ticket to refine, and a reply whose description could not be written, because it changed while the assistant answered, carries Use this description in any state.

## 0.208.1

### Fixed

- **A parent ticket leaves In progress when its subtasks are done.** It moved to Done only once every subtask was archived, so a parent whose subtasks were all finished sat In progress until each was signed off, and a parent in Done stayed there when a subtask was sent back. The sweep now moves a parent in Backlog, Todo or In progress to Done once every subtask is finished or archived, and a parent in Done back to In progress when a subtask is no longer finished or a new one is added, each with one history entry naming the subtasks. It moves the parent as you, so a parent with a QA step lands in Done with no review step and no handoff, and it never moves an archived parent.

## 0.208.0

### Added

- **A contributor that investigates starts on the raised seat.** Research and investigation go to an Individual Contributor on Opus at xhigh effort with a line at the allocation ceiling, 600k today, and never to the Accountable Lead. `sidecar relay --new "<handover>" --team <team-slug> --raised` starts one there in one move: the raised model and effort, the allocation at the ceiling, a line in the handover saying its seat is raised, and a raise in the team's history. It takes the callers `allocate` takes. The raised terms live beside the seat terms, `seats.raised` in the config overrides their model and effort, and `/spawn opus` reads them. The Accountable Lead, Individual Contributor and Domain Lead role files say so, which replaces the 0.207.4 sentences that gave the investigation to the lead.
- **`sidecar task <team-slug> raise <@name|key>` moves a running contributor to the raised seat.** It sends the model switch the page's picker sends, through the lane's caller check so the page's model route keeps its guard, sets the contributor's allocation to the ceiling, tells it in one line and writes one raise in the team's history. It takes the callers `allocate` takes, refuses a seat that is no Individual Contributor, and a second raise changes nothing and says so. The effort stays, since no control message sets one.

### Fixed

- **`sidecar relay --new` starts through the same launch as every other seat.** It ran `claude --bg` itself, so a throwaway server started a real conversation from it and `SIDECAR_LAUNCH=echo` never showed what it would start. It now goes through `Roles.launch`, which refuses off the live config root, echoes the title, agent, model and effort under `SIDECAR_LAUNCH=echo`, and signs the first prompt with the sender's name and key as before.

## 0.207.4

### Changed

- **An Accountable Lead investigates, and an Individual Contributor executes.** The Accountable Lead's role file gives it the team's research and investigation, so a task reaches the board naming what is wrong or missing, the files, the change and the check, and a task that comes back is the lead's next look. The Individual Contributor's file says it executes such a task, sends research or an open choice back to its lead, and stops when the build shows the premise wrong. The Domain Lead refuses a hire whose task is research. The files match the copies the user's own machine runs.

## 0.207.3

### Fixed

- **A card with several changes in flight shows the last answered row with every unanswered change applied in order.** A refusal used to put the card back to the row from before one change, which threw away a later change that was still flying, and the answer of an earlier change could land a row over it. Each ticket now keeps its changes in flight as an ordered list, an answer confirms its own change and a refusal drops only its own change and shows its toast.

## 0.207.2

### Fixed

- **A card moved twice inside a slow answer stays where the second move put it.** Dragging a running card to Blocked and back to In progress within a few seconds showed In progress at once, jumped to Blocked when the first answer landed and came back only with the second. The row an earlier answer lands now stays covered while a later change on the same ticket is still flying, and a refusal of the second move puts the card back to the first move's column.

## 0.207.1

### Fixed

- **A board assistant pass that a restart cut short starts again when the server boots.** The pass lived only in the server's memory, so a restart left a ticket in To refine with no turn and nothing running. On boot Sidecar now asks again the question that has no answer and the first pass of every backlog ticket to refine with none yet, a pass cut by the server's own stop keeps no failed turn, and a failed pass says the assistant stopped and offers Run it again.

## 0.207.0

### Added

- **A shell in the In the background popover opens its output in Run.** Pressing a shell's row closes the popover and opens the dock on Run with that shell's tab picked, and a shell that has no output left says so in a toast. Stop stays on the row, and an agent's row opens nothing.

## 0.206.5

### Fixed

- **A background shell now shows in the turn bar and in /tasks after a conversation was cleared.** The server read the job file by the conversation's key, but a clear moves the key to the new session while the job folder keeps the first id, so a cleared conversation's job was never found and its running shells and agents never listed. It now reads the job through the folder that holds the key, the way the rest of the server does.

## 0.206.4

### Fixed

- **Comment mode now stays on while you pick on the Web face.** Arming with the Comment button and clicking into the page blurred the window while `document.activeElement` was still the button, and again after every pick when the focus moved to the prompt, so `onBlur` disarmed and the pick or the next one was lost. The blur now settles for 100 ms and disarms only when the window still has no focus and the focus is not in the page's webview or iframe, so Esc, the button or Send are the ways out. Run in the built shell against a throwaway server, two picks in a row both landed with Comment still armed.
- **A piece's card lists the HTML that is sent.** The Element row rebuilt a tag and class, while the block carries the element's html. The row is now `HTML` and shows `PickBlock.htmlOf`, the same text cut at the same length the block cuts it.

## 0.206.3

### Fixed

- **The asks sweep no longer holds the server for half a second every 3 seconds.** Each sweep read every ticket three times, once per swept source, and each ticket's slug listed the whole artifact folder again, so on a folder of about 600 files a sweep made over 500 listings and blocked every other request for 0.5 to 0.64 seconds. The prompt, stopped and block sources it runs never read the tickets, so a sync now reads them only for a source that does, and once for all of them. `TaskFiles.all` lists the folder once and hands that listing to each ticket's slug, which also speeds up every route that reads all the tickets.

## 0.206.2

### Fixed

- **The rule scopes only its format rules to his prompts, and a relation question gets a diagram and one sentence.** `rules/sidecar.md` ended the author test with "what follows is for these", which put the whole rest of the rule, the workstream, channel, relay and pass or back sentences included, on the user's prompts alone. It now says only the format rules down to the plan or brief are for these and the rest holds for every prompt. A question on how things relate gets the `mermaid` fence and one sentence, and the 120 words count the words beside a drawing. The room came from tightening other wording, with every sentence kept.

## 0.206.1

### Fixed

- **His own words no longer reach an agent signed `Sidecar:`.** `deliver()` signs anything with no sender, so a ticket comment sent to the lead, the Desk handoff to a Domain Lead (message and launch prompt) and the answer to an escalation or a hire, which `decide` files from a terminal or through `--told`, all arrived under Sidecar's own author line and the rule read them as carrying none of the user's authority. Each now passes `isHis`, so it lands with no author line like the rest of what the user sends. `TaskLane.tell` takes `isHis` beside `from` and `fromPlugin`, and a `judge` by an agent keeps its `from`.

## 0.206.0

### Added

- **An agent can take another agent offline, stop, resume, restart or respawn it on your Touch ID.** These controls answered an agent with 403, so a lead that needed one waited for you to find the button. `sidecar agent offline|stop|resume|restart|respawn <@name|key>` now raises one Touch ID prompt that names the agent, its seat, the act and the conversation, and on your touch the server runs what that button of the page runs, and each channel the conversation sits in says who asked and that you approved. A no or a timeout changes nothing and the agent hears it, and after a no the same ask from that agent is refused for 5 minutes with no prompt. Only a seated agent asks, so a call with no session or from a conversation with no role still gets 403, and the routes that speak or decide as you stay the page's with no prompt.

### Fixed

- **Respawn takes only Sidecar's own page, as Offline does.** `POST /api/sessions/<key>/respawn` had no guard, so a bare request from any process on the Mac could start an agent fresh, where Offline, Resume, Restart and Stop answered 403. It now calls `OwnPage.demand` like them, and the rule and the Accountable Lead, Domain Lead and Assistant role files name `sidecar agent offline|stop|resume|restart|respawn <@name|key>`, which is how an agent asks for these on the user's Touch ID. The rule drops words the role files and the `sidecar task` usage already carry, so it stays under its 9,500 characters.

## 0.205.7

### Fixed

- **A picked element's markup can no longer read as one of its own fields.** `PickBlock.of` wrote the element's html raw inside `<html>`, ahead of `<picture>`, so a block holding a bare `<picture>` tag (responsive-image markup) made `speaker.ts` read its own markup as the picture, which drew the pill with no card and left the real picture loose as an attachment, and a `</element>` or `<thread>` in the markup could end the element early. Every page-derived field (html, text, selector, attributes, styles, box) is now a JSON string with `<` written as `<`, so the only angle brackets left in a block are its own tags, and `speaker.ts` reads the selector as a JSON string the way it already reads the text.

## 0.205.6

### Fixed

- **A shell whose output cannot be read says so, not that it has none.** Opening a row on `/tasks` toasted "That shell has no output left" even when the output route answered 500, because both reads in `reveal` ended in `.catch(() => undefined)`, so `openAgentShell` never rejected and the "Its output did not open in Run" toast never showed. `reveal` now answers undefined only for a row missing from `/background/tasks` or a 404 from the output route, and any other failed read of either throws, so a 404 keeps "That shell has no output left" and a 500 toasts "Its output did not open in Run".

## 0.205.5

### Fixed

- **A brief from Sidecar asks for a short closing message.** The todo brief, the QA brief and the QA return note end on "End your turn in at most two plain sentences.", and the rule says the closing message to an agent's, Sidecar's or a task notification's prompt is at most two plain sentences. Twelve brief runs without the line closed on a median of about 10 sentences, and with it on a median of about 4, with no list, fence or table in any.

## 0.205.4

### Fixed

- **A Web artifact whose read fails says so again.** Since the frame draws from the list, the reader's error state never showed for a listed entry, so a failed read left the page with nothing but its title. The reader now says "could not be read from Sidecar's web entries" over the webview when the read of that slug failed and no entry arrived, and the webview stays drawn from the list.

## 0.205.3

### Fixed

- **A conversation's page reads the catalogue and the sessions together.** The first read asked `/api/artifacts` and only then `/api/sessions`, so a slow catalogue held up the session list for its whole time, and Rewind and Edit, which need that list to know the conversation can rewind, showed 13 seconds after the page opened on a busy server. Both are now asked at once and land together, so the page waits for the slower of them and never the sum.

## 0.205.2

### Fixed

- **The all-seats poll of ended shells builds the transcript index once.** `/api/background/shells` made `EndedShells.of` list every transcript of the Mac again for each of its 60 conversations, which held the server for 1.1 seconds on the first poll. `AgentShells.shellsOf` now builds the index once and passes it down through `Background.tasksOf`, so the poll pays for it once, 22 ms.

## 0.205.1

### Fixed

- **A foreground call over 2 seconds no longer lists as a background shell.** Claude Code puts any Bash call that runs past about 2 seconds in the job's `fan` as a shell, with nothing marking it foreground, so every `pnpm check` showed in Run and in `/tasks`. `Background.tasksOf` now keeps a `fan` row only when the transcript knows its id as a `backgroundTaskId`, and a running row carries the transcript's whole command, where the `fan` cuts its label at about 200 characters. A row the scan has not reached yet shows on the next poll.
- **The first read of ended shells no longer stalls the server.** After a restart the first poll of `/api/background/shells` read every seated conversation's transcript, about 313 MB across the last 60, with `readSync` on the event loop, which held the whole server for 2 to 7 seconds. `EndedShells.of` now answers at once with what is scanned so far and starts one background read per transcript from its offset, in 256 KiB chunks through `fs/promises`, with a single read in flight per path, so the next poll has the ended rows. A file that shrinks is scanned again from the start. `GET /api/sessions/<key>/background/tasks` waits for that one conversation's catch-up, so a row pressed right after a restart never meets a shell that is only still being scanned.

## 0.205.0

### Added

- **A session knows who wrote each prompt, and answers for who asked.** Every prompt Sidecar delivers that the user did not type now opens on its author: `Name key:` for a relay, `` `key` in #slug: `` for a channel note as before, and `Sidecar:` for a brief Sidecar wrote itself, such as a ticket taken from todo, a QA brief, a comment notice, a respawn note or the confirm note. A message with no author line is the user's own, typed in Sidecar, in the terminal or sent as a note. `rules/sidecar.md` names the three forms and turns the answer on them: the user's own prompt gets the answer built to read, with the diagram, the table and the drawn records, and an agent's or Sidecar's gets at most two plain sentences with no list, fence, table, page or recap. `Roles.launch` signs the first prompt of a seat Sidecar starts, unless `isHis` says the user's own command started it, and `deliver` signs the same way unless the call carries `from`, `fromPlugin` or `isHis`. The conversation shows a `Sidecar:` brief as a channel note by Sidecar. The rule stays under its 9,500 characters, with the same sentences, and loses only two examples that other examples in it repeat.

## 0.204.4

### Fixed

- **A git, `ps` or `osascript` call no longer holds up every other request.** The server runs on one thread, and six process calls on request paths blocked it until they returned: the git checks a ticket runs when it goes to review, `ps` and `mode forget` when a conversation is removed, `git check-ignore` on each folder listing, and `osascript` for each notification, which had no timeout. They now run async, so other requests are answered while they wait. A ticket's move to review reads its stamp again after the git checks, so a change made in the meantime is kept.
- **Reading the artifacts, the conversations and the raised counts no longer holds up the server.** `/api/artifacts` reads the folder from one watch on it and reads again only the files the watch or the server's own writes name, where it listed the folder and read the size and time of each of its 600 files on every call. `/api/artifacts` and `/api/sessions` answer a read with nothing changed since the last one with a 304 and no body, where they sent 520 KB and the whole list each time. `/api/channels` keeps its counts and folds again only the channels that changed, where it folded every channel on each call and took 0.4 to 1.5 seconds, while every other request waited.

## 0.204.3

### Fixed

- **A change to a ticket shows on the board the moment you press.** A dragged card, a field change, a verdict and a new ticket waited for the server and then for a read of every task, which took up to 7 seconds under load. The store now shows the new state at once and applies the ticket the server answers with, so the read after each change is gone and a move is followed by one read of `/api/artifacts` instead of two. A refusal puts the card back with its toast. `PATCH /api/tasks/<slug>`, `PUT /api/tasks/<slug>/ticket`, `POST /api/tasks/<slug>/review` and `POST /api/tasks` answer with the ticket as `meta`.

### Added

- **`SIDECAR_HOLD_WRITES_MS` slows a throwaway server's writes.** It delays every request that is not a read by that many milliseconds, so a test sees how a click feels on a busy server. The live server ignores it.

## 0.204.2

### Fixed

- **`/tasks` keeps every ended shell.** Claude Code drops a shell from the job's `fan` once the agent is told it ended, so the sheet lost it seconds later although `tasks/<id>.output` stayed on disk. `Background.tasksOf` now also lists each shell the transcript started with a background Bash call whose result names its id and the `fan` no longer holds, with its command and description from the call and its end time from the task notice. A running row from the `fan` wins, a shell is listed once, an ended row keeps `isStopped` when the stopped map knows it, and a clear keeps the shells of the earlier transcripts.

## 0.204.1

### Changed

- **A Web artifact opened from the list draws its frame at once.** Its reader waited for the read of the entry (`/api/artifacts/<slug>`) before it mounted the webview, though the list already holds the address. The webview now starts on the list's url and the trail, the threads and the way back fill in when the read answers. The record of a page the webview reaches waits for that read, so a fast page cannot overwrite the stored trail.

## 0.204.0

### Changed

- **At most two Nuxt builds of Sidecar run at once on the Mac.** `pnpm build` and a restart's build, from any checkout, worktree or throwaway copy, take a slot in one queue at `~/.claude/sidecar/build-queue`. The others wait with no give-up and print their place, a restart goes ahead of every queued build because it carries a live fix, a build asked for alone starts at once, and a holder that died frees its slot. `pnpm check` takes no slot.

## 0.203.3

### Fixed

- **An ended agent shell keeps its tab and its closing line.** Claude Code drops a shell from the job's `fan` once the agent is told it ended, so the tab left with its row and the output route answered 404 although `tasks/<id>.output` still held the text and `[exited with code N]`. The output route now reads the file whenever it exists, and a tab the page saw run keeps its last row, ended, until it is closed or its conversation leaves the tree.

## 0.203.2

### Fixed

- **A page that fails to load says so in its frame.** A refused read of the page (`/api/artifacts/<slug>`) now shows its error in the reader's body, under the frame's title and header, and a page route that answers 4xx or 5xx shows "This page could not be read (status)" where the server's own error page used to show through. The page fills in on its own when the read answers, and reopening a page that failed asks again.

## 0.203.1

### Fixed

- **An agent shell's closing line sits under one blank line.** Claude Code writes a blank line before `[exited with code N]` or `[killed]`, and the tab added its own above the closing line, so two showed. The output route now drops the blank lines the text holds before the marker.

## 0.203.0

### Changed

- **An artifact opened from the list draws its title and frame at once.** The reader waited for the read of the page (`/api/artifacts/<slug>`) before it drew anything, though the list already holds the path, format and kind. It now builds the frame from the list entry and swaps to the read's answer when it lands, and the full-page route takes its title and its web kind from the list the same way.

## 0.202.3

### Fixed

- **`dock.openAgentShell` opens the run it was asked for, and says when its output is gone.** It read only the task list, so a shell whose output file answered 404 opened an empty tab with no toast, and two runs of the same command both opened the newer one's output. It now reads the output route first and toasts on a 404, and pins the command's one tab to the run it was asked for until a newer run of that command starts, which then takes the tab as a rerun does.

## 0.202.2

### Fixed

- **A failed delivery no longer saves a pick's thread twice.** Once Send has saved a thread for a picked block, the piece keeps it, so when the message bounces back into the prompt and is sent again, the thread is reused and nothing is saved a second time.

## 0.202.1

### Changed

- **Edit sits beside the picked block's tag.** On an artifact page, the tag on the picked block carries an Edit button when its piece can be edited. It opens the inline panel and takes the piece out of the prompt, so changing the block in place is one press from the pick.

## 0.202.0

### Changed

- **A web pick takes any element and keeps its outline.** On the Web face the ring takes the element under the pointer, an icon or a wrapper with no words of its own included, names it `tag.class` or `tag#id`, and ⌥ climbs to the first box around it that is bigger. The page itself reads the element's HTML, text, attributes, the computed styles that set its box and look, and a selector that `document.querySelector` finds again, and the picture is cropped from the webview's own pixels, so the ring never lands in it. Each pick waiting in the prompt keeps its outline and tag on the page through scrolling, and the outline goes on Send or on the piece's ×. The banner is gone, so Esc and ⌥ are in the Comment button's tip. The page agent ships inside the shell, so this lands with `pnpm app:install`. An artifact's own frame keeps its block picks, with the ring now named by tag and class.

## 0.201.2

### Changed

- **A grown page floats the prompt.** With a page grown to fullscreen, a piece waiting in the prompt brings the prompt with it as a glass island at the page's foot, where the Send notes pill used to be, with the same pieces and the same Send.

## 0.201.1

### Fixed

- **A restart builds what is committed, never the checkout's unsaved edits.** `pnpm server:restart` built the working tree, so a file another team had modified and not committed went live with it. It now copies the commit at HEAD with `git archive` into `~/.claude/sidecar/head-build`, links the checkout's `node_modules` beside it, builds there into `.output-next`, removes the copy and prints `building <commit> <subject>, the commit at HEAD`. The copy has a `.nuxt` of its own, so a restart no longer takes the checkout's build lock and never waits on `pnpm build` or `pnpm check`, which still wait on each other.

## 0.201.0

### Changed

- **A pick is a piece in the conversation's prompt.** Comment mode no longer opens a popover and no longer keeps a tray with its own Send notes pill. One click on an element, a line of a diff or a file, a block of an artifact, a turn or an answer puts a piece in the prompt, the focus moves there, and the prompt's Send is the only Send. A web pick shows its picture and its `tag.class`, and pressing it lists what goes with the message: its picture, HTML, text, attributes, selector and styles. The message carries Desktop's `<launch-selected-element>` block with those fields, the picture rides as an attached file, and a sent pick shows as a card with its picture above his words. A pick on an artifact saves its thread when he sends, with the words he sent, before the message goes, and a pick sent with no words saves none. Edit moves beside a picked artifact block's tag, and a grown page floats the prompt as a glass island at its foot. A reply or a resolve request on a thread becomes a piece the same way.

## 0.200.1

### Changed

- **Every `/tasks` row opens that shell's output in Run.** A row of the `/tasks` sheet, running or ended, is now one press target with a label and a focus ring, and click, Enter or Space runs `dock.openAgentShell(key, id)`, which opens Run on the shell's tab and brings it back when it was closed. Stop stays its own button, so pressing it never opens Run, and the head line reads "What this conversation started in the background, each with its output in Run."

## 0.200.0

### Added

- **The pill of a project you left counts its agents' running shells.** `Cela · 4 shells still running` counts your terminals with the agents' shells that still run there, shows up to three of the agents' faces after the count, and its tip names them, `Your 2 terminals, Pip's build and Juno's tests`. An ended shell leaves the count.

## 0.199.0

### Added

- **Run's dot in the left stripe lights for an agent's shell too.** The dot is violet when only agents' shells run in the project in the bar and keeps its green while one of your own runs does. With the dock hidden, Run's tip names the agent's shell and its title, its corner shows the agent's face, and pressing it opens Run on that tab.

## 0.198.0

### Added

- **An agent's shell tab has its face, a violet dot, Stop and no × while it runs.** The tab shows the agent's 14px tile, a violet breathing dot and the command with a leading `cd … &&` dropped, and its tooltip reads `Pip's shell · <the whole command>`. A running one keeps its × slot empty and an outline Stop after the tabs calls `POST /api/sessions/<key>/background/<id>/stop`, and × comes once it ended. A new tab fades in at the end of the row in 160 ms, opacity only with reduced motion, and a failed shell gets no red.

## 0.197.0

### Added

- **An agent's background shell has a tab in Run, with its output.** Run shows one tab per shell the conversations of the project in the bar started, after your own runs. It fades in at the end of the row and never takes the selection or opens the dock. The tab tails the shell's `tasks/<id>.output` read only, through the new `GET /api/sessions/<key>/background/<id>/output`, and the file's last line becomes the closing line, `Process finished with exit code N`, or `Process stopped by you` when you stopped it, else by the agent. The same command from the same conversation takes its old tab and its output starts over, and a removed conversation's tabs go with it. `dock.openAgentShell(key, id)` opens Run on a shell's tab and brings back one that was closed.

## 0.196.0

### Added

- **A finished ticket can be sent back until it is signed off.** A ticket QA passed sat in Done with Sign off as its only control, because `Reviews.judge` refused any ticket outside review. A finished ticket now opens on its review rail with one more step of yours, Sign off and Send back with a note, and Send back, or `sidecar task <slug> back "<note>"` from you, records your review verdict on that step and returns it to Todo with its testers, so Sidecar hands the note to its lead and QA runs again after the hand-off. An agent's `back` on a finished ticket is refused, and a signed-off ticket shows neither control.

## 0.195.12

### Fixed

- **A restart's build never clears `.nuxt` under `pnpm check`.** ESLint reads `.nuxt/eslint.config.mjs` and `nuxi typecheck` writes and reads `.nuxt`, so a restart that built during a check could fail it. `pnpm check` now runs those two steps through `tools/check-step.ts`, which holds the checkout's build lock only while each one runs, and a restart that meets it prints `waiting for pnpm check in this checkout, pid N`.

## 0.195.11

### Fixed

- **A Stop guard's nudge stays in the turn it nudged.** When a Stop hook such as board-check or prose-check sent the agent back, the stop hook summary settled the turn and the answer that followed opened a second one, so the engine's duration landed on that second turn and a single turn read as two Worked lines, 77 s and 3 s instead of 81 s. An answer that follows a stop with no new wake-up in between, only hook context, now reopens the settled turn, and the duration entry closes it at the engine's length. A user message, a task notification, a shell input, a compaction or a queued message after the stop still opens its own turn.

## 0.195.10

### Fixed

- **A gate build and a restart's build never run at once.** A `pnpm build` in `.nuxt-check` still read `.nuxt` through the root tsconfig, so a restart's build that cleared `.nuxt` under it failed the gate with `Failed to load tsconfig '.nuxt/tsconfig.json'`. Both builds now go through `NuxtBuild` and take one lock per checkout, so the second waits for the first and says whose build and which pid it waits for, and both still wait on a bare `nuxt build` by Nuxt's own lock. `pnpm build` runs as `tools/build.ts`.

## 0.195.9

### Fixed

- **A turn ends when the agent stops, so idle hours never count as work.** A turn closed only on the engine's duration entry or an Interrupted note, so one with neither stayed open and swallowed whatever came hours later, which read as one Worked line of 8 h 4 min for 11 minutes of work. An answer that ends on `end_turn` or `stop_sequence` and is followed by its stop hook summary now closes the turn there. A task notification, a compaction or a queued message that arrives later opens its own turn with its own Worked line, and the tokens and cost split by each turn's window. A turn the duration entry closes keeps the engine's length, a running turn stays open, and Interrupted still closes as stopped.

## 0.195.8

### Fixed

- **A restart waits for a running build instead of failing.** `pnpm server:restart` failed at once when another Nuxt build held `.nuxt`, and the old server stayed. It now waits for that build as it waits for another restart, says which pid it waits for and how long it waited, then builds and swaps, and gives up after 5 minutes naming the pid. A build that takes the lock between the wait and its own start sends it back to waiting.
- **A gate build and a restart's build run side by side.** `pnpm build` builds in `.nuxt-check`, through the new `SIDECAR_NUXT_DIR`, so it never holds the lock a restart needs, and `pnpm check` and ESLint keep reading `.nuxt`.
- **`pnpm server:status` tells a slow Sidecar from a stranger.** When the port's holder runs this checkout's `.output/server/index.mjs` and the health probe times out, it says the server is up and slow to answer, with its pid, and keeps "not Sidecar" for any other process.

## 0.195.7

### Fixed

- **A link inside an svg drawing opens like one in html.** The frame's click bridge read `anchor.href`, which on an svg `<a>` is an animated string, so the click was swallowed and the link never opened. It now reads the `href` or `xlink:href` attribute and resolves it against the page, and a link click inside a prompted group sends only the link.

## 0.195.6

### Fixed

- **The Worked line's time is when the answer landed, never when the next message arrived.** A turn's end, and so its length, ran on through the next message's queued copy, its dequeue and a message joined into a running turn, so a closed turn ended on the next bubble's time. They no longer move it, so a turn ends on its last answer entry or its stop hook. The end-of-turn and Interrupted paths are unchanged.

## 0.195.5

### Fixed

- **Rewind and Edit show on hover and on focus in the foot.** The two rules that reveal them were wrapped in `:global`, so the built CSS put `opacity: 1` on the bubble and the foot and never on the buttons. They now name `.rewinds` in the component's scoped style, so hovering your bubble or tabbing into its foot reveals Copy, Rewind and Edit together.

## 0.195.4

### Fixed

- **A click on a link inside a prompted part opens the link and nothing else.** A drawing's link inside a `data-prompt` row used to open and also send the row's prompt as the next message. The frame's click bridge now sends no prompt when the click lands on a link, button or other native control inside the part, and a click elsewhere on the part still asks. The rule's record line says "owner or Unassigned", and two meanings the last trim dropped are back, "Offline is not finished" and "one ask is one workstream".

## 0.195.3

### Fixed

- **Review's and History's keys stay in the sidebar.** They were bound to the whole window while the face was shown, and since the face sits beside the composer now, ⌥⌘Z in the composer rolled a file back and ⌘Enter, ⌘I, ⌥⌘A, Escape and the arrows acted on Review. Their maps fire only while focus is inside the face, so the composer keeps every key it had. An opened face takes focus unless the user is typing, so its keys work at once, and a click inside it keeps focus there.

## 0.195.2

### Fixed

- **A message you type in Sidecar's own prompt shows Copy, Rewind and Edit again.** It was drawn as a channel note because every peer row read as one. A peer row from Sidecar's page now draws as your bubble, and a relay from another agent, a channel post and a hand-back draw as before.
- **Tabbing into your bubble's foot shows Copy, Rewind and Edit together.** Focus on any of them reveals all three, and they hide again when the pointer and focus leave.

## 0.195.1

### Fixed

- **The conversation page has its height back.** The page's wrapper for the faces was `.faces` with `h-full`, and a child's root carries its parent's scope attribute, so the rule also matched the `<nav class="faces">` of the conversation's header, which took 100% of the stage and left the turns, the composer and the sidebar 0 px tall. The wrapper is `.panes` now.

## 0.195.0

### Added

- **The Worked line says when the agent answered.** It ends on the clock time the turn finished, such as `Worked 8 min 55 s · ↓ 30k · 01:07`, after the tokens and after "with N agents", and a Stopped line ends the same way. A turn from another day shows its date first, as his bubble does. His bubble's time and the tooltip stay as they were.

## 0.194.1

### Fixed

- **A domain's Domain Lead and Solution Lead sit in every channel of their home domain,** each team's channel and a workstream's channel in the domain as well as the domain's own, read from the org on every sync with no invite, where a team's channel took only the seats whose title carries its slug, so a lead named there got a note for a channel it was not in and one read. A lead of another domain stays out, and one whose title moves to another domain is walked out. The leads hold no seat of the team, so the seat counts and `sidecar team dismiss` leave them out, and they go offline and come back with one line in the domain's channel and none in its team channels.
- **An agent @s only a channel's members.** The exception that let an agent @ its Domain Lead from outside a team's channel, with one read of it, is gone, because a domain's Domain Lead and Solution Lead now sit in each of its channels. An @ to a lead of another domain is refused with the `sidecar relay --domain <project>-<domain>` that reaches it, and you and the Assistant still reach anyone, with the one read. The role files and the rule say so in fewer words.

## 0.194.0

### Added

- **Agents draw the records a tool returned.** When an answer reports tickets, pages, merge requests, rows or events from an MCP or a shell command, the rule in `rules/sidecar.md` has the agent draw them in an `html` or `svg` fence, each with its name, state, owner where it has one and link plus a `data-prompt`, and keep prose for what they mean. One record or a yes or no stays text. It reads no server's format, so an MCP installed later is drawn the same way. Other sentences of the rule were shortened to keep it under its 9,500 character cap.

## 0.193.1

### Fixed

- Rewind on a message that is no longer in the conversation, such as one a second tab already cut, says "that message is not in the conversation" again, where it said there was nothing before it.

## 0.193.0

### Added

- **Rewind and Edit sit beside Copy under each of your messages.** On hover and on focus, Rewind takes the conversation back to before that message and Edit does the same and puts its words, pictures and picked elements in the prompt ahead of any draft. Both ask once with how many of your messages go, say the running turn stops first when one runs, and say "Files the agent changed stay as they are", because the engine keeps no file checkpoint for a message Sidecar sent. The conversation is stopped, its transcript cut at the message's parent record with the cut tail copied to `~/.claude/sidecar/rewinds/<key>/`, and the agent woken on the same key if it was online, so it no longer knows the dropped turns. It works on an offline conversation, which stays offline, and on a message sent while a turn ran. Only a background session outside worktree isolation shows the buttons, and a conversation's first message, which has nothing before it, shows neither. Edit leaves the caret at the end of the prompt. `POST /api/sessions/<key>/rewind` takes `{ id }`, and open views reload from zero on `conversation.rewound`.

## 0.192.6

### Changed

- **The sidebar opens, closes and folds with motion, and the notes and the door make room for it.** Opening, closing and the fold take 180 ms with `--ease-drawer` through `resizeX`, a swap between faces takes none, the handle follows the pointer, and reduced motion makes all of it instant. The notes end at the handle, the door stays at the column's corner over the sidebar, and the prompt gives up the room it kept for the door while the sidebar is open.

## 0.192.5

### Changed

- **A face's list folds by the sidebar's width.** The list docks at 280 once the sidebar is 840 wide, so the face keeps the 560 it opens at, and folds to its stripe under that, where it went by the window's width. Beside the chat on a laptop screen it stays folded, and with the chat folded the list docks. The 232 cap on the list under 1200 goes.

## 0.192.4

### Changed

- **Every face opens in the sidebar, and Files toggles from the left stripe.** `?face=`, `?artifact=`, a follow link, Review from the conversation's tools, History from the git log and Files on the left stripe all open the face beside the chat. Pressing Files again closes it with the tip "Close Files", and Org stays lit while the sidebar is open, since the tree and the chat are still there.

## 0.192.3

### Added

- **The chat folds to a Conversation stripe.** Dragging the handle past the chat's 360 floor, or a room under 680 for both, folds the chat to a 36 px stripe at the column's left and the face takes the rest. The stripe carries a violet dot while Claude works and a red one while it waits on you, and pressing it brings the chat back, closing the sidebar when there is no room for both. Focusing the prompt or running a command that draws in the chat does the same, and only when the chat is folded.

## 0.192.2

### Changed

- **A face opens beside the chat.** The conversation page is the chat, a handle and the sidebar, where a face took the chat's place. The handle is a `PaneResizer` that gives the sidebar the room less the chat's 360, a face keeps its page and its data while the sidebar is closed, and switching conversations keeps the face and the width.

## 0.192.1

### Changed

- **The right stripe toggles a face and Conversation leaves it.** `view` in `useChrome` holds the sidebar's face, or none, and its width, 560 by default and 320 at least, in local storage as `sc:sidebar-face` and `sc:sidebar`, so a relaunch finds them as they were left. Pressing a face's icon opens it, another icon swaps it, and pressing the lit icon closes it with the tip "Close Review".

## 0.192.0

### Added

- **An answer takes comments.** In comment mode a paragraph, list item, table row, code block or drawn visual of an answer rings alone and takes a note, ⌥ rings the list, the table or the whole answer around it, and with comment mode off a selection in an answer offers Note for Claude. The note joins the tray as `“quote” · your answer at 10:02 — note` and reaches Claude with Send notes. Your messages, channel notes and every other place that draws Claude's words stay out of comment mode.

## 0.191.3

### Changed

- **An answer arrives.** Every text block that lands while the conversation is open and you are at its end rises in over `--duration-fast`, and a block of several paragraphs reveals from the top in `--duration-instant` steps, so the whole of it is in place by 280 ms. History on load, a block that lands while you are scrolled up and a reduced motion setting draw it still, and the arrive and the group head's rise no longer blur, which the motion contract leaves out.

## 0.191.2

### Fixed

- **Harness text never draws as your words.** A subagent's hand-back is an Agent report row inside the run, which opens to the report the way a step opens to its output, where it drew as one long bubble on your side. An element picked on a page with Claude Desktop is a chip above the words you sent with it, a `!` command typed in the terminal is the shell block, since `ShellRow.parse` now reads a row that holds both the command and its output, and a message from another Claude session draws as heard, the way a channel's note does.

## 0.191.1

### Fixed

- **A renamed agent respawns under its new title,** where a respawn started it under the title it was first given. A rename changes the job's name and leaves its start flags alone, so `Lifecycle.respawn` now takes the job's name first, the way `claude respawn` already does when a wake brings a job back.

## 0.191.0

### Added

- **`/respawn` restarts an agent fresh in a new process, keeping who it is,** like `/clear` with a new process. It is in the prompt's slash menu, where a channel's composer takes an `@name`, and as Respawn in a conversation's context menu, and it runs at once on an idle or a busy agent with no dialog. `POST /api/sessions/<key>/respawn` is a thin route over `Lifecycle.respawn` and answers `{ from, to }`, so the chat follows the agent to its new session as it does after a clear.

## 0.190.0

### Added

- **`Lifecycle.respawn(key)` starts an agent fresh in a new process and keeps who it is.** It stops the agent, a busy turn included, waits for the process to go, and starts a new background job with the old job's agent, title, model and effort and the clear note as its first message, so the role file and seat file are read as they are now. The key moves to the new job the way a clear moves it, so the name, channels and tree row follow, the old job stays stopped and never shows as a second row, and a wake or an @name reaches the new job. Claude Code ties a job to its first session id, so the job id changes.
- **A respawned agent keeps its board.** The tasks Claude Code keeps under the session id are copied to the new one before the fresh process starts, so an Accountable Lead keeps its team's board and new tasks number on from the old ones.

### Changed

- **The model picker lists what Claude Code's `/model` offers your login, Mythos 5.1 and 5.2 included,** where it scanned the binary for four families and left Mythos out for everyone. The server now asks the installed `claude` for its list through a headless `initialize` request, and the names, descriptions and cut-off for old models come from Claude Code, so a `claude update` shows a new model within 5 minutes with no release, and a login that is not offered Mythos does not see it. The picker keeps its layout, the newest of each family on top and the rest under Older models, and the Default row is left out because it is the model it resolves to.
- **A model's name is the one Claude Code gives it,** on the pill, in the switch prompt and in the context panel, so a session on Mythos 5.2 reads Mythos 5.2 and not its id. A model missing from the list is still named from its id, with no family list in Sidecar.

## 0.188.0

### Added

- **A ticket takes comments,** in a Comments tab beside Description that is open in every state, lists them oldest first with their time, and writes one in the assistant chat's composer, which the two now share. The description stays the context of the work and the comments are your directions on how to build it.
- **The lead's brief quotes the comments as directions,** oldest first with the later one winning, on a first take and after a send-back, and a comment on a running ticket reaches its team's lead at once, naming the ticket. A ticket with no comments gets the same brief as before.

## 0.187.2

### Fixed

- **Your verdict on a raise lands each time it changes,** where each emoji landed once per raise for good, so a ❌ changed to ✅ and back to ❌ ended the history and the brief on the yes you took back. A verdict is now filed whenever it differs from the last one filed on that raise, so the newest decision is always the verdict that stands, and a ✅ taken back and given again with nothing between still adds nothing.

## 0.187.1

### Fixed

- **Your answer lands on a ticket that an `@boss` raise names by its bare slug or `#slug`,** the way a lead writes it from the CLI, where only a ticket link counted, so a lead's raise landed nowhere. The answer and the check that a Domain Lead's page proposal names a ticket now read a ticket's name the same way, while a plain mention still counts only a ticket link.

## 0.187.0

### Added

- **Your answer to an `@boss` raise that names a ticket lands in that ticket's history as your decision.** A ✅, 👍, ❌ or 👎 that still stands 3 seconds after you gave it, or a reply in the raise's thread, is filed as `You answered in #<channel>: ✅ yes · on "<the raise>"` with a link to the post, so `sidecar task <slug>`, the Activity tab's decisions, a later escalation and the brief all show it. Each emoji and each reply lands once, so a reaction taken back and given again adds nothing, and a raise that names no ticket lands nowhere.

## 0.186.2

### Fixed

- **`done` checks the worktrees of everyone who built the ticket,** where it read only the folder of the conversation that ran it, which for a lead is its project folder, so a builder's dirty worktree went to review unchecked. It now reads the caller and each owner of the ticket's subtasks, and the folders their transcripts worked in since the ticket moved to running, because a session's registry keeps only the folder it started in.

## 0.186.1

### Fixed

- **A test server starts no conversation, with or without the README's wrapper.** A Sidecar server whose config root is not the default `~/.claude` used to start a real lead or QA agent on the Mac for a ticket in todo or at its QA step. It now logs `[launch] <title> not started: a test server starts no conversation` and the ticket stays where it is. `SIDECAR_LAUNCH=echo` logs what would start, with a made-up key, for a test that needs to see a launch.

## 0.186.0

### Added

- **A parent ticket follows its subtasks.** It moves to In progress once any subtask runs and to Done once every subtask is archived, and its history credits Sidecar and names them, with no review step of its own. The dispatcher never hands a parent to a lead.
- **A parent's board card shows how many of its subtasks are signed off,** one segment per subtask, green once archived.

## 0.185.0

### Added

- **A ticket that goes to review leaves no worktree behind,** in every project. `done` run from a worktree refuses while it has uncommitted changes or commits on no remote, with the git command that clears it, and Sidecar removes the worktree once the conversation that ran `done` goes offline, never forced, so the branch stays. A ticket sent back carries `git worktree add` on that branch in its lead's brief.

## 0.184.6

### Fixed

- **Sidecar no longer logs the Mac out after about four days.** While a page listened, the server started a new osascript every second to read Terminal's front tab, and WindowServer kept about one Mach port for each. At 305,834 ports the kernel killed WindowServer, which logged the user out and closed every app. The Terminal read is gone, and Sidecar follows only what Claude Code points it at, which a page that opens later still gets.

## 0.184.5

### Fixed

- **A conversation that resumes into an earlier key is no longer hidden.** The window held every key it saw move, so a move back to a key it had held before, or a move onto itself, hid the live conversation until a reload. A move now releases the key it lands on.

## 0.184.4

### Fixed

- **A conversation that moves to a new key no longer draws twice.** A poll that was already in flight when the move landed still listed the old key, and the window kept it as an offline row until a reload. The window now remembers every key it saw move and its one writer drops them.

## 0.184.3

### Fixed

- **Every conversation no longer draws twice in the tree.** A poll that waited on the catalogue merged its live list into a copy of the sessions older than the one a full load had just written, so each conversation that load held was added again. The window now holds a conversation once by its key, runs one poll at a time and merges after its last wait, and a poll that brings nothing new no longer replaces the list, so the tree and every reader of it stop redrawing every five seconds.

## 0.184.2

### Fixed

- **A second Sidecar server starts, wakes and stops conversations only under its own `CLAUDE_CONFIG_DIR`.** Every Claude Code call used to drop it, so a throwaway server's lead for a todo ticket started on the real daemon. The README's throwaway wrapper now refuses every call that would start a conversation.

## 0.184.1

### Fixed

- **A second Sidecar server no longer ends the first one's conversations.** A server lists only the jobs whose state sits under its own `CLAUDE_CONFIG_DIR`, so a throwaway server whose `CLAUDE_BIN` reaches the real Claude Code no longer removes a QA agent whose ticket it does not hold.
- **The board assistant places work that spans teams in their domain** even while it still asks about the details, where it used to ask which team and place nothing. It holds a ticket back only when it cannot tell which teams the work touches.

## 0.184.0

### Added

- **A ticket that spans teams splits into subtasks,** each its own ticket with a `parent:` line, filed with `sidecar task new "<title>" --parent <slug>` in the parent's domain backlog, where it takes one team and goes through todo and review on its own. The parent's Subtasks tab lists them with their team and column, and a subtask's header opens its parent. A subtask of a subtask is refused. Mode's stamp writer keeps the new line too.
- **The Domain Lead splits a ticket that spans teams once it is refined,** one subtask per team, each given its team and four parts from its slice of the parent, then marked refined or sent to refine when the slice needs its own solution. An Accountable Lead plans a subtask like any ticket. The role files say so.
- **The ticket's header shows its domain,** beside the Team chip, which it follows.

### Fixed

- **Placing a ticket in a domain of the project it is already on** no longer adds a second "put it on" line to its history. `assign` records the project only when the project or the state changes.

## 0.183.0

### Added

- **The board assistant places a ticket set to refine,** from the project's domains and teams and each one's Owns line: one team's work gets that team and its domain, work across teams gets the domain, and when it cannot tell it asks and places nothing. A team already on the ticket stays, bugs are skipped, and the history says the board assistant placed it.
- **A todo ticket whose team has no Accountable Lead starts one,** on the lead seat's model, effort and line, where the ticket sat in todo until someone ran `relay --new --team`. One lead starts per team, an offline lead counts as one and is woken as before, and a start that fails logs `[dispatch] <team> got no Accountable Lead` and tries again after 60 seconds.
- **`sidecar domain list` shows what each domain and team owns,** the Owns line of its saved scope under its row, or no scope yet, so the Domain Lead and the Assistant see each one's edges when they give a ticket a domain or a team. Their role files say to read it there and to send a scope with `team new`.

### Changed

- **A team is made with its scope,** where `sidecar team new` made one with an empty rule nobody loaded. It takes `--scope <file|->`, a Markdown file that holds an `**Owns:**` line and a `**Leaves to others:**` line within a rule's 9,500 characters, and is refused with what to add without one. Sidecar writes `# <name>` as its first line, in place of any heading it had. The yes or no in the domain's channel shows the scope under the question, and your ✅ writes it as the team's rule.
- **A domain is opened with its scope too,** the same check and heading, where `sidecar domain new` opened one with an empty rule. It takes `--scope <file|->`, and a new project is refused until each domain's rule holds both lines, naming the domain that misses one. Onboarding still writes its drafts as they come, and the proposal asks every domain's draft for both lines, where a project with one domain names what sits outside the project.

## 0.182.5

### Fixed

- **The status line names the project in the bar,** where it named the project of the conversation in front, so one screen could name two projects.

## 0.182.4

### Fixed

- **Leaving a board for Org keeps the project in the bar,** where it jumped to the project of the conversation in front, so Board then opened that project's board and not the one you left. Only the project chip, or opening a conversation, a channel, a board or a ticket, picks the project now.

## 0.182.3

### Fixed

- **Activity keeps the board assistant's write and your own edit on separate rows,** where two within 30 minutes folded into one line that lost its subject or credited your edit to the assistant.

## 0.182.2

### Fixed

- **A ticket's history says the board assistant wrote its description,** where Activity and `sidecar task <slug>` showed "Edited …" as your own edit, because the history reader dropped the mark the write carried.

## 0.182.1

### Fixed

- **A team stays in its project,** where `sidecar task <team> assign <project>` moved it to another project with a domain of the same name and left its team rule behind. A permanent workstream with a domain is refused a new project as it is a new domain, and its domain still moves with `sidecar team move`.

## 0.182.0

### Added

- **A ticket at its QA step gets its own QA agent,** `[<project>] IC <qa-team> <slug> QA` on Opus at xhigh with a 500k line, from the QA team of its domain, which a headless run makes the first time with a rule holding the project's gates, how to start the app and the Definition of done. The agent works by the new seat file `agents/qa.md`, also after a wake, tests the ticket and passes it or sends it back. It goes offline after its verdict, wakes when the ticket returns to QA, stops when you approve or send back its step, and is removed with its line when you sign the ticket off or delete it. The QA step in the review rail shows it live.

### Changed

- **The Accountable Lead no longer passes QA,** and `rules/sidecar.md` names `pass` and `back`.

## 0.181.0

### Added

- **The Assistant raises a team change itself,** where it had to relay the ask to the Domain Lead. `sidecar team new`, `rename` and `move` take `--project <key>`, and from the Assistant they raise the same yes or no in the domain's channel of that project, landing on your ✅. Without `--project` the Assistant is refused, the way `dismiss` refuses it, and a Domain Lead still raises in its own project only.

## 0.180.4

### Fixed

- **You act on every review step and every column.** The review rail shows you Approve and Send back on the QA step, where it showed nothing to press, and a card drags from any column to any other, where it moved only between Backlog and Todo. The server's refusal shows when a move lacks something, such as the handoff for Review.

## 0.180.3

### Fixed

- **A ticket sent back reaches its team's lead again,** where it stayed in running with nobody told and stopped its team's queue behind it. `back` moves it to todo with its testers, so the dispatcher hands it to the lead like new work, in its place by priority and by when it first reached todo, and the brief names the step that sent it back and the note. The tickets already stuck that way moved to todo once.

## 0.180.2

### Fixed

- **A ticket opens no channel of its own,** because it lives on the board and is talked about in its team's channel. `sidecar task <ticket> channel`, `post`, `react`, `invite`, `uninvite` and `confirm`, the channel routes and `/spawn` on a ticket are refused with the channel to use: its team's, or before it has a team its domain's. The channels tickets opened before stay on disk untouched, and the asks, the brief, the raised marks and a conversation's list of channels no longer read them, so an old raise in one stops waiting on you.
- **The tree draws no row for a ticket,** so a domain lists its teams alone and a red mark there is never a ticket in review, which the board shows. A `#<slug>` that names a ticket opens the ticket, and search offers no ticket as a channel to search in.

## 0.180.1

### Fixed

- **The notice that the server is down covers the whole window again,** where since 0.169.0 it sat in a narrow column at the bottom left and pushed the app into the top of the window.
- **A window open across a restart reloads itself when the server comes back on a new build,** so it never keeps the old screens while their files are gone from the server. A restart on the same build still leaves the window, its draft and its place as they were, and a lazy file that fails to load reloads the window at once.

## 0.180.0

### Added

- **A ticket's assistant reads the images pasted into that ticket,** in `~/.claude/sidecar/uploads/<slug>/`, which its header names whenever the folder exists. It reads no other ticket's images, no `uploads/door/` and no artifact, and its tools stay Read, Glob and Grep.

### Changed

- **While a ticket is to refine, the description its assistant gives is written into the ticket on its own,** under the template's four headings, and the history says the board assistant wrote it. If the description changed while it answered, or once the ticket is past to refine, the reply carries Use this description as before. The first pass always writes one now, with its questions above it.

## 0.179.1

### Fixed

- **`sidecar team new` lands in a project with one domain,** where it refused the team as a domain move and left a permanent workstream on the project with no domain. A permanent workstream with no domain takes its first one when it lands on a project, its team rule included, and only one that already has a domain is refused and moves with `sidecar team move`.

## 0.179.0

### Added

- **A ticket's assistant has its own model and effort,** picked with the session picker next to the chat's composer, older models and the re-read warning on a mid-chat switch included, and saved with the ticket. A ticket with no pick runs on your default model and effort, and on Sonnet at medium only when none is set, the first pass after setting it to refine included. The context ring sits beside the picker without a box, and its tooltip gives the tokens used out of the limit.

### Changed

- **A ticket's assistant shows a skeleton reply while it answers,** from the moment the ticket is set to refine or a message is sent until its reply or its failure lands, in place of the small spinner under the turns. The chat reads again when the server comes back, so a run that ended with a restart never leaves it on.
- **`chat.get` and `chat.post` on a ticket return its `model` and `effort`,** and `PUT /api/tasks/<slug>/chat` saves them.
- **`SessionModels` moved from `app/utils` to `shared/utils`,** so the server reads the effort levels too.

## 0.178.1

### Fixed

- **`sidecar task <slug> done` prints the state the ticket landed in,** so a ticket that went to review reads `is in review, and waits on QA, then the PR` with its steps from `testing`, and only one that really finished says it waits on the mark.

## 0.178.0

### Added

- **`#` mentions a conversation and `!` mentions a ticket, and `@` lists agents only,** in the conversation's prompt, the channel composer and the ticket chat. A conversation reads as `#[Title] (key)` and a ticket as `![Title] (slug)`, a ticket's tag opens it, and one whose ticket or conversation is gone stays plain text. `@Name` still wakes its agent in a channel, and a `#` or `!` mention never wakes anyone, even when a title holds an `@word`.
- **A ticket mentioned in a message adds one `mention` entry to its activity,** with who mentioned it and a link to the message or conversation, and a message that is sent again adds none.

### Changed

- **`@` no longer lists every conversation,** only the agents, and the old `@[Title] (key)` in a message now draws as a conversation tag. The ticket chat's field is the shared composer, so its picker and Enter work as the others do.

## 0.177.0

### Changed

- **A Domain Lead's `sidecar task new` lands in its own domain's backlog,** the domain its title names or the project's only one, so `assign` is no step it can forget. A title that names no domain in a project with several keeps the inbox and prints the `assign` line to run.
- **A Domain Lead's `@boss` that names a page and no ticket is refused** before it raises, with the `sidecar task new` and `label refine` lines to run, because a proposal is a ticket. An `@boss` that names a ticket, or one posted in a ticket's own channel, still raises.
- **`sidecar relay --new` refuses a Domain Lead's Individual Contributor,** with `--agent individual-contributor` or a bare `--team`, because a ticket reaches its team through todo and the team's Accountable Lead starts its own.

### Fixed

- **A subtask still shows under its ticket when the board stamps an id and a category before its slug,** as in `#6 [AI] <slug>: <subject>`.

## 0.176.0

### Added

- **Everything that waits on you is an ask, one row of the `asks` table.** A raise, an escalation, a hire, a question, a permission prompt, a plan prompt, a blocked command, a finished workstream, a stopped turn, a missing login, a Claude Code update and a dismissal each write their row when they start waiting and close it when they are answered anywhere, so an answer in the conversation closes the card too. The stack and the bell read only that table, and every answer from them goes through `POST /api/asks/:id/answer`, which asks for your fingerprint when the option needs it.
- **A dismissal is a card in the stack and a row in the bell.** It names who asks and why, lists what goes, and one Touch ID approves the whole list. Approve checks every target again first, so one that changed comes off the list and you approve again, and an ask with nothing left closes void. A conversation that does not stop keeps the ask open with Try again, and the asker hears the outcome as a message.

### Changed

- **`sidecar team dismiss`, `domain dismiss` and `agent dismiss` take several targets and `--reason "<why>"`, and return at once.** From a conversation they file one ask instead of waiting on the sheet for up to 60 seconds, and one target out of reach refuses the whole ask before anything is filed. Your own terminal still lands at once, with no reason.
- **The Assistant may ask to remove any conversation of `--project`**, one with no role in its title included, because every removal from a conversation now waits on your touch on the card.
- A question's Allow always asks for your fingerprint through the answer route, wherever you answer it, the chat or the stack.

### Removed

- `POST /api/notices/done`, `POST /api/notices/read`, `POST /api/questions/:ref/answer` and `POST /api/stopped/continue`, which the answer route replaces. A migration carries every done and read mark into the asks table, so nothing open comes back.

## 0.175.0

### Changed

- **A Domain Lead works from tickets.** Every ask that becomes work is filed as a ticket first, assigned to its domain, given a team and labelled refine, and the proposal lives in the ticket's description, never in a page beside it or an `@boss` post. A ticket reaches its team when you move it to todo, so the Domain Lead no longer hands work over in a channel post or starts Individual Contributors itself. The role file drops `state assessed`, which the board had already folded into backlog and refined.
- The session rule says proposed work is a ticket, and the Assistant routes an ask it cannot place as a draft ticket.

## 0.174.0

### Added

- **`sidecar agent dismiss <@name|key> [--project <key>]` removes one conversation.** The Assistant removes any agent of `--project`, a Domain Lead the Accountable Leads, Individual Contributors and Solution Lead seated in its own domain, and an Accountable Lead the Individual Contributors of its own team. A conversation with no role in its title is yours, so only your own terminal removes it.

### Changed

- **A dismissal is decided by role and confirmed by your Touch ID.** `sidecar team dismiss` is the Assistant's on any team of `--project` and a Domain Lead's on a team of its own domain, and `sidecar domain dismiss` is the Assistant's on a domain of `--project`. Every run from a conversation asks your fingerprint with the target and the count, such as "let the Assistant dismiss Context and remove its 4 conversations", and only your own terminal lands at once. A failed, cancelled or unanswered touch changes nothing, and the CLI prints why, such as "Context stays, because you cancelled Touch ID".
- **A team dismissal removes the team's Accountable Lead and Individual Contributors** before it archives the team, and a domain dismissal removes the domain's Domain Lead and Solution Lead. A Solution Lead whose title names a team stays with that team's dismissal, since it serves the whole domain. Removals stop at the first one that fails, and the team or domain is archived only once every one passed, so the same command runs again for the rest.
- A run that would remove its own caller is refused before the touch, and every refusal names the rule it met.

### Removed

- A team dismissal no longer raises a yes or no in the domain's channel. `team new`, `rename` and `move` keep that raise.

## 0.173.0

### Changed

- **A bug you report gets its ticket first.** Every agent is told to file it with `sidecar task new "<title>" --bug` before it starts on the fix, and to move that ticket through `state running` and `done` as it fixes it, so every bug and its fix are on the board.

### Fixed

- The session rule no longer sends an agent to `agents.jsonl` for a name's key, since Sidecar keeps names in its database now. It points at a channel's member list.

## 0.172.3

### Fixed

- The chevron on a domain's row in the tree opens and folds it again. A click on it opened the emoji picker, because the hidden emoji sat over the chevron and took the click. The emoji is now changed from the domain's right-click menu, with Change emoji.

## 0.172.2

### Fixed

- A resize handle draws a thin line while you hold it, where it drew a bar as wide as a tooltip's padding, beside the tree and over the tool window.
- The tool window resizes again. A drag snapped it to its smallest height, because the handle measured the room from the tool window alone.

## 0.172.1

### Changed

- The folder and the branch of a conversation left the top bar for that conversation's own header, beside its cost, so the bar holds nothing that follows the conversation in front.

## 0.172.0

### Changed

- **The tool window spans the window.** It sits under the tree and the main panel, and it belongs to the project in the bar, so Terminal and Run open it on the board, a ticket, a channel and the Listening screen as well. Claude still needs a conversation in front, since it attaches that one.
- **The run widget belongs to the project in the bar.** It shows on every screen, and the conversation in front no longer puts its own repo first in the list, so a project's default pick is the same everywhere.

## 0.171.0

### Changed

- **The board's columns keep one width,** and the board scrolls sideways when the window is narrower than its six columns.
- **A card drags between Backlog and Todo.** Those two moves are yours, so the two columns outline themselves while you carry a card and the others fade. Todo asks who tests it, and says why when the ticket is not refined or has no team. Past Todo a ticket moves by its lead and its testers, so those cards do not drag.
- **The tool window is its own island.** Terminal, Run and Claude open it from the left stripe as a dark island under the pane, and its header lists only that tool's tabs, since the stripe picks the tool.
- A channel's title, topic and members head its own pane, so the top bar holds no title.
- The chat detail, Answers, Default or Verbose, moved into the three dots.

### Removed

- The Domain board in a domain's channel, since the board holds the domain's tickets. A Domain Lead's conversation still shows it.

## 0.170.0

### Changed

- **The tree shows one project at a time.** The chip in the bar picks it, a conversation in front picks its own, and New project moved into the chip's menu. A domain row holds its emoji and its Domain Lead's face, a team row a hash and its Accountable Lead's face, and a person's row the face, the name, the role and what the person works on. The mark sits at the right end of a row, and a chevron takes the place of the row's icon while the pointer is on it. Your room, at the top, opens your assistant.
- The folder and the branch of the conversation in front sit in the bar beside the project, and open its merge request. The conversation's title, role and seat head its own pane.
- Terminal and Run moved to the foot of the left stripe, and the strip under the conversation is gone.
- **A pinch magnifies the page the way Safari does**, smoothly and up to five times, without laying it out again. ⌘+, ⌘− and ⌘0 no longer zoom the whole app, and a zoom an older build saved goes back to actual size at launch.

### Fixed

- A ticket with a lead on it opens. It closed itself as it opened, because its description put the lead's conversation in front.

## 0.169.0

### Changed

- **The window is one frame.** One bar across the top holds Back and Forward, the project in front, the search and the tools. A left stripe switches between Org, Board and Files. A right stripe holds the conversation's faces, where the tab row was, and on the board its assistant and the reviews that wait on you. The tree and the main pane are two islands on the canvas, and a status line says where you are, what waits on you and the plan's usage.
- The board fills the stage with no tree beside it, a ticket is three islands, and a card shows its lead, its subtasks' owners and its review steps as pills.
- The Board row under a project in the tree is gone, since the left stripe opens the board and the project chip switches it.
- The plan's usage moved from under the tree to the status line.

### Fixed

- Sidecar compacts a ticket's chat itself: past 128K the old session writes what the next one needs, and the next one starts from that.

## 0.168.0

### Added

- **A project has a board of tickets.** Board, under a project in the tree, shows its temporary workstreams in Backlog, Todo, In progress, Blocked, Review and Done, with Team and Domain filters and New ticket. A card is tinted while it waits on you.
- **A ticket has its own screen.** Its header holds the ticket or bug icon, the label as a stepper and the move to todo, which asks who tests it. Description, Subtasks, Handoff and Activity are its tabs, and the tickets of its column list beside it.
- **The board assistant.** A chat kept with each ticket, on Sonnet at medium effort, that reads the project's folders, makes a first pass when a ticket is set to refine, and proposes a description you take with one press. It never writes a file.
- **A free lead takes the next todo ticket** of its team, by priority and then by how long it waited. The tasks on its board that start with the ticket's slug are the ticket's subtasks, on the card and in the Subtasks tab.
- **A review with steps.** A lead's `done` on a ticket needs `<slug>-handoff.md` and lands in Review at its first tester. `sidecar task <slug> pass` and `back "<note>"` judge a step, and Accept and Send back do it from the ticket.
- **Blocks for a description.** Edit opens a block editor with images, two columns, coloured text and drawn mermaid and svg fences, on Markdown that stays the file. A description it cannot write back unchanged opens in the Markdown source.
- A link in a ticket's description opens beside the ticket.
- `sidecar task <slug> label|priority|bug|team`, `state todo --testing`, and `sidecar task new --bug`.

### Changed

- **The states of a workstream are unassigned, backlog, todo, running, blocked, waiting, review, finished and archived.** `assigned` and `assessed` are gone: a stamp that held either is rewritten to `backlog` at the server's next start, with `label: refined` where it was assessed, and `state assigned` is refused with the list of states.
- Putting a workstream on a project lands it in `backlog`.
- A ticket moves to todo only by your hand, once it is refined or a bug, has a team and names its testers.
- **The code editor takes the Claude app's code colours** in Files, Review, History and the task editor: a neutral `#191919` ground, purple keywords, green strings and plain white names, in place of One Dark.

## 0.167.0

### Added

- **The 7d plan bar shows Fable.** A second segment inside the week's share is Fable's, half of the week's share and at most half of the bar, and hovering the row shows the weekly and the Fable percentages.

## 0.166.1

### Changed

- The Answers, Default and Verbose chat switch is one icon in the tree header again, drawn for the current mode, and a click opens a menu with the three modes, each with its hint and a check on the current one.

## 0.166.0

### Added

- **The channel card says what the channel is.** Hovering a channel tag shows the workstream's description, the members as faces with a count, and the newest post with who wrote it and when.

### Changed

- A channel tag leads with its domain's emoji, 🚀 #conversation, and a domain with no emoji shows the # alone.

### Fixed

- Every element of the agent tag, a mention and the channel tag sits centred on one line.

## 0.165.1

### Changed

- The agent tag and an `@name` lead with the agent's icon and its presence dot, so the tag reads icon, role, name, and the status mark shows only for a conversation with no agent.

## 0.165.0

### Added

- **A #slug is a channel tag.** A # that names a workstream draws as a tag in the agent tag's pill, in a channel note's opener and anywhere else in prose, and a click opens that channel. Hovering it shows the workstream's title, project, domain and kind of channel. A # that names nothing stays text.
- **An @name shows a card.** A mention that reaches a conversation shows the same card on hover as the agent tag.

## 0.164.1

### Changed

- A channel note opens on the speaker's key alone, `` `100d9c29` in #conversation: ``, since Sidecar draws that key as the agent's tag with its name and role. The reply hint still names the agent to @.

## 0.164.0

### Added

- **Default folds the tool calls into one line.** Between two answers, Claude's narration and its tool calls are one group that reads like the Claude Code terminal, Read 2 files, ran 1 shell command, edited 1 file. While the turn runs the line shows the step in progress, and a click opens the group with its narration and the same rows Verbose draws. Answers and Verbose do not change.

## 0.163.0

### Added

- **A clickable part of a drawing says what it will ask.** A part written with `data-prompt` sends its text on a click or Enter with no script, and on hover or keyboard focus it shows a tip that reads `Ask:` and the text. An `onclick` that calls `sendPrompt` with a plain string shows the same tip, and Sidecar's rule now tells agents to write `data-prompt`.

## 0.162.0

### Changed

- **The chat switch has three views, Answers, Default and Verbose.** Answers is the old Simple view and Verbose the old Detailed one. Default is the new first view and draws like Verbose until its own look lands. The choice is stored under a new key, `cela-chat-view`, so everyone starts on Default and an old choice is not carried over.

## 0.160.1

### Fixed

- **A live frame stays drawn after you scroll away.** A drawing, a widget, a framed page or a channel thumbnail that was in view when it first appeared went blank once it left the view, until a toggle drew it again.

## 0.160.0

### Added

- **An svg or html fence runs live in the chat.** It draws in a sandboxed frame with no network and Sidecar's theme, sized to fit, and its `sendPrompt(text)` sends your next message on a click. A bare `<svg>` block between blank lines draws too, and Sidecar's rule tells every agent to write the fence.

## 0.159.0

### Added

- **Reject and Close on a question card.** Reject answers every question with a no, so the agent reads that you turned it down and goes on without your pick. Close takes the card away and the agent hears the question was dismissed. A permission prompt keeps its own No and has neither.

## 0.158.9

### Fixed

- **No agent sits in no domain.** `sidecar task <slug> assign` takes a domain, `cela-product`, and a project alone takes the caller's domain or the project's only one. Spawning or dropping an agent onto a workstream with no domain is refused, and the Desk starts a Domain Lead only for a known domain.

## 0.158.8

### Fixed

- **An agent sits in one domain, never several.** A Domain Lead or Solution Lead whose title names no domain used to join every domain's channel, board and tree row; now it sits in the project's only domain, or in none once there are several and shows in the No domain fold. A member whose title places it outside a channel's domain gets a leave line, so the Domain Leads that had piled into every domain walk out of the wrong ones on the next read.

## 0.158.7

### Added

- **The Scope tab shows who sits in the level.** Above the text, live, with the names and tags the tree shows, so the document never has to hold a name.

## 0.158.6

### Fixed

- A scope says what the level owns for good, so it names no ticket, merge request, part, version, landing or task in flight, which belong on the team's and the domain's board.

## 0.158.5

### Fixed

- A scope holds three parts only, what the level owns, what it leaves to others and its rules, and names no one who sits at the level, because a written name goes stale at the next hire.

## 0.158.4

### Fixed

- Who sits in a scope now comes only from the seats Sidecar holds for that project, domain or team, by the rule the tree and the board read, and the heading goes when nobody sits there. It is never inferred from a commit log.

## 0.158.3

### Changed

- Draft again, `sidecar rule --draft` and a project created with no rule now write the project rule with Opus xhigh, where they used Haiku.

### Fixed

- A scope leaves out what its sources do not say, a part with nothing to say goes with its heading, and a document never talks about its own reading.

## 0.158.2

### Fixed

- A scope, and the project rule that Draft again writes, no longer restates a folder's `CLAUDE.md`, which loads by itself. Its rules hold only what no file on the agent's path says, it names the file by path instead, and it carries no person's or client's private details, so a project whose own file says everything gets a short one.

## 0.158.1

### Added

- **`sidecar domain dismiss <project-domain>`** archives a domain and its channel. It is yours alone, and it is refused while a team sits in the domain, naming the teams.

### Changed

- **Every domain draws.** A project with one domain shows it, in the tree and in `sidecar domain list`, and a domain with one team shows the team under it. A project with domains and a single lead opens like any other.

## 0.158.0

### Added

- **A board at the domain and in the team's channel.** The top of a team's channel shows the team's board, folded to its count. A domain has its own, in its channel and above the prompt of its leads: its Domain Lead's list, each under its lead's name when there are two, and one line per team with its count, which opens that team's board. `sidecar task <project-domain> board` prints it.

### Changed

- **A team with no Accountable Lead says the Domain Lead runs it from the domain's board,** with that board one press away, in the team's channel, above the prompt, on the row's hover and in `sidecar task <team> board`, never as an empty box or "no tasks yet".
- **A Solution Lead that names no domain is a row under each domain only while it is online,** and offline it is one row in the No domain fold.
- `/api/boards` answers `{ teams, domains }`.

### Fixed

- `sidecar help` names `domain emoji`.

## 0.157.0

### Added

- **Scope.** In a domain's or a team's channel the Document tab is Scope, which shows and edits that level's document in the rule store, with Use it for a draft and Use all for every draft of the project. The workstream's `.md` stays under Artifacts.
- **Opus xhigh writes the scope and rules of the project, each domain and each team** in the proposal, as drafts no agent loads until they are used, and gives each domain an emoji.
- **Onboard again.** From a project's row, or `sidecar project onboard <key>`, an existing project keeps its folders, face, domains and teams, is offered domains where it has none and a home for each team with none, and gets a scope at every level. A saved rule is never replaced, and an agent runs it only with `--told "<the user's words>"`, which the history keeps.

### Changed

- The project rule of a new project comes from that pass and not from Haiku's draft, and the flow's Use every draft uses the domain scopes with it.

## 0.156.0

### Added

- **A domain opens to its Domain Lead and Solution Lead as rows,** before its teams, each with its tag, and a lead whose title names no domain shows under each. The faces stay on the folded row.
- **A domain has an emoji.** It is an `emoji` line of the domain's record, shown on its tree row, its channel bar and its search row, and changed by pressing it in the tree or with `sidecar domain emoji <project-domain> "<emoji>"`. A domain with none shows a neutral glyph.

### Changed

- **The role tag is back.** DL, SL, AL and IC show beside the name on every agent row of the tree, in a conversation's top bar, on a post's author and on the card.
- **One card on every profile.** Hovering a face or a name opens the same card in the tree, a conversation and a channel, with the name, tag, project, domain, team, what it does now and whether it is online.
- **A tree row is a face, a name and a tag.** The subject, the current task, Restarts on and the row's Open button left it, and all but the button are on the card.

## 0.155.1

### Fixed

- **A worktree folder is never a change.** Git lists a worktree under `.claude/worktrees` as untracked when nothing ignores it, so the base read dirty for ever, offered the folders to stage and refused every switch. The Git tab now leaves out any path `git worktree list` registers, and staging or rolling one back is refused.

### Changed

- **A clean worktree that has not landed can be removed.** The removal is never forced and the branch stays, and the confirm says how many commits stay on it that are not on main. One with changes or an online conversation is still refused, and so is a detached one whose commits no branch holds.

## 0.155.0

### Added

- **The log in the Review face.** A Log chip shows the commits and their graph, marks what a push would send with a hollow dot, filters by branch, author, path and text or hash, and opens a commit's files and diff in the same viewer. Blame in the viewer opens a line's commit in the log.
- **Branches.** The branch name opens switch, new branch, rename and compare any two, with Update as a fetch and a fast-forward. A switch with uncommitted changes shows what stands in the way and runs nothing, a diverged branch is shown and left alone, and another branch in the base pushes to its upstream or publishes.
- **Worktrees.** Every worktree with its conversation and whether it landed. One that is landed, clean and has nobody online can be removed, the branch stays, and any other shows why it can't.
- **A confirm that moves the base names who stands on it.**
- **Who made a commit.** A commit made by a conversation shows that conversation in the log, and one press opens that turn in History.

## 0.154.3

### Fixed

- **The tree shows each project's domains and the teams under them.** `Org.treeOf` now takes the catalogue, because the list it was handed had lost the domain records, so every project came out one level deep.
- **A domain's channel finds its record.** Its bar has the description and no Backlog chip, its Document tab opens, its members and chips read as a domain's, Back and Forward stop on it, a raise in it names its project, and search offers it.
- **A project's Domains tab lists its domains,** and the rules crumbs name the domain, not the first team in it.

## 0.154.2

### Fixed

- **An app older than the plugin says Update the app to pick folders.** The command `pnpm app:install` appears only in the tip, and only when the server runs from a checkout, so someone on a released app is never told to run a command they don't have.

## 0.154.1

### Fixed

- **An app older than the plugin no longer throws on Add a folder.** Each button that needs the shell's folder or image picker says the app needs a reinstall and names `pnpm app:install`, and a drop says the same.

## 0.154.0

### Added

- **Commit in the Review face.** The Git tab stages by file, hunk or line, commits with the repo's hooks and a drafted message, amends a commit that is on no remote, commits and pushes under one confirm, says before the press when the push will not go and offers Commit alone, rolls a file or a hunk back with Undo, groups changes by the turn that made them, and undoes a commit that has not left.

## 0.153.0

### Added

- **The New project flow.** Sidecar with no project opens on it, and the tree has a `New project` row beside the projects. Pick folders, name it and give it a face, and while you do Haiku reads each folder and Opus xhigh proposes the domains, which you rename, merge, add or remove before anything exists. The project rule is drafted from the folders' own `CLAUDE.md` files, and Create makes the project, its domains and their channels, starts one Domain Lead per domain, and lands on a first status in the door. A closed flow keeps its draft in the tree until Discard.
- **Editing a project later** is the same flow as tabs, from its row, and the row's menu adds a folder or opens its rules.
- **The rule editor.** From a project's, a domain's or a team's row it shows the layers that seat loads, in order, and edits the ones Sidecar keeps, with each repo's `CLAUDE.md` read-only. Draft again over a saved rule asks first.
- **Each drafted line shows the file it came from** until you edit it.
- **Ask this seat.** The rule editor answers one question against exactly the layers on screen, and names the layers it used.

### Changed

- **The first launch no longer asks for a folder in a native dialog,** since the New project flow is the first screen.
- `POST /api/projects` takes `domains?: { name, note?, rule? }[]` and answers with the domains it made.

## 0.152.0

### Changed

- **One place per fact.** Each fact on screen has one home and at most one echo, and hovering a face brings back what left: its name, seat, project, team and status, while its row in the tree lights. The conversation's top bar keeps the face and the subject, a channel's bar keeps the slug and the description, a post's face has no dot, and a chip stays only where the channel does not already say the seat.
- **The bell holds the one count.** A red mark in the tree opens the bell on its line, See the rest opens it from the notice stack, and a notice is the face, the words and the time. The door's backlog count, the turn bar's live dot and the strip's run status are gone.

## 0.151.2

### Fixed

- **A pick made during a turn waits in the page and goes when the turn ends,** so a Stop can no longer drop it from Claude Code's queue. The pill reads `Fable 5.2 · after this turn`, and a second pick replaces the first.
- **A pick that has not landed once the conversation is idle is sent once more,** and the pill's tip says it was sent again.

## 0.151.1

### Added

### Fixed

- **A draft stays out of the Assistant's card and the brief,** which read a project's purpose from its rule, so a rule nobody has saved reaches no agent at all.

## 0.151.0

### Added

- **Context follows the seat.** Each seat has a line in tokens: 250k for an Individual Contributor, 600k for an Accountable Lead, 750k for a Solution Lead, none for a Domain Lead or the Assistant. `sidecar task <slug> allocate <key> <tokens>` gives an Individual Contributor up to 600k for its task, and the prompt row reads the tokens against the line.
- **Sidecar compacts at the turn's end.** Past its line, a conversation gets `/compact` when its turn ends, and never mid-turn or while a question or a permission waits. Claude Code's own auto-compact setting stays where it is.
- **The team board moves context.** A ticked task compacts its Individual Contributor and takes it offline. The next task compacts it again, and what is sent to it waits for that. A milestone clears the team when the Accountable Lead's turn ends.
- **A spawn takes its model and effort from the seat,** on `relay --new`, `/spawn`, a Domain Lead and the Assistant, and a Sidecar job runs on Haiku medium. An explicit flag still wins.
- **A subagent is Haiku medium or nothing** in a seated conversation, held by a mod hook on the Agent tool that says why it refused.
- **A changed seat file reaches a running conversation at its next start.** `claude respawn` was measured keeping the agent file it started with, so the mod asks the server at each start and the new text is appended with no turn.
- **An approved hire is recorded in its domain's history,** and subagents and jobs are counted.

### Changed

- A relay to a sleeping key now waits for the woken mod before it sends, like an @, a decision on an escalation wakes the agent that asked, and a resume carries the conversation's title and seat.
- `Agent.haiku` runs at medium effort by default.

### Fixed

- The `domain`, `no-lead`, `allocate` and `hired` history entries are no longer dropped on read.

## 0.150.0

### Added

- **A project holds several folders and a face.** `folders` replaces `folder` in `config.json`, and `folder` stays as the first of them for what reads one. `POST /api/projects` creates a project and `PUT /api/projects/:key` edits it, with the name, the token, the folders and a PNG, an SVG or an emoji. A conversation with no bracketed title belongs to the project holding its folder.
- **Rules per project, domain and team.** One Markdown file per level in `~/.claude/sidecar/projects/`, with `GET` and `PUT` on `/api/projects/:key/rule` and `sidecar rule`. Creating a project has Haiku draft its rule from the folders' `CLAUDE.md` files, and a draft loads into no agent until it is saved.
- **The layers on an agent's path.** Three `SessionStart` hooks add the project, domain and team rules the conversation's title or folder gives it, at a start, a `/clear` and a `/compact`, and the Assistant gets one card per project.

### Migration

- The server rewrites each `{ folder }` row in `config.json` to `{ folders: [folder] }` at its first start on this version. A CLI or hook run before that restart sees no projects.

## 0.149.2

### Fixed

- **Who knows ranks an agent by its two best hits,** so whoever built a thing comes above whoever mentioned it most. The post count stays on the row.

## 0.149.1

### Changed

- **The pill says when a pick has not landed.** Six seconds after a pick with no `Set model to` row and no turn since, it reads `Fable 5.2 · waiting` in muted text, with a tip that the switch has not landed yet.
- **The line under each model belongs to its family,** so the newest Fable carries it the day it appears, and no line says default.

### Fixed

- **A press on the level the pill shows is sent again while a pick stands in for it,** since that value is no turn's and a stale pill could not be corrected with one press.

## 0.149.0

### Added

- **Who knows.** Search ranks the agents who wrote the most about what you typed, with their best line and how many posts, above the channels and threads. One that went offline has Ask, which opens the channel with its name in the prompt.

## 0.148.1

### Fixed

- **A direct message is one search result,** however many channels its pair shares, and it opens on the DMs tab of the channel you are in. The index refills once after this update.

## 0.148.0

### Added

- **Search.** One bar in the top bar, or ⌘⇧F, finds any agent, channel or thread by its words and by what it means, with direct messages among the threads, and opens it in place. The index is FTS5 plus sqlite-vec in `sidecar.db`, follows the bus, and its first fill fetches a small sentence model once into `~/.claude/sidecar/models`. `sidecar search "<words>"` gives agents the same answer and `sidecar search --rebuild` refills it from the tables.
- **Domains and teams.** A project holds domains and a domain holds teams, and `sidecar domain list --project <key>` shows them with each team's seats. `sidecar domain new` and `rename` are yours alone. A team is a permanent workstream with a `domain:` line in its stamp, and `sidecar team new`, `rename`, `dismiss` and `move` are a Domain Lead's, each one raised as a yes or no in the domain's channel, `#<project>-<domain>`, and landed by your ✅.
- **The Accountable Lead, a new seat.** `agents/accountable-lead.md`, Opus high, titled `[Project] AL <team-slug> <subject>`: it writes the team's board, runs its Individual Contributors and verifies what lands. A Domain Lead now reads its domain's channel and enters a team's channel only when invited, and an @ up to it from a team's channel gets through with one read.
- **The tree shows project, domain and team.** A domain's name opens its channel, its chevron folds and its leads sit on the row as faces, a team's name opens its channel with up to four faces and opens to one row per agent with its mark, its current task and Open on hover, and a task with no domain files under a No domain fold.
- **Hover a team for its board.** A card beside the row lists every task with its owner's face and the verified count, with nothing opened.
- **A channel's members, behind the header's faces.** A pane where the thread opens, grouped by seat, with a guest's seat as a chip and the soft cap as 3 of 3 on the group.
- **The team board above the prompt in every conversation of a team.** The team's list is its Accountable Lead's own task list, `sidecar task <slug> board` reads it and `sidecar task <slug> claim [<id>]` takes a task under the lock the task tools use. An Individual Contributor's finished report reads as verifying, the Accountable Lead's tick is Done, and the list stays on the board once every task is verified.
- **A spinoff inside a team is a thread and a document,** so `sidecar task new` from a conversation in a team opens no channel of its own.
- **`sidecar relay --new --team <slug>`, `relay --domain <project-domain>` and `/spawn al`.** A seat starts under its team's slug, and an ask lands on a domain's Domain Lead. A soft cap of 3 Individual Contributors and 1 Accountable Lead per team shows as a count and a note on the fourth, never a refusal.

## 0.147.0

### Added

- **Claude Code updates from Sidecar.** The More menu shows the installed version and offers Update Claude Code when the registry holds a newer one, the bell lists it once, and one press runs `claude update` from the server with its output on screen and its result as a toast. A conversation still on the old binary reads Restarts on the new version in its row and top bar, and restarts through the wake path when it goes idle, or at once on Restart. The config screen lists the version and notes one Sidecar has not run before. New env: `SIDECAR_CLAUDE_REGISTRY`, `SIDECAR_CLAUDE_CHECK_MS`, `SIDECAR_CLAUDE_SWEEP_MS`.

## 0.146.0

### Added

- **Git in the Review face.** A Git tab beside To review shows the working tree, the branch and, in a worktree, the commits and the diff against the base checkout's main, and one button pushes the branch to origin and fast-forwards the base, with each step's command and answer on screen.
- **`sidecar brief` and `GET /api/brief`.** One card per project: its purpose from the project rule or its `CLAUDE.md`, its Domain Lead and Accountable Leads with their presence, its domains or workstreams with their state, what waits on you, your decisions since a date, and a digest of each channel since the Assistant's last read, written by a Haiku medium job and cached per channel until a new post lands.

### Changed

- **The Assistant is one lasting conversation.** The door reaches the conversation titled `[<home>] EA assistant`, waking it when offline, and starts one only when none exists, so New assistant is gone from its menu. Older Assistant conversations stay in the list and the door no longer picks them. Its seat file is Sonnet xhigh and works from `sidecar brief`.
- **The model pick follows the installed Claude Code.** The server reads the models from the registry inside the `claude` binary, newest of each family first and the rest under Older models, and reads it again when that binary changes, so a new model such as Fable 5.2 shows with no release here. Names come from the id, and a model Sidecar never saw has no about line. Nothing before version 4.5 shows, and Mythos stays out because it is for approved organizations. A Fable pick that needs consent still opens Claude Code's dialog.
- **The Worked line's tip says `priced as Fable 5.2`** for a turn on a model the price list does not know yet, and Fable 5.2 has its own row, $8 in, $40 out and $0.20 cache read per million tokens.
- **The server keeps the Review ledger, and the mod forwards to it through `sidecar claude plugin review`.** A fix to review now reaches every conversation on the next server restart, with no mod reload. Conversations that started before this release keep their own ledger until they restart.- **Web artifacts, stored comments and opened files move into SQLite.** `~/.claude/sidecar/web/`, `comments/` and `tracked.json` are imported on the first boot and moved into `~/.claude/sidecar/imported/`. `config.json` stays a file you edit.
- **`sidecar check` asks the server which page a slug names,** so the CLI reads no store of the server's.

### Fixed

- **A CLI call kicks the LaunchAgent again every 5 s while the server stays down,** since launchd refuses a start while it still tears the old copy down.
- **An unknown flag prints the usage and exits 2,** where it printed a Node stack trace.
- **The app's bundled CLI keeps each verb in its own chunk,** so a call parses only the verb it runs.
- **`~/.local/bin/sidecar` runs through the plugin link,** so on a Mac whose link points at a checkout the command runs the checkout's CLI and not the app's.

## 0.145.0

### Added

- **Sidecar installs from `Sidecar.dmg`.** Drag it to Applications, and its first launch links the plugin, writes `~/.local/bin/sidecar`, installs the LaunchAgent and asks for your first project. Every launch repairs those three, so dragging a newer app over the old one is the update.
- **`sidecar claude plugin`, the plugin's own lane.** The mod reads `config` at every session start to learn which events it forwards, and `heard` replaces `sidecar task --heard`.

### Changed

- **Sidecar keeps its state in SQLite.** The event log, the channels, the task histories and every registry live in `~/.claude/sidecar/sidecar.db`, which only the server opens. The first boot imports the old files and moves them into `~/.claude/sidecar/imported/`. Documents, versions, review blobs and uploads stay files.
- **Every CLI verb asks the server over HTTP.** `relay`, `run`, `stamp`, `comments` and `open --artifact` no longer write files themselves, and a server that does not answer gets one kick of its LaunchAgent before the CLI gives up.
- **The CLI and the server run on the app's own binary as Node,** so neither needs a Node on PATH and `~/.claude/sidecar/node` is gone.

### Removed

- **`sidecar setup`, `install`, `update`, `uninstall`, `import` and `publish`.** The app installs itself, Re-import Chrome cookies is in its View menu, and a checkout uses `pnpm app:install` and `pnpm server:start|stop|restart|status`.
- **The tarball and `tools/install.sh`,** which `Sidecar.dmg` replaces.

## 0.144.1

### Fixed

- **The comment ring sits on the block you point at.** Its border runs outside the block on every side, where it sat 2px up and to the left.
- **On desktop, a live site at its own zoom rings the block under the pointer.** The desktop app keeps a zoom per site, so a live page could sit at another zoom than Sidecar, and the ring, the composer and the selection chip drifted further from the block the further it sat from the page's top left. They are placed in Sidecar's pixels now.
- **On desktop, a click on a live site in comment mode opens the composer.** The click moved focus into the site, which blurred the window, and that disarmed comment mode and closed the composer before you could write.

## 0.144.0

### Added

- **The board is yours to mark.** A press on an item's mark, in the list or on the first line, offers Todo, In progress and Done. It changes the real task at once, while the conversation runs and while it is offline, and Claude hears it at its next request with no turn started. Done offers Undo, and Undo on the last item brings back a board Claude Code already deleted.
- **The faces row shows what the conversation has cost.** Sub agents included, at list prices.

### Changed

- **Every turn has a cost, old ones and offline ones too.** It is now the transcript's usage at list prices, which matched Claude Code's own ledger to the cent on real turns, in place of what the mod reported when a turn ended, which left 222 of 246 turns in one conversation with none. `~/.claude/sidecar/worked/` is no longer read.

## 0.143.0

### Removed

- **Hiding a block in the chat is gone.** A paragraph, list, code block, section, tool run or turn no longer has a handle or a stub, so everything you hid shows open again, and a turn is drawn whole. The server no longer keeps `~/.claude/sidecar/folds.json`, answers `GET /api/sessions/folds` or `POST /api/sessions/<key>/fold`, or sends `conversation.folded`, and `pnpm check:folds` goes with it. Nothing reads `folds.json` now, so delete it. The board's fold, the transcript's wrapper and skill folds and the diff's folds stay as they were.

## 0.142.1

### Fixed

- **The install command finds a prerelease.** `gh release download` with no tag takes GitHub's latest release, which never is a prerelease, so the command now asks for the newest release by its tag.

## 0.142.0

### Added

- **A stranger can install Sidecar with one pasted command, `tools/install.sh`, and the same command updates it and keeps their data.** It reads the release of this private repo through `gh`, fetches `gh` when they have none, logs out at the end when it logged in itself, and leaves a login it found alone. The package is a web tarball for Apple silicon with its own Node and no desktop app, which `pnpm package` builds, and `sidecar install` says what it adds and rolls back when the new version does not come up.
- **The plugin carries generic role files in `agents/`, and a file of your own in `~/.claude/agents` still wins.** They pin no model, so a lead runs on your default.
- **`sidecar relay`, `sidecar stamp` and `sidecar title`**, so the org needs nothing outside the plugin.
- **`sidecar setup` adds the folder it runs in as your first project** when you have none, and the Assistant starts there rather than in a project called meta.
- **Setup says so when Claude Code did not load the mod**, naming the settings that do it, where before each delivery waited 60 s and failed with no reason. The check costs no model request when the mod is there.
- **A lead that fails to start says why in the workstream's history**, such as an untrusted or missing folder, where before only `server.log` knew.
- **`pnpm check:install` runs the whole path in an empty home**: the package and its name scan, the install with no Node on `PATH`, a lead settling a first question, the update and the uninstall.

### Changed

- **`sidecar uninstall` removes what the install put down, and its one question now covers all of `~/.claude/sidecar`**, naming your projects and counting your documents. Only a yes deletes it. A checkout you linked by hand keeps its files and only loses the link.
- **The licence is all rights reserved from here on.** Commits already published under MIT stay MIT.

## 0.141.1

### Fixed

- **A quiet page no longer redraws the tree every 5 seconds for a list that did not change.** The tree's poll of the catalogue assigned the answer even when it was identical, which took a large tree's main thread to 39% on a quiet channel, and it now takes 8%. `pnpm check:idle` holds that line on a tree of real size.
- **`sidecar start`, `stop`, `restart`, `update`, `setup` and `uninstall` print the usage and do nothing on `--help` or an argument they do not know.** They used to ignore it and run, so `sidecar restart --help` really restarted the server.

## 0.141.0

### Fixed

- **Working, Stop and the tree's spinner follow a model turn and nothing else.** The mod posts each main-loop `turn.start` and
  `turn.complete` to the new `POST /api/sessions/:key/running`, so a `/clear`, a `/fork`, a note or a Run row Sidecar appends no
  longer reads as a turn that never ends. A `/compact` shows Compacting, in Working's place, from its real start to its real end, with
  no reply needed and with no Stop, which could not end a compaction. `GET /api/sessions/busy` keeps its shape, with `compacting: true` added while one runs, and `doing` is now exactly
  what the mod says, which is what the auto-offline waits on. The conversation page stops inferring Working a second time from its own
  rows. A session started before this release keeps reading rows until it restarts, so a row nothing answers leaves it Working until the
  next turn ends. `pnpm check:working` proves it on real sessions and fails on 0.135.0.

## 0.140.0

### Changed

- **Sidecar ships with nobody's name in it.** What the CLI prints and what agents read name you from `user` in `~/.claude/sidecar/config.json`, and say "the user" when it is unset, and your projects come only from `projects` in that file, so none is built in. A config without `projects` now lists none, so add yours there.
- **`sidecar uninstall` asks before it deletes your config.** The question names the projects it holds, and only a yes deletes it, so Enter, Ctrl+D or no terminal keeps it.

### Added

- **`pnpm check:names` fails on a client, a ticket or a person anywhere in the tree**, in a path or a line, whatever the case and inside a camelCase name. The owner's name stays allowed in `LICENSE` and `.claude-plugin/plugin.json`, and the words it looks for are hashed, so the check doesn't name them. Fixtures use invented text.
- **A broken `config.json` says so.** One line goes to the server log, and the CLI says the same on any command that reads the projects and in `sidecar status`. A write refuses a broken file instead of replacing it, and goes through a rename, so a crash can't leave half a file.

## 0.139.0

### Added

- **A finished report has a Finished line, and your Take offline sits on the agent's last one.** Pressed, it reads Going offline
  while the agent reads its confirmation and Finished and Offline once it is stopped. A refusal lists what is still open with an
  Open on each row and stops nothing, a terminal hold reads Goes offline when its terminal closes with Keep online beside it, and
  `DELETE /api/tasks/:slug/offline` takes a hold back. Only ✅ confirms: your ✅ on a finished report is the same
  confirmation as the press, and a finished report raised to him is a stack card tagged Finished with Take offline beside Open and
  Reply, which says Going offline and goes once the agent is stopped. Sidecar rule's line on finishing is one line now, to fit
  the hook's size limit.

## 0.138.0

### Changed

- **A comment ending in a question mark makes Ask the main button.** In the comment popover the field decides which button leads. Ending in `?` fills Ask and the well says Claude answers next to what you picked and the session isn't told, and anything else keeps Add to tray as the main button with the well saying what Claude will be told. The two buttons never swap places.

## 0.137.0

### Changed

- **Approve in Recently blocked retries the command, and Retry now is gone.** Approve writes the terminal's words into the
  conversation and starts the turn that retries it, on the panel's row and on the block card. A working conversation holds the
  retry until its turn ends and the row reads `Approved` meanwhile, an offline one resumes first, and auto mode still checks, so a
  refusal keeps the row. A retry the model ends without retrying puts the row back with Approve and says so (new state `letgo`).
  The card now stays after a press and says where the retry stands. Removed: `POST /api/blocked/:id/retry` and the words-only
  approve. New: `POST /api/sessions/:key/blocked/state`, which the mod uses to say `approved` or `retrying`. A conversation on an
  older mod keeps the old retry until it restarts.

## 0.136.0

### Added

- **What a conversation is doing.** The board Claude keeps sits above the prompt, your message says when you sent it, a line under each reply says what the turn took with its agents, and the faces row holds the branch, the merge request, the board's count and what runs in the background with Stop. A running conversation needs a restart for its live token figure and its cost, and shows the time until then.

## 0.135.3

### Fixed

- **What you send from Sidecar during a turn reads as yours, on every field.** A real reminder carries an id, which the mod did not expect, so your words reached the agent framed as another session's, and they stayed on its list and took the frame off a stranger's same words later. A channel post, a thread reply, a card's Reply, a reaction and your own words on an escalation were framed the same way, and they read as yours now while an agent's post, a relay and a claimed origin keep the frame. A running conversation needs a restart for this, since it holds the mod it started with.
- **What you type while your last message is on its way stays in the prompt.** It was wiped when the send came back.
- **`/resume` lists the conversations it was missing.** A row holding a whole request can outgrow the 64 KB it read from a transcript's end, so a short conversation read as having no turns and stayed out, 34 of 893 on this machine. What you typed in the page now counts as a prompt in its search as well.
- **`/resume`'s search says how it ended.** Stopping it before it finds any reads `You stopped it before it found any.`, one that dies reads `It stopped early, with 9 so far.` instead of counting those as what holds the word, and a search that finds none says so once, with no count under it.

## 0.135.2

### Fixed

- **Every conversation reads the whole rule again.** `rules/sidecar.md` had grown to 10,173 characters, and past 10,000 Claude Code gives the model a path to the hook's output and only its first 2,000 characters. It is 9,294 now, with no verb lost, and a test fails past 9,500, so a line added there may need another taken out.

## 0.135.1

### Fixed

- **`sidecar restart` no longer refuses Sidecar when it is too busy to answer, and no longer leaves launchd unable to bring it back.** It read the live server as another program on the port when its manifest took more than 2 seconds, which happens right after a build, and it stopped there with the build wasted. It had also written the hold file first and never took it away, so launchd, which keeps the server running only while that file is absent, would not have started a server that later died. The listener now counts as Sidecar when it answers or when it runs this checkout's own `.output/server/index.mjs`, and a refusal lets the hold go.

## 0.135.0

### Added

- **A finished agent goes offline once its lead confirms.** An agent marks its report with `sidecar task <slug> post "..." --finished`
  and its own Domain Lead, the Assistant or you confirm with `sidecar task <slug> confirm <@name|key>`, which gives it one last
  turn and stops it when that turn ends. The server refuses, and stops nothing, while the agent has a turn, a command, a task, a
  workflow, a question or a raise open, and holds the stop while a terminal is attached. The channel gets a confirmed offline line,
  the history `Took Pip offline`, and the workstream's state does not move. New: `POST /api/tasks/:slug/offline` (the page only),
  `GET /api/tasks/:slug/offline`, a `finished` mark on a channel post, an `offline` history entry and `pnpm check:offline`. The
  Finished line and the press in the page come in the next release.

### Fixed

- **The stopped card's list keeps its button once it is open**, and it reads Fewer, so the way back is not a click on text nothing points at.

## 0.134.0

### Changed

- **A channel's Artifacts tab lists only what was posted in it.** A page or a plan a post or a reply names is one row, on its newest post, in a Pages or a Plans section, with who posted it and when, and a Go to post on hover. What a member built and never posted is not listed, and no word says posted or not posted, so the posted count, the Posted link and the Not posted chip are gone. The list comes from the posts, so a removed member still shows on what it posted. A conversation's own Artifacts tab does not change. `pnpm check:artifacts` proves it, and fails on 0.133.2.

## 0.133.2

### Changed

- A hidden turn's stub reads `turn · 10:42`, and plain `turn` for a relay's, with no count of its blocks, because no count read right for a reply of many.

### Fixed

- **A slow or failed folds request no longer leaves the chat blank.** The chat waits for the hidden blocks so none flashes open, but it asked only once the events stream was up and had no limit. It now asks when the page starts, gives up after 8 seconds and draws every block open. `check:folds` holds the request, then fails it, and reads the chat each time.

## 0.133.1

### Fixed

- **`/feedback` answers when its process has already ended.** A write to a process that had gone raised `EPIPE` on its stdin, which nothing listened for, so it was an unhandled error in the server rather than an answer on the page. It now says Claude Code did not answer.

## 0.133.0

### Added

- **Anything in the chat hides with one click and comes back with one.** A paragraph, a list, a code block, a heading with its section, a run of tool calls in Detailed or a whole turn folds into a one-line stub that says what it hides, such as `list · 2 items` or `turn · 7 blocks · 10:42`, and a click on the stub opens it in place. The handle shows in the left margin while the pointer is over the block, and a turn waiting on a question never gets one. The folds are kept per conversation in `~/.claude/sidecar/folds.json`, so a reload, the desktop app and Chrome agree. `check:folds` reads it through a real answer, a reload and a second browser profile.

## 0.132.0

### Added

- **A conversation that stopped on a connection error gets Continue.** The chat's last row shows Claude Code's own words with a
  Continue that sends `continue` as if you typed it, and one card in the stack and one entry in the bell say how many stopped,
  across every project, with **Continue all N**. Each press checks every conversation again and sends only to the ones still
  stopped, and nothing continues on its own. A rate limit, a login failure, no credit, a refusal, a prompt that is too long and a
  missing model read gray with a line on what helps and no press. New: `GET /api/stopped`, `POST /api/stopped/continue` (
  Sidecar's own page only), a `fault` kind and field on a conversation turn, and `pnpm check:stopped`.

## 0.131.0

### Fixed

- **A role session gets Sidecar's rule.** The rule was a section the mod added to the system prompt, and `--agent` replaces that prompt, so the Assistant, a Domain Lead, a Solution Lead and an Individual Contributor never read it. It now comes from `hooks/rule.sh`, a `SessionStart` hook that needs no Node, as text in the first message. Every session gets one copy at its start, after a `/clear` and after a `/compact`, and a resume adds one only to a transcript that holds none, so a conversation from before this release gets it at its next wake. A conversation running when this lands never holds two copies: a plain one keeps its system prompt copy until its next compact or clear, which leaves it with none until its process restarts, and a role one has none until then, as before. The rule names `sidecar` bare, because the plugin's `bin/` is on the Bash tool's `PATH`.

## 0.130.0

### Added

- **`sidecar task <slug> decide --told "<your words>"` lets an agent record what you told it.** It settles the thread the way your own decide does, but the history, the card and the step file it under the agent's name as `Sol, on your word`, so it never reads as you typing it. A conversation of your own is refused, and the one that asked hears who recorded your words.

## 0.129.1

### Fixed

- **A long link no longer makes the chat scroll sideways.** A command row such as `/fork` with a 600 character URL, what a
  command printed and a typed bubble could not break an unbroken string, so the row grew past the column and a scrollbar
  crossed the whole chat, over the reply under it. They wrap inside their own row now, and the chat clips what is left
  instead of scrolling. A code block still scrolls inside itself, and a long table cell wraps inside its table. `check:prose`
  reads it in a command row, what it printed, a bubble, an answer, a list, a table cell, a code block, a channel post and a
  thread, in both themes and at 800 px, and it fails 28 checks on the old code.

## 0.129.0

### Added

- **`/resume` and `/continue` open a sheet instead of the terminal.** It searches titles, branches, folders and prompts as you type, and every word with a press. A pick opens that conversation from any project and leaves yours running, and one already online opens with no second process.

### Changed

- `/resume <words>` no longer switches the conversation you are in: an exact title or full id opens that one beside it, and anything else opens the sheet searched.

## 0.128.3

### Fixed

- **Stopping, waking and removing a conversation take only Sidecar's own page.** `POST /api/sessions/<key>/kill`,
  `POST /api/sessions/<key>/resume`, `DELETE /api/sessions/<key>` and `POST /api/sessions/stop-all` answered any local
  process, so a script with no Origin could stop a session or every agent. They answer 403 now, like the routes that write as
  the user. The mod and the hooks call none of them, and a script that used them has to send the page's Origin or go through a
  verb.

## 0.128.2

### Fixed

- **A conversation a message brings back after `/stop` no longer reads done.** The list reads the jobs again once it is up, where it held the stopped state for up to 15 seconds and drew a running turn as idle.

## 0.128.1

### Fixed

- **A server you turned off sits last in `/mcp`,** as its design draws it, where it sat above the connected ones.

## 0.128.0

### Added

- **A block is a card.** What auto mode refuses rises with Approve and Retry now, and its X leaves it in Recently blocked.

### Changed

- **Auto mode's fallback says what it is.** At the third block in a row, or the 20th in all, the permission card says so and that Allow once runs with no classifier, and no button leads.
- A card that lost your fingerprint reads as a plain line rather than an error, and a card with a line under it is as tall as its design.
- Three lines say what they mean on their own: an uninstall says a reload stops it in this conversation, /tasks and /workflows say they read this conversation's, and a failed X on a blocked row says it is still here.

## 0.127.2

### Changed

- **Install and Enable on `/plugin` ask for your fingerprint.** The prompt names the plugin, and a cancel changes nothing. Update, Disable, Uninstall and Reload stay one press.

### Fixed

- A plugin id that opens with a dash is refused, so it can't reach `claude plugin` as a flag.

## 0.127.1

### Fixed

- **A disabled MCP server keeps its row.** `/mcp` lost a server you switched off, or read the sheet as empty when it was your only one, because `claude mcp list` marks one with a sign the sheet didn't read. The sheet now takes the state from that list, and a server still connecting after a session starts no longer stays Not in this session.

## 0.127.0

### Added

- **The command sheets.** `/plugin`, `/mcp`, `/hooks`, `/workflows`, `/tasks`, and `/bug` or `/feedback` open a dialog in Sidecar instead of the terminal. Install, update, uninstall and reload a plugin, see what it adds and costs, log in to or reconnect an MCP server, read your hooks, watch and stop a workflow or a background task, and send feedback.

### Changed

- `/config` shares its dialog with these sheets, which now comes in and leaves with the motion its design drew.
- `Asked.session` takes one options object, with a wait a caller can set.

## 0.126.0

### Changed

- **Every verb of `sidecar task` now asks the server,** so `state`, `done`, `escalate`, `judge` and the rest take about 0.13 s and 3 MB of
  disk reads, against 0.47 s and 345 MB, and `--heard` on every Individual Contributor's turn costs the same. Every word they print
  stays, and they take the same one path and 30 s wait as the channel's verbs.

### Fixed

- **An agent can no longer use your mark by mistake.** In the second after a clear, an agent's `done` archived the workstream as you,
  its `state` and `escalate` landed as you, so the answer could not find it, and its turn was lost. So did a `done` from a shell on a
  key a clear left, from a leftover of a stopped agent, and from a session nothing knows. Now the agent's words land as the agent,
  a `done` files it finished, and a session nothing knows is refused.
- **Only you decide.** An agent's `decide`, the Assistant's included, is refused and the question stays open, where it used to
  settle as yours. Your terminal, a conversation with no role and the page decide, and so does `/sidecar task <slug> decide` typed at
  an agent's own prompt, once that conversation has restarted on this version. A Domain Lead still settles what is within its reach with `judge --settle`.
- **An agent cannot undo your mark.** Its `state` on an archived workstream is refused, and its `escalate` leaves it archived.
- **A CLI waiting through a release no longer says a post may have landed when it did not.** Each ask opens its own connection, because
  one kept alive could die with the old server under the next try, which 0.124.0 read as a post that reached it.
- **The rest of the page's routes that write as you answer the page alone:** `POST /api/tasks`, `/decide`, `/kill`, `/resume`,
  `PATCH` and `DELETE /api/tasks/:slug` and `PUT /api/tasks/:slug/description`. A script that curled them gets a 403 and moves to the CLI.

### Added

- **`check:lifecycle` drives the lane's verbs too,** in scenarios named `the lane:`, and `bin/task.test.ts` fails if any verb of
  `sidecar task` loads anything from `server/`.

## 0.125.1

### Fixed

- **A slow trackpad swipe no longer drops mid-way on a busy machine.** The end of a wheel gesture, 120 ms with no event, was
  judged by a timer that a long frame could fire before the wheel events it had queued, so a swipe that was still moving let
  go and slid back. It is now judged one frame later, after the queued input has run. `check:notices` failed on this under
  load, 5 checks around the slow swipe and the stack going away, and it waits for a card to settle now instead of sleeping.

## 0.125.0

### Added

- **Recently blocked.** What auto mode refused in every session is a tab in the rules panel and a row in the Mode pick. Approve tells
  the model it may retry at its next turn, Retry now starts a turn, and neither adds a rule, because auto mode checks again. The list
  outlasts a resume and a restart.

### Changed

- **A failed Run keeps its output in its normal color.** The pty can't tell which lines were errors, so the exit code carries the failure.

## 0.124.0

### Changed

- **`sidecar task <slug> post`, `react`, `channel`, `invite` and `uninvite` ask the server.** They load nothing from `server/`, so
  a read takes about 0.2 s and 3 MB of disk reads, against 0.7 to 1 s and 397 MB, and only the server writes a channel. Every word
  they print stays. There is no fallback: with the server down, or on an older build between a fast-forward and a restart, the CLI
  waits up to 30 s (`SIDECAR_WAIT_MS`) and then exits 1 with a sentence saying so, and nothing happened.
- **Every other command loads on demand,** so `sidecar --help` no longer pulls in the lane's code.

### Fixed

- **An agent can no longer post as you by mistake.** A post or a read from an agent's CLI landed as you in the second after a clear,
  from a shell still on the key a clear left, from a leftover of a stopped agent, and from a session nothing knows. Now the first
  three act as the agent and the last is refused with the words `Sidecar knows no conversation`. Your own terminal, a
  conversation with no role and the page stay yours.
- **`POST /api/tasks/:slug/channel`, `/react`, `/invite` and `/uninvite` answer the page alone,** because they write as you.
  Anything else gets a 403, and the CLI has `/api/cli/channel/*`, which demands a `session` field. A script that curled these routes
  moves to the CLI.
- **A reaction from your own terminal on a waiting `@boss` now sends its note,** as one from the page does. Its timer lived in the
  CLI's process, which exited before it fired.

### Added

- **`check:lifecycle` drives the real CLI** in scenarios named `the CLI:`, and `bin/channel.test.ts`, now in `pnpm test`, fails if a
  channel verb loads anything from `server/`. A test that runs a channel verb has to set `SIDECAR_URL`, or it reaches port 4747.

## 0.123.1

### Removed

- **`POST /api/runs/:project` takes only a run configuration.** The branch that ran any command it was sent is gone, with
  `RunConfigs.adhoc`, because nothing in the app has used it since a chat's Run moved into the chat in 0.123.0.

## 0.123.0

### Added

- **Run a command from the chat.** A shell block in an answer gets Run, and a `!` at the start of the prompt does the same. It
  opens a live terminal in the chat, in the conversation's folder, so a login can ask and you can paste. When it ends its text
  and exit code go to the conversation in the rows Claude Code's `!` writes, and the model answers, per `respondToBashCommands`.
  A press during a turn waits and can be cancelled, and Stop kills everything on the terminal and writes 130 with no turn.
- **What you type stays out of the model.** The text freezes at the first byte you type that carries text, so the model gets what
  printed before it, the exit code and a line saying the rest is held back. `pnpm check:shell` pastes a secret through a reader
  that echoes it and reads the model's requests for it.
- **A shell block shows all of what runs.** It wraps, sleeps past 12 rows until you read it, marks a character you can't see and
  offers no Run, and says when your Deny holds the command, which turns the button into Run anyway.
- **A `!` from the terminal or the dock draws as this row** in the chat, where it used to show its literal tags.

### Changed

- **Run in the dock is gone from the chat.** A command from a chat runs in the chat. `POST /api/runs` now takes only Sidecar's
  own page, and `@xterm/headless` joins the server's dependencies.

## 0.122.4

### Fixed

- **Claude attaches a conversation that just started.** A live background conversation read as having no job until the next read
  of the job list, up to 15 seconds later, so the row sat in No project and Claude said it had no background job. After 0.122.0 it
  could stay on the Attach button for good. The server now finds a live conversation's job on disk at once.

## 0.122.3

### Changed

- **A conversation's version store packs itself.** New stores are made with an empty git template, which leaves out about 60 KB of
  sample hooks each, and with `gc.auto` at 256, so git packs a store once a few hundred loose objects pile up. The default of
  6700 never fired: the biggest of 174 stores held 4,390.

### Added

- **`tools/migrations/pack-version-stores.ts` packs the stores made before.** Run it once with `node` (`--dry` shows the plan):
  on a copy of the 174 stores it took 218 MB to 83 MB in 43 seconds. It runs fsck on each store before and after, compares
  the commit count, HEAD and object count, and leaves a store that fails alone.

## 0.122.2

### Fixed

- **Stop ends a run that ignores it.** A command that ignored INT, TERM and HUP stayed alive, its tab stayed running, and closing
  the tab left it behind. After three seconds Stop now kills everything still on the run's terminal.
- **A failed run's lines stay out of `events.jsonl`.** A prompt that echoes a pasted cookie put it in the log in plain text when
  the command then failed. `dock.changed` no longer carries those lines, and the page reads them from the server.

## 0.122.1

### Added

- **`pnpm check:sheet` and `pnpm check:door` draw the screens that broke most.** The first opens a live web frame, the sheet
  (grow, tuck, peek, Esc, F) and the comment flow, the second the ask door's pill, panel, greeting, context and backlog.
  They take about twelve and thirty seconds and fail when their screen breaks: three deliberate breaks gave three failures in
  the first and five gave five in the second.

### Changed

- **Six busy files are split by domain, with no change in behaviour.** `bin/_sidecar.ts` (450 to 96 lines),
  `hooks/register.tsx` (427 to 174), `useChrome.ts` (476 to 194), `web/frame.vue` (471 to 270), `artifact/sheet.vue` (422 to 277) and `chrome/ask-door.vue` (694 to 283) each keep their name and what they export. `review/view.vue` stays whole,
  because its parts share one state. Files over 300 lines that changed more than fifteen times in 30 days: 24 before, 18 now.

## 0.122.0

### Changed

- **The dock has a third tool, Claude.** Terminal holds plain shells and never attaches. Claude holds every conversation's tab
  and attaches the conversation in front, offering Wake when it is offline and Attach when it is online with no tab here. A
  conversation going online or offline moves no tool, tab or keyboard. `/login` and the other commands that only work in a
  terminal still attach and open Claude.

### Fixed

- **A finished run no longer looks stuck.** Its screen ended on the program's last line with a blinking cursor, no prompt and
  keys that went nowhere, so a command that had passed read as a hang. Its last line now says `Process finished with exit code 0`
  and the cursor goes away, and a rerun brings it back.
- **A run a signal killed reads as failed.** node-pty reports it with exit code 0, so the tab said passed.

## 0.121.0

### Changed

- **What you type in Sidecar during a turn reaches the model as yours.** It used to arrive framed as another session's, with
  the warning that it can't approve anything. It now reads word for word as what you type at your terminal, while a relay, a
  channel note and a message with no page Origin keep the warning. A session started before this version keeps the frame until
  it restarts.

### Fixed

- **A marker written into a message no longer passes as Sidecar.** `POST /message` with no page Origin refuses a text that
  opens on `[[sidecar]]`, which could otherwise lose the frame and run as a control such as Stop.

## 0.120.1

### Added

- **`pnpm check:dead` fails on an unused file, export or dependency.** It runs knip through `pnpm dlx`, so the lockfile and
  Nuxt's peers stay as they were, in about two seconds. A file that only a glob, a spawn or a read by name reaches needs an
  entry in `knip.jsonc`, and exported types are left out because options types are exported on purpose.

### Removed

- **102 lines of dead code, with no change in behaviour.** The text and file helpers nothing called, the `Models` type
  aliases, four unused types, an unused runtime array behind `RunSource` and `app/utils/highlight.ts`, which only repeated an
  auto-import Nuxt already resolves to `shared/utils/highlight.ts`. Thirteen exports that only their own file used are no
  longer exported.

## 0.120.0

### Changed

- **A fingerprint prompt always names what it approves.** A session on an older mod and a suggestion we don't know read as the
  tool and its input, and Allow always on a card the server no longer holds refuses instead of asking blind. Allow once still
  works there.

## 0.119.0

### Changed

- **Turning on Dynamic workflows asks for the fingerprint too.** Turning it off stays one press.
- **The server checks at boot that the fingerprint prompt can ask.** It raises no prompt, and it writes the answer to
  `server.log` and `sidecar status`, so a server outside your login session shows before your first touch.
- **The fingerprint speaks in the drawn words.** The prompt names the rule or the mode, the panel and the row say Waiting for
  your fingerprint while it is up, and a refusal says It isn't saved, It isn't removed, It stays removed or It stays as it
  was, under the field, under the row or on the card. A refused rule stays typed, and Undo holds while the prompt is up.

## 0.118.0

### Changed

- **The fingerprint asks only when a change loosens what can run without asking.** That is adding an Allow, removing a Deny or
  an Ask, a looser default mode, turning on auto mode during plan, changing `sidecar.url`, and an Allow always that writes a
  lasting rule. Anything else stays one press, including Undo when what it puts back tightens, and an Allow always that only
  lasts the session.

### Removed

- **`POST /api/sessions/:key/default-model`.** Nothing called it, and it wrote the model key with no check.

## 0.117.0

### Changed

- **A lasting change asks for your fingerprint, with your password as the fallback.** Adding or removing a rule, changing
  `/config` and Allow always on a permission card each raise the prompt, naming the change, and Undo on a removed rule asks
  again. A refused or cancelled prompt, no login session or a missing helper writes nothing and says so on the screen. Allow
  once stays one press. `nuxt build` now needs `swiftc`.

## 0.116.0

### Changed

- **`POST /command`, `/model` and `/stop` take the page's own `Origin`.** Only the page calls them, so a plain local request
  gets 403. The mod's `POST /defaults` stays open.
- **A relay from an agent reads as that agent.** It opens on `<name> <key>:`, or the key alone when the agent has no name, in
  the transcript and in `relay --new`, and the chat draws it as the agent's and never as yours. A relay from an agent can no
  longer run as a control, and a relay with no sender stays as you typed it.

## 0.115.0

### Changed

- **Answering a card and writing rules or `/config` take the page's own `Origin`.** A plain local request gets 403, and an
  agent's CLI posts go on as before. It is a speed bump, because curl can send any header, but faking one is a deliberate act.
- **A message the page didn't send is framed as another session's.** `POST /api/sessions/:key/message` and an artifact's
  `POST /api/sessions/message` deliver it with no marker, so it never reads as your words in the transcript, never reaches the
  task history as yours and never runs as a control.

## 0.114.0

### Added

- **A swipe takes a card away.** A drag on a folded card, or two fingers on the trackpad, moves the card to the right with the
  finger and fades it. Letting go past 40% of its width or on a flick above 0.11 px per ms does what X does, stored on the
  server with the others closing the gap, and less slides it back. Pulling left drags with friction. A vertical scroll still
  scrolls, because the axis locks after 8 px, and in an open card a drag selects text. The trackpad gesture ends after
  `NoticeGeometry.SWIPE.endMs`, 120 ms with no wheel event, which is a guess to change once it has been tried.
- **A click on a card's long text opens it.** With nothing selected, the card grows up to the height of the window and the
  others make room, and a second click or a press outside folds it. On a permission the click does what Read all does.

### Changed

- **The edge of the stack always comes first.** The 150 ms of dwell counts from entering the zone, and step 2 brings the whole
  stack only once the edge is out, so a pointer that crosses the zone at 800 px/s shows the edge before the stack. Step 1 is
  64 wide, up from 40, and step 3 is 104 wide and 64 tall, up from 80 and 40.
- **Mark read clears the post's red and the tree's count**, where it used to clear only the bell row. The channel leaves a read
  raise out of what it lists as raised, so it stays clear after a reload and in every window, and a reply still answers it.

## 0.113.1

### Fixed

- **A stop follows the key.** A stop on a key a move left answered 409 and left the agent running. It now stops the process
  where the key went, as a wake already did.
- **A stop never reports a false refusal.** A stop Claude Code accepted that has not ended after 5 seconds answers
  `stopping: true`, the page says still stopping, and the channel writes its offline line when the process ends. A row also
  reads offline as soon as its process is gone, not when the job list next refreshes.
- **A frame never reaches Claude raw.** A delivery waited up to 5 seconds for the mod only on a wake, and then sent anyway. Every
  delivery, a second post during a wake included, now waits for the mod. After 60 seconds with no report it answers
  `mod-not-ready`, and a post reports a miss with nothing sent. The mod sends its first report again while the server is down.
- **`task escalate` refuses one `--options` value holding a comma and a space,** which drew as one button that answered every
  choice, and says to pass one `--options` per option. Several values may still hold commas, and `a,b` still splits.

### Added

- **`pnpm check:lifecycle`** runs a stop on a key a move left, a stop and a wake past their limits with a process frozen by
  SIGSTOP, a mod that does not report in time, and a process that starts while the server is down.

## 0.113.0

### Added

- **A screenshot pasted into a notice card goes with the answer.** The reply field, the free text row of a question and the
  own-words row of an escalation take a paste through the composer's own path, show it as a small thumbnail you can take
  off, and send it as an `Attached:` line with the words.

### Changed

- **Every card counts down and hides, a question, a permission, an escalation and the login card too.** The 5 seconds run
  from the last card that lands, a hover, an open Reply or a field with focus stops them, and when they run out the stack
  slides away while the card still waits in the bell and on the tree. The zone brings it back. This replaces a stack that
  never hid while an agent was stopped.
- **Text never cuts through a line.** What does not fit fades out at the card's bottom edge, a long place fades at its right
  edge, and each option is its own button that fades where its label is cut.
- **The emoji bar shows on hover as soon as the stack is out**, with no click first, and sits above every card.
- **An escalation shows the face and name of the agent that raised it**, read from its conversation title, where it drew a
  "[" and the raw title.
- **A press outside the open reply closes it**, and a press on another card does too.

### Fixed

- **A card that lands under a cursor at rest holds the bar**, and so does one the cursor reaches in its first half second.
  `check:notices` read the card while it still moved, which is why it failed without `NOTICES_SHOTS`; it passes with and
  without it now.
- **A plan card no longer shows for a moment after its question is answered.** The conversation's status lags a few seconds
  behind the answer, so an Open-only card waits those seconds before it can show.

## 0.112.0

### Added

- **`/config` is a screen.** A bare `/config` or `/settings` opens every row Claude Code's own menu lists, by group, with a
  switch, a pick or a field, a search and a Changed tab where a row goes back to its default. Each change saves at once and
  changes the default for new sessions, and `/config key=value` runs as before. Four rows that turn on only in Claude Code's own
  panel say so and offer it, and a session on an older mod offers the terminal's instead until it restarts.

### Changed

- **An effort pick no longer asks, and no longer runs `/effort`.** The mod holds the level for the session and sends it on each
  request, on every model, so the warm cache confirm on an older model is gone. A line under the effort says the next reply
  re-reads the history, because the cost stays. `/effort <level>` and `/effort status` take the same path, in the terminal too,
  and a bare `/effort` in the terminal still draws Claude Code's dialog and lets go of the held level. A session on an older mod
  keeps the old path until it restarts.
- **The pill says what a model can't do.** XHigh is dim on Sonnet 4.6 and every level is dim on Haiku 4.5, whose pill names only
  the model, and Older models names the one in use.
- **The rules say where they save.** The place menu opens on the session's folder, and a rule just added says it works at once.

## 0.111.0

### Changed

- **A table is a full grid.** Every cell has a line around it and headers are centred, as the terminal draws them, and a wide
  table still scrolls.
- **Inline code is colored mono with no box.** A fence keeps its box. Both reach the chat, a post, a thread and a Markdown page.

### Fixed

- **Two paragraphs no longer touch.** `@cela/design` makes every `p` inline, and an inline box ignores its margin, so the blank
  line between paragraphs never drew. `prose.vue` makes its own paragraphs blocks, and a post and a direct message drop their
  own smaller margins for the same one line.
- **A channel note in a conversation is formatted.** It renders through `Prose`, with its two commands as small code below the
  words. What a person types stays as typed, told apart by a mark the server now stores on the row's origin, so notes already in
  a transcript stay plain bubbles.

## 0.110.0

### Added

- **The login card.** A turn that failed with no login held is one card in the notice stack for every conversation it
  stopped, with Claude account and Console, and a wait on the browser once one is pressed. The mod tells the server
  through `POST /api/logins/<key>`, and `DELETE` when the ask is answered or the login lands, `GET /api/logins` lists
  them and `login.changed` carries them whole. The design login has no card, since nothing detects it failing.
- **A thread's posts have More.** The parent and every reply of a thread pane end their bar with More actions, with Open
  conversation, Mark read on a waiting post, Copy link and Copy id, and Reply in thread stays out of the pane. The bar
  takes `hasMore`, which the notice card turns off.

### Changed

- **A pressed X is stored on the server**, in `~/.claude/sidecar/notices-hidden.json` beside `notices-read.json`, with
  `POST /api/notices/hidden {ids, hidden}` and `hidden` in the feed, so every window agrees. It replaces the 14 days in
  `localStorage`, which 0.108.0 held under `sc:notice-hidden` and which nothing reads now.

## 0.109.0

### Added

- **`/effort` is one pill with the model.** It reads `Opus 5.5 · Extra high`, with the effort as a segment under the models,
  and a click, `/effort` or `/model` typed bare opens it. A pick stays in that session, because the mod puts `effortLevel` and
  `modelSettings` back after Claude Code saves them. The pill reads the level the newest turn really ran at.
- **`/permissions` is a panel.** Rules, the last row of the mode picker, shows Allow, Ask and Deny with where each rule is saved.
  You add one to Only you, Project or All projects, take one out with an Undo for 5 seconds, and a running session picks it up
  with no restart. Would this run? on top answers from Claude Code's own check, which runs nothing. A session started before
  this version has to resume before it can answer.

### Fixed

- **A second model pick in one session no longer saves the first as your default.** The put back read the default from Claude
  Code, whose read can miss a put back, so it now reads the file.
- **A command that only prints no longer opens the dock on a busy machine.** It reads as a dialog while it mounts, so the dock
  now opens only for a screen that stays 2 seconds.

## 0.108.0

### Added

- **The notice stack.** The raises to you are a stack of cards over the window, three at a time with a More for the rest, and
  what stops an agent is a card in it as well: a question, a permission prompt, an escalation or a hire, and a plan waiting
  on you as an Open-only card. A mention has a 5 second bar that a hover or an open Reply stops, and three zones at the
  window's right edge bring a hidden stack back. A question card ends on the free text row. A permission card shows the tool
  and its whole input with Read all, and Allow sleeps until a clipped command is read. X and Open are stored, so a reload
  does not bring a card back. Login cards wait for the login command.
- **`pnpm check:notices`** runs it in both themes with a real question and a real permission prompt answered from their cards.

### Changed

- **The door carries the tool.** A permission question has `tool: { name, input }`, where `input` is the whole input and
  the question line keeps its 600 character cut. `GET /api/notices` asks carry their `options`.
- **A click on a confirmation's bell row brings its card back.** It no longer switches conversation.

### Removed

- The one-notice `ChannelNotice` and `$bossNotice`, which the stack replaces.

## 0.107.2

### Fixed

- **A move made while the server is down reads as what it was.** The server told a new conversation from an old one by the
  transcript's age, so after a restart a `/branch` or a `/clear` read "moved to another conversation", and a plain `/branch`
  left its old key with no process. The kind now comes off the transcript: a branch names the session it forked from, and a
  clear has no turn.

### Added

- **`pnpm check:lifecycle`** runs a stop with a dock tab attached, a stop with the dock following in a page, and a `/branch`,
  a plain `/branch`, a `/clear` and a `/resume` while the server is down.

## 0.107.1

### Fixed

- **A `/branch` no longer cuts a conversation off.** The mod reports only a clear, so after a `/branch` the key had no process
  and every command answered `no-live-session`. The server now follows the pid, every 250 ms and with no command name, so any
  command that moves a session is covered, including one Claude Code adds later. The agent keeps one member, one name and its
  title, each hop goes in `moves.jsonl`, and the channel says it branched.
- **A `/resume` onto a conversation with its own name merges nothing.** That key comes online with its own name and title, and
  the old key goes offline. A named agent that moves onto a conversation with no name takes its name there.
- **A wake sees a stop.** A refresh joined a read already in flight, so for up to 15 seconds a stopped job could read as
  online. A job that now runs another key refuses a wake instead of forking it.
- **A stop no longer answers that the process still runs once it has gone.** It read a cached job list, so it waited 5 seconds,
  refused, and the row stayed online for up to 15 seconds.

### Changed

- `moving.json` now holds every running process, with no expiry, so a move made while the server restarts is caught up.

### Added

- **`pnpm check:lifecycle`** runs a `/branch` from Sidecar and from the terminal, and a `/resume` onto each kind of key.

## 0.107.0

### Added

- **`/artifacts`, `/copy`, `/diff`, `/help`, `/skills` and `/theme` need no terminal.** `/artifacts` and `/diff` open the
  Artifacts tab and Review. `/copy` copies the last answer and `/copy 2` an older one. `/help` opens the slash menu, which
  lists every command. `/skills` prints the skills in use and what each costs. `/theme` switches Sidecar's theme, and
  `/theme dark` or `/theme light` sets it.

## 0.106.0

### Added

- **`/release-notes`, `/memory`, `/keybindings`, `/fast`, `/goal` and `/autocompact` need no terminal.** `/release-notes`
  prints this version's notes, `/memory` the memory files in use, and `/keybindings` makes its file and says where it
  is. A bare `/fast`, `/goal` or `/autocompact` says where it stands and how to change it, and with an argument each
  runs as before.
- **A path in what a command prints opens in Files,** as it does in an answer.

## 0.105.0

### Added

- **`/status`, `/export`, `/add-dir` and `/cd` run with no terminal.** `/status` prints the version, model, account and
  folder. A bare `/export` names the file itself and prints where it went. `/cd` to a trusted folder and `/add-dir`
  inside the working folder just run. Claude Code's own permission question on any other folder opens in the dock.

### Changed

- **The dock opens within about 2 seconds when a command asks a question,** down from up to 5.

### Fixed

- **The dock no longer opens for a command that asks nothing.** The page's list of conversations can be 5 seconds old, so
  a screen that had just closed could read as the next command's. Sidecar now asks for a fresh list first.

## 0.104.0

### Added

- **More actions on a post.** The stream's hover bar ends with a More button, and its menu offers the agent's
  conversation, Mark read on a waiting `@boss` post, Copy link and Copy id. A post of yours has only the copies, and a
  thread's bar has no More. Mark read clears the bell row alone: the raise keeps waiting on your answer. It is stored in
  `notices-read.json`, listed as `read` by `GET /api/notices` and set by `POST /api/notices/read`. Edit and Delete stay
  out.
- **A copied link opens its post.** `<origin>/#/channel/<slug>/<post>` lands on the channel, brings the post to the middle
  and tints it for a moment, and L copies it while the menu is open.
- **`pnpm check:more`** reads the menu, the clipboard, Mark read and a followed link on an isolated server.

### Changed

- **Posted on an Artifacts row goes to the post in Messages** and tints it, as the canvas draws it.
- **`pnpm check:preview` reads the frame's heading before it scrolls,** because an empty frame was the first bug here.

## 0.103.0

### Added

- **The preview.** A picture, an `.svg`, a diagram or a framed page opens over a dark scrim from a post, a thread, the chat
  and the Artifacts tab, with the post's author and time, a zoom, Open and a close. A picture zooms about the pointer and
  drags, a page scrolls and zooms in its card, and Esc or a click on the scrim closes only the preview, from inside a
  page's frame too. `--scrim` is a new token in `@cela/design`, dark in both themes, so this release updates that
  dependency: run `pnpm install --frozen-lockfile` after pulling it.
- **An Artifacts tab on a channel,** after Document and counting what was built. One section per member, newest first,
  with whether a post names the page. An offline member still lists, grayed. A removed member does not, because removing a
  conversation deletes its artifact list. A row opens the preview.
- **`pnpm check:preview` and `pnpm check:artifacts`** read pixels in both themes on an isolated server.

### Changed

- **A page in a post is a still look.** A click anywhere on it opens the preview, which replaces pressing the frame to
  scroll it. The Open button on its bar stays.
- **A diagram opens in the preview** instead of its own dialog, and a picture opens there instead of going straight to
  Files. Open in the preview goes to the pane.
- **A page's frame tells the app about Esc,** because a press inside a sandboxed frame never reaches the app's handler.

### Fixed

- **Following a link from a channel shows the pane.** The faces stay hidden while a workstream view is up, so a file or a
  page opened from a post set the pane and showed nothing. Following a link now leaves the workstream view, and a file
  opened from another conversation's route navigates there.

## 0.102.0

### Added

- **`/login` and `/logout` need no terminal.** `/login` opens the sign-in page in your browser, `/login console` and
  `/login sso` pick the other two methods, and a toast says when it lands or why it failed. `/logout` signs out and says
  so. A message that failed with Not logged in still runs again by itself once the login lands.

### Removed

- **`POST /api/dock/shell` no longer takes `typed`,** since `/logout` was its one use.

## 0.101.1

### Added

- **Every AskUserQuestion ends on a free text row, as in Claude Code,** in the chat and the door. Enter or Send answers
  with the typed words, and a multi-select sends them with its picks. A permission prompt shares the card and has none.
- **`pnpm check:question`** drives a real AskUserQuestion and a real permission prompt on an isolated server, and reads
  the typed words in the transcript.

## 0.101.0

### Added

- **`/context`, `/usage` and `/btw` no longer need the terminal.** `/context` opens the context panel on the prompt bar,
  from any conversation. `/usage`, `/cost` and `/stats` print the plan's limits, the session's cost and its context in
  the conversation. `/btw <question>` asks the conversation's own context on the side, also while a turn runs, and
  prints the answer, which the model does not see on its next turn. A session still on an older mod opens the terminal
  for `/usage` and `/btw` by the net.

## 0.100.3

### Fixed

- **A command's screen no longer holds your next message out of sight.** `/effort`, `/fast`, `/goal`, `/autocompact`,
  `/advisor`, `/skill-doctor`, `/sandbox`, `/auto-mode-setup`, `/mobile` and `/pro-trial-expired` opened a screen in the
  background session, and a message sent after one answered delivered and then sat behind it until someone pressed Esc
  in a terminal. They now open in the dock, as do `/btw`, `/add-dir` and `/cd` with an argument. A command that is on no
  list and leaves its session at `dialog open` opens the dock on that session too, with a toast saying why, including
  one that waited behind a running turn.

## 0.100.2

### Fixed

- **The door keeps the Assistant's answer.** A Stop hook that forces an extra turn replaced the answer with whatever that
  turn said, so a reply could read "Titled it" and lose the summary above it. What was said before a Stop hook now stays,
  and the extra turn adds to it. A transcript's `stop_hook_summary` is a `stop` turn, which the chat does not draw.
- **The Assistant starts named from what you typed,** so the title hook has no reason to force that turn on it.

## 0.100.1

### Changed

- **Any emoji from you clears a waiting `@boss` post, at once,** and it leaves the bell. 👍 and ✅ say yes, 👎 and ❌ say no,
  and any other emoji says only itself.
- **One note follows 3 seconds after the first reaction,** and it carries what stands then, so a ✅ swapped to a ❌ inside
  the 3 seconds sends one no. It wakes an offline author. Every later reaction and every take-back sends nothing, and the
  note that said you took your answer back is gone. A take-back after the note never opens the post, and taking every
  reaction back inside the 3 seconds cancels the note and puts the post back. `SIDECAR_REACTION_DEBOUNCE_MS` sets the 3
  seconds in the server.
- **A reaction on a post that does not mention you notifies no one.** It shows once at the author's next `channel` read,
  which also holds a reaction whose note never went, such as one the server lost to a restart inside the 3 seconds.
- **`rules/sidecar.md` says so,** and `pnpm check:reactions` runs each of these in real time against an agent with an inbox.

## 0.100.0

### Changed

- **A model pick in Sidecar is for this session only.** `/model <name>` always saves the model as the default for
  new sessions, so the mod reads the default before a pick and puts it back after the switch, through
  `POST /api/sessions/:key/default-model`. Only the `model` key changes, and a symlinked `settings.json` stays a link.
  The popover says "this session" again and the row says "for this session only". A `/model` typed in the terminal still
  saves the default.

## 0.99.0

### Changed

- **Every reaction from you reaches the agent whose post it is on, at once and once.** It arrives as `The user reacted in
#<slug>: 👍 on your post <id>: "<text>"`, on a raise or not, like a reply. Before, only ✅ and ❌ on a raise reached it, and
  a 👍 on a raise reached no one and left it red. Only a yes or no on a waiting raise wakes an offline agent, and any other
  reaction leaves it offline, so a 👀 costs no budget. An agent a note did not reach reads it at its next `channel` read.
- **👍 joins ✅ as yes, and 👎 joins ❌ as no,** so each of the four answers a waiting `@boss` post, and taking it back opens
  the post again. A 👍 stored earlier on a raise reads as its answer from the next start, since the fold replays it.
- **`rules/sidecar.md` says a reaction is the user's answer,** so an agent acts on it and never asks again.

## 0.98.3

### Fixed

- **A cleared agent wakes again.** 0.98.2 refused every key with no turn in it, which left an agent cleared and then offline,
  such as after the daemon's 8 idle hours, offline for good. A job now wakes through `claude respawn` whatever its session
  holds, on its key and with its name, from an `@` or from Resume. Only a key no job holds and with no turn in it is refused.
- **A woken conversation reads its message as the user's words.** The inbox opens before the mod's hooks load, so a message sent
  in that gap reached Claude as "Another Claude session sent a message" with the raw `[[sidecar ...]]` frame, in about one
  wake in three, and that includes the `@` that woke `19384d90`. A wake now waits for the mod's first report, at most 5 seconds.
- **A wake that cannot start says so once.** A failed `claude respawn` or `--resume` is logged by `wake` and refused, so Resume
  answers 409 with the reason instead of a server error.

## 0.98.2

### Fixed

- **A second clear is never a second command.** A clear while one is in flight sends nothing and answers the first move,
  and a clear on a key that already moved answers that move. Clear context shows a toast and a disabled Clearing context
  from the click until the move lands, because a compact can hold it for 36 seconds.
- **A process that switches twice ends with one identity.** The server follows the pid until its session id holds still
  for a second and records each hop in `moves.jsonl`, so every old key resolves to the last one. The name, row, channels
  and lists arrive there, and the channel shows one clear line. Before this, the second hop left a nameless second member
  and a ghost an `@` could wake.
- **The old key no longer rejoins a channel after a clear.** An agent's CLI reads jobs off disk, where a job's id is its
  first one, so every clear wrote a join and a left line for the old key on the next read from a CLI, and `claude agents`
  answers the same first id after a stop. A job with no process now answers `resumeSessionId`, and a key a move left is
  no conversation unless a process holds it.
- **A stopped conversation wakes on its own key.** `claude --bg --resume` on a job's own conversation started a new
  conversation with a new key and a new name, so an `@` to a stopped member forked it and reported a miss. A wake now runs
  `claude respawn <job>`, which keeps the job, the key and the title, and only uses `--resume` for a key no job holds.

### Changed

- **A key with no turn in it is never woken.** A transcript with only a `/clear` and Sidecar's note has nothing to
  resume, so an `@` reports the miss and Resume refuses with the reason. This includes an agent that was cleared and
  then went offline before its next turn, for example after 8 idle hours, which stays offline until it is removed.

### Added

- **`pnpm check:lifecycle`** runs real `claude` background conversations, with the real daemon and the real mod, against an
  isolated server and a local stub of the Messages API, so it needs no login and spends no tokens. It runs two clears
  under a held `/compact` and a held turn, a typed clear on top of a Sidecar clear, a clear then an `@` to the old key, a
  stop then an `@`, a key with no turn, and undo, and after each it asserts one process, one key, one member and one name.

## 0.98.1

### Fixed

- **A hovered post takes the tint a focused one has,** with its pills on the raised colour and its text where it was, as
  the canvas draws it. The bar sits 16px above the post, and the stream and a thread leave 18px above their first post,
  so the scroller no longer cuts the top of the bar on a first post. `pnpm check:reactions` reads the tint, the pills and
  the bar's place in both themes.

## 0.98.0

### Added

- **Reactions on a post, as in Slack.** Any emoji, as a pill with its count under the post in the stream and in a thread,
  yours in violet, with a dark tooltip of who reacted. A bar on hover has ✅ 👀 👍, Add reaction and Reply in thread, and
  the picker has search, the categories and Frequently used. Emoji data comes from `gemoji`, a new dependency, so a release
  runs `pnpm install` once.
- **`sidecar task <slug> react <id> <emoji|:shortcode:>`** reacts as an agent or the Assistant, does nothing on a repeat,
  and `--remove` takes it back. A second agent that adds 🙋 to a post is told who took it first, and `channel` shows the
  reactions on each post and lists what you reacted to on the agent's posts since its last read, once.
- **`POST /api/tasks/:slug/react`** with `{ post, emoji, remove? }`, and `react` and `unreact` lines in the channel's file.
- **`pnpm check:reactions`** drives all of it in a thread in both themes, and through the CLI.

### Changed

- **✅ or ❌ from you answers a waiting `@boss` post.** The raise clears, leaves the bell, and the author hears yes or no at
  once, like a reply. Taking it back opens the raise again and the author hears that. Any other emoji leaves it open, and
  reaches the author with its next `channel` read, never as an interruption. A raise keeps only its red tint: the Raised to
  you row and the Answered by you line are gone.
- **`rules/sidecar.md` teaches the five meanings** ✅ yes, ❌ no, 👀 seen, ❓ say it again, 🙋 I take it, and to write a
  raise as a yes-or-no question when it can.

## 0.97.0

### Changed

- **A model pick in Sidecar switches with no terminal step.** The mod answers `allow` to Claude Code's
  `PreModelSwitch` hook while a run Sidecar asked for is going, so the confirm that only the terminal shows stays
  shut, for the picker and for a `/model <name>` typed in the prompt. The popover keeps the cost warning, and its button
  is now Switch. A `/model` typed in the terminal still gets the confirm, and a settings hook that asks or blocks still
  wins. A Fable pick that needs credit consent still opens that dialog in the terminal, which no hook can answer.
- **The popover says what `/model` does to your default.** `/model <name>` saves the model as the default for new
  sessions, in the terminal too, and Claude Code has no way to run it for one session. The popover said "this session",
  and now says "also your default for new sessions".

## 0.96.4

### Fixed

- **A channel's system lines show only on the day they happened.** Yesterday's "went offline", "joined" or "removed" read
  as if it had just happened, so a line from an earlier day leaves the stream, and the view drops it when the day turns
  with the window open. Posts stay, and `sidecar task <slug> channel` still prints every line.

## 0.96.3

### Fixed

- **No other site can frame a page of Sidecar.** A foreign page could frame an artifact, an upload or the app itself,
  and the framed page ran in Sidecar's origin with the API. Every route now answers `frame-ancestors 'self'`, which the
  desktop app's webview session keeps for Sidecar's own pages. The frames in the chat and the pane load as before. A
  foreign page can still send a tab to an artifact, and `pnpm check:origin` prints that as a note.

## 0.96.2

### Fixed

- **The API answers only Sidecar's own hosts.** `Access-Control-Allow-Origin: *` let any web page read every
  conversation, post a message as you and start an agent. Now `sidecar.localhost`, `localhost` and the `stream-*` hosts on
  Sidecar's own port are allowed, and anything else gets 403 on read and write, `Origin: null` and an encoded path such
  as `/%61pi/spawn` included. A cross-site request with no `Origin` gets 403 through `Sec-Fetch-Site`, and a name rebound to
  this machine gets 403 through its `Host`. The CLI, the hooks and the agents send no `Origin` and work as before, and that
  now reaches the dock, runs, `stop-all` and `notices/done` too, since the checks on those routes went. A page opened from
  `file://` can't post here.
- **A page framed in the chat or a post runs sandboxed.** It has an opaque origin, so it can't reach the API, and Open in
  the pane stays as it was. The frame keeps the app's theme, a pinch, web links and storage held in memory. A local link and
  a file beside an attached page need Open.

### Added

- **`pnpm check:origin`** tries the API from a real page on another port and from a page framed in a post.

## 0.96.1

### Fixed

- **Esc on a diagram opened larger closes only the diagram.** It used to close the thread behind it too, because the
  thread reads Esc once the press is done. `pnpm check:thread` now clicks the diagram open and presses Esc.

## 0.96.0

### Fixed

- **A frame in a post or the chat no longer stays empty.** The page's document waited for a connection that never came:
  Chrome gives one host six, and each window held two streams on it, so with a few windows a frame, a picture or a
  diagram waited behind them. Every stream now takes a host name of its own under the page's, such as
  `stream-1a2b3c4d.sidecar.localhost`, on the same port. `Access-Control-Allow-Headers` gains `last-event-id` for it.
- **A diagram scales down to the column and never clips,** and a click opens it at its own size.

### Changed

- **A picture is the picture.** An attached or pasted image draws at the column's width, or at its own size when that is
  smaller, with no card and no file chip, each on its own row, and a click opens it in Files. This holds in a post, a
  thread and the chat.
- **An `.svg` draws inline,** through `<img>`, so a script inside it never runs.
- **An attached `.html` draws as a frame,** like a page's path alone on its line, and an agent's `Attached:` image,
  `.svg` or `.html` and its image path alone on a line draw in its posts, served by its own conversation.
  `AttachedFiles.imagesOf` is now `mediaOf` and also returns the pages.

### Added

- **`pnpm check:thread`** reads pixels in a thread at its real width, in both themes: a picture and an `.svg` fill the
  column, a diagram stays inside it, a frame's document holds its page, and a frame still loads while four streams hold
  the page's host.

## 0.95.0

### Changed

- **One top bar.** A channel's name, chip, topic and members move up into the top bar beside the run widget, so the
  channel no longer has a second bar above its tabs. An agent's conversation now names the agent in that bar, with its
  icon, role and subject, and a conversation with no agent shows its title there. The tabs stay a row of their own.

## 0.94.2

### Fixed

- **A build that crashes at boot no longer leaves you without Sidecar.** The old build stays until the new server
  answers. If that takes more than 30 seconds, it comes back, the old server starts, and `sidecar restart` exits 1.

## 0.94.1

### Fixed

- **A channel post draws as markdown,** through the same `Prose` the conversation uses, in the stream, a thread, the
  raise's notice and the DMs tab. Bold, links, quotes, lists, tables, headings and code with its copy button show as
  written, a closed mermaid fence draws, and a page's path alone on its line frames. Before, a post showed `**bold**`
  and backticks as typed. A mention keeps its colour and tip inside a list or a quote, and one in code stays a word,
  as `Reach` reads it, so an unclosed fence no longer notifies a name inside it.
- **The reply-to line, the DMs list, the bell and a system notification strip the markers,** so a raise reads
  as plain words and never shows `**` or backticks.
- **An agent that the user or the Assistant mentions in a reply can answer in that thread.** The note said so, but the CLI
  refused with `you are not in #board`, because only the thread's first post was checked for the mention.

### Changed

- **`markdown-exit` 1.1.0-beta.2 is a direct dependency,** the version `comark` already pins, so the markers can be
  stripped in one synchronous call. `ChannelCast.segmentsOf` is gone, and `ProseKeys` replaces `proseConversation`.
  Nothing else changes for a caller.

## 0.94.0

### Changed

- **A release covers the page for a second or two.** `sidecar restart` builds beside the running server and swaps only
  after that, where it used to stop the server and make you wait through the whole build. A failed build changes
  nothing and Sidecar stays up, with the log at `~/.claude/sidecar/build.log`. `sidecar update` on the
  web surface restarts the same way.
- **Each window follows on its own.** A window lets go only of the automatic tab it opened, so the desktop app and
  Chrome no longer close each other's tab. It shows another window's automatic tab only on the conversation they share,
  and its own tab goes when it closes. A reload attaches anew instead of finding the old tab.

### Fixed

- **The cover lifts as soon as the server answers.** While the server is down the page asks every second instead of
  every 5 seconds.
- **The desktop build takes the restart lock too,** so `sidecar update` cannot build over another restart.

### Added

- **`pnpm check:windows` and `pnpm check:restart:cli`** prove two windows and the real `sidecar restart` on private
  servers. The second one needs a worktree, because it swaps its own checkout's build folder.

## 0.93.0

### Added

- **Two restarts never build at once.** `sidecar restart`, `start` and `stop` take a lock, so a second one waits and
  then says `waited 12 s for another sidecar restart`. Before, two builds over one checkout could fail with no error.
- **`pnpm check:restart`** drives a real restart in headless Chrome on a private server with its own port and config
  folder, so a live test of a restart never takes the shared server down.

### Fixed

- **The keyboard comes back in the terminal after a restart.** A tab that ended took the focus with it before the page
  saw the server go, so only the composer got its keyboard back.

## 0.92.0

### Added

- **A bell lists what waits on you.** Beside More, with a count: unanswered `@boss` raises, open escalations and hires,
  conversations on a question or a prompt, and finished temporary workstreams. A click goes to the place, Done keeps a row
  out without answering, stored in `~/.claude/sidecar/notices-done.json`, Clear all raises empties the old raises once, and
  Earlier shows what settled in the last 7 days. `GET /api/notices`, `POST /api/notices/done` and the `notices.changed` topic
  are new.

### Changed

- A raise marked done no longer counts as raised, in the tree, the channel or `channel.changed`, and its author is told
  nothing. A later reply still reaches them.
- A click on a raise's system notification now brings up its notice with Reply, and opens the thread only when the raise
  is settled or another reply is in progress.

## 0.91.0

### Changed

- **A restart leaves you on your conversation.** The page shows Reconnecting over it and comes back on it, with your
  draft and the keyboard where they were, and the dock attaches again. It goes to Listening only when the conversation
  stopped or was removed. This reverses 0.17.0, which sent the page to Listening on every restart.

### Fixed

- **`pnpm test` no longer fails or hangs on a slow first exec.** macOS can hold the first exec of a new script for
  3 seconds, which was the whole budget of a DockTabs test, and a failed test left a process that kept the run open.
  The fixtures run once before the tests, and the run now exits when its tests end.

## 0.90.0

### Added

- **`sidecar check <slug|path>`** runs a page of the artifact folder in headless Chrome, from the route the pane and the
  chat's frame use, and prints each script error, console error and failed request, with exit 1 when there is one. The
  rule now has an agent run it and fix what it prints before it sends a page's path, because a broken page in the chat
  costs more than text. It says that a page runs, not how it looks.

### Changed

- **`pnpm check:render` runs WebGL in software** instead of disabling the GPU, so a 3D page no longer reports a false
  failure.

## 0.89.0

### Added

- **A mermaid fence draws in the chat.** A closed ` ```mermaid ` fence in a conversation, a comment or a side question
  draws as the same SVG a `.md` page draws, through the one renderer and `POST /api/diagram`, on the theme's tokens, so
  a theme flip needs no second draw. The bar keeps the copy button and adds a toggle to the source. A fence with no
  closing line stays code, and the code stays up until the SVG is in hand.
- **A page frames in the chat.** The path or slug of a page, a markdown document or a notebook in the artifact folder,
  alone on its own line of an answer, draws a frame under that line with its title, a fixed height and Open, which opens
  it in the pane. The frame uses the pane's stage, follows Sidecar's theme and loads only when it scrolls into view.
  A wheel over it keeps scrolling the chat until you press the frame. In a sentence or a bullet the path stays a link.
- **Agents pick a format.** `rules/sidecar.md` and the prose rule say how: text under about 120 words by default, a
  fence for a flow, an order, states or a relation, a table for a comparison, and a page with its path alone on a line
  for interaction, real data or more than a screen.

### Changed

- **A broken flowchart keeps its source on a page too.** The renderer draws what it can read and drops the rest, so a
  line cut off mid-way or a glued `A-->B` used to draw the wrong diagram. These now stay a code block in the chat and on
  a `.md` page. The check covers flowcharts, and in the other diagram types a line the renderer cannot read still drops
  in silence. All 58 fences in the artifact folder draw as before.
- **`/artifact/<slug>?cells=static`** draws a notebook without its run buttons, for a frame where nothing listens for a run.

## 0.88.1

### Fixed

- **Moving between conversations lets the old automatic tab go.** The page's event parser dropped the tab's automatic
  mark, so in 0.88.0 a tab from each conversation you visited stayed in the dock and kept holding that conversation.

## 0.88.0

### Added

- **The terminal on a conversation attaches to it.** Opening the dock's terminal on a conversation shows it attached,
  with nothing typed, and moving to another conversation follows. The automatic tab detaches when you move on or hide
  the dock, so the agent keeps running and the tabs do not pile up, while a tab you or a command opened stays. A move
  leaves the keyboard where it is. An offline conversation gets a shell and an Attach button, because `claude attach`
  starts a stopped session, and `POST /api/dock/session` answers 409 to `"automatic": true` for one. With no
  conversation in front the dock opens a shell as before, and ⌘T still does.
- **A conversation's tab leaves the list as soon as it starts to detach,** so moving straight back attaches it anew.

## 0.87.0

### Added

- **A workstream is permanent or temporary.** `kind: permanent` in the stamp marks one that abstracts a part of the
  project and never closes, and no field means a temporary spinoff. `sidecar task new --permanent` and
  `sidecar task <slug> kind permanent|temporary` set it, each with one history line. It needs Mode 0.29.0, whose
  `artifact stamp` keeps the line. The eight standing workstreams are stamped permanent.

### Changed

- **A permanent workstream cannot close.** `done` and any other move to finished or archived refuse on it and say why,
  and the task menu and the status strip offer no Archive.
- **The channel header stops calling every workstream temporary.** The chip "Temporary" shows on a temporary one alone,
  a permanent one has no chip, and the tip reads "The workstream's channel".

## 0.86.0

### Added

- **A workstream can have a one-line description.** Describe, under Rename in the task menu, and
  `sidecar task <slug> describe "<line>"` or `--clear` set it, and `sidecar task new` takes `--description`. It lands in
  the stamp as `description:`, at most 140 characters, and each change is one history line. It needs Mode 0.28.0, whose
  `artifact stamp` keeps the line, because each stamp writer drops a field it does not list.

### Changed

- **The channel's topic is the description, or the title alone.** It no longer says "Workstream · title · closes when
  it ships", which was false for a long-term workstream and repeated the chip. An archived channel says it is read only
  in its chip's tip. The tree row's tip shows the title and then the description.

## 0.85.1

### Fixed

- **An `@name` wakes an offline member and delivers the note,** whoever wrote the post, so the member takes it up in
  its next turn. Before, `Channels.post` reported it as missed and left it asleep. `@all` still reaches online members
  only, and an `@` to a removed member is still refused. The CLI says `woke <name> from offline and delivered it`, or
  `could not wake <name> from offline` when the resume fails, and the composer's `@` picker lists offline members too.
  The post's reach gains `asleep`, the keys that were offline when it was posted; older posts read it as empty.

## 0.85.0

### Added

- **Stop every agent from the sidebar.** Three dots in the tree's top row open a More menu whose first item is Stop all
  agents. It asks first, with the count, and `POST /api/sessions/stop-all` runs `claude daemon stop --any` once. Every
  background conversation on the Mac goes offline, and terminal sessions stay.
- **A normal quit of the desktop app asks when an agent is online**, with Keep running and quit as the default, Stop all
  and quit, and Cancel. A logout or a shutdown never asks. macOS Force Quit cannot ask, since no app can catch SIGKILL.

### Changed

- **`sidecar setup` quits the running app with `--quit`** in place of an AppleEvent and a SIGTERM, because both of those
  now ask about the agents and would have held up the install.

## 0.84.0

### Changed

- **System Settings lists one Sidecar.** `sidecar update` signs `Sidecar.app` with the Apple Development identity in
  your keychain when there is one, and ad hoc otherwise, so its designated requirement stays the same across builds
  and a privacy grant survives an update. The `Sidecar Server` helper goes back inside
  `Sidecar.app/Contents/Helpers`, because macOS takes code inside an app for that app. `~/.claude/sidecar/Sidecar
Server.app` from 0.83.0 is gone, and the web surface's prompts name `node` again, since it has no app.

## 0.83.0

### Changed

- **The `Sidecar Server` helper moves out of `Sidecar.app` to `~/.claude/sidecar/Sidecar Server.app`,** and
  `sidecar start` builds it. macOS took the helper inside the app for `Sidecar.app` itself, whose ad-hoc signature
  changes with every build, so a privacy grant would have gone at the next update. On its own, the helper keeps one
  signature, so a grant to Sidecar stays. It no longer needs the desktop app, so the web surface gets it too.
- **`sidecar uninstall` also removes the LaunchAgent and the helper,** so nothing named Sidecar starts at login
  after it.

## 0.82.2

### Fixed

- **A restart that changes the LaunchAgent no longer leaves Sidecar down.** `launchctl bootout` returns while
  launchd still tears the old service down, and the start that followed revived the old one, which the teardown then
  killed five seconds later, so the server was gone with nothing loaded. `sidecar start` now waits until launchd has
  dropped the old service, then loads the new one.
- **The LaunchAgent no longer names `local.sidecar.desktop` as its app,** since macOS ignores that without a Team ID.
  Login Items lists it as Sidecar anyway, from the helper's own name.

## 0.82.1

### Fixed

- **A notebook and the test suite no longer write into Xcode.app.** Jupyter creates `etc/jupyter` under its Python's
  prefix, which on a Mac whose `python3` is Xcode's is inside Xcode.app, so macOS refused the write and, from 0.82.0,
  would ask for App Management in Sidecar's name on every notebook run and `pnpm test`. Sidecar now builds a venv at
  `~/.claude/sidecar/python` with `jupyter_server` and `ipykernel` in it the first time a notebook runs, about a minute
  with the network, and starts Jupyter and the tests from it. `SIDECAR_PYTHON` still overrides it. The venv does not see
  the packages of the `python3` it was made from, so a notebook that imports one needs
  `~/.claude/sidecar/python/bin/pip install <package>`.

## 0.82.0

### Changed

- **A privacy prompt from Sidecar names Sidecar, not node.** `Sidecar.app` now carries a helper,
  `Contents/Helpers/Sidecar Server.app` (`local.sidecar.server`), and the LaunchAgent starts the server through it,
  so macOS takes Sidecar as responsible for the server, its terminals and every agent under the Claude Code daemon
  it starts. The helper's ad-hoc signature is the same on every build, so a grant survives a restart and a
  `sidecar update`. Run `sidecar update` once in your own terminal to install it.
- **The server's Node is whatever your interactive login shell runs,** so changing nvm's default no longer leaves the
  LaunchAgent pointing at a removed version. The plist no longer carries `PATH`, `SHELL` or `LANG`, since the shell
  sets them.
- **`sidecar start` says when the LaunchAgent on disk is out of date** and only your own terminal can reload it.
- **The LaunchAgent names `local.sidecar.desktop` as its app,** so Login Items lists it under Sidecar.

## 0.81.4

### Fixed

- **A permission prompt reads needs input, not working.** A prompt sets no flag on the turn bus, so a conversation on
  one kept its turn open and showed the working mark until someone opened it. The session registry's `waiting` status
  now wins over a turn open, as a question already did, which Claude Code writes with `waitingFor: "permission
prompt"` while the prompt shows.

## 0.81.3

### Fixed

- **A running agent shows the working mark over every exclamation.** A blocked or raised workstream kept its red mark
  while its Individual Contributor worked, and an agent with an escalation open read needs input mid-turn. A turn open
  now wins over the workstream's own state and raise, and over an open escalation, and the exclamation comes back when
  the turn ends. A question or a permission prompt holds the turn, so it still reads needs input, and so does another
  Individual Contributor of the workstream that waits on you with no turn open.

## 0.81.2

### Fixed

- **A conversation that outlived your login can restart Sidecar again.** Such a shell cannot resolve
  `sidecar.localhost`, so the CLI did not see Sidecar and `stop` refused to touch the port. The CLI's own requests,
  `status`, `stop`, `restart`, `open`, `task` and `terminal`, now reach the server on `localhost`, while the page it
  opens keeps `sidecar.localhost`.

## 0.81.1

### Fixed

- **A slug that names an artifact exactly always opens it,** whatever the conversation has read. A conversation that had
  read `x-specimen.html` could not run `sidecar task x channel` on `x.md`, because the prefix hit in its own pages won
  before the exact match among all of them was tried. Every pool now gets its exact match before any prefix or
  substring, and a conversation's own pages still come first inside each stage.
- **`post`, `invite` and `uninvite` name the channel by its slug when given a path,** where they printed the path.

## 0.81.0

### Changed

- **Sidecar's server runs as a LaunchAgent in your login session,** `local.sidecar.server`, so it starts at
  login and stops at logout. `sidecar start` and `restart` build it and hand it to launchd instead of running it as
  their own child, because a server started from a shell that outlived its login kept that dead session, and its
  terminals then failed `git fetch` with "No user exists for uid 501" and its file watches failed with EMFILE.
  `stop` holds it down through `~/.claude/sidecar/server.held`, which is how a conversation launchd no longer
  answers still restarts it. The first `sidecar start` has to run in your own terminal, and the CLI prints the
  command when the LaunchAgent is missing. The server now gets only `PATH`, `SHELL`, `LANG` and the variables it
  reads from the shell that installs it, not that shell's whole environment.
- **`sidecar status` says whether launchd runs the server in your login session.**
- **The desktop app asks launchd for the server** when the LaunchAgent is installed, so it no longer starts a
  second copy that races it for the port.

## 0.80.0

### Added

- **`/invite @name` makes an agent a guest of a channel without moving it.** It keeps its own title, its row and its
  workstream, and gets what a member gets: an @ and `@all` reach it, and it posts and mentions members. The channel
  writes "Yuki joined as a guest · invited by you", and `/uninvite @name` takes it out with a line of its own.
  `POST /api/tasks/<slug>/invite` and `/uninvite` take `{ key }`, and a Domain Lead uses
  `sidecar task <slug> invite <@name|key>` and `uninvite`, which refuse anyone but the user, the Assistant and the
  channel's own Domain Lead. A guest is stored as an `invite` line in the channel, since membership otherwise comes
  from titles, and a channel member answers `guest: true`.

## 0.79.1

### Fixed

- **The dock never types a command into a conversation that waits on a question or a permission.** An Enter there
  picks the first option, so `/login` typed into an open permission prompt could approve a tool use nobody saw.
  `POST /api/dock/session` now answers 409 with the reason, which Sidecar shows, and the dock checks again right
  before it types, for a prompt that opens while the attach draws.

## 0.79.0

### Added

- **A command that draws its own screen runs in Sidecar's terminal.** `/login`, `/status`, `/usage`, a bare
  `/model` and every other command that used to say "Run it in your terminal" now opens its conversation in the dock
  with `claude attach` and types the command there, from the prompt, the door, an Individual Contributor's field and
  the channel. In the channel `/login`, `/logout` and `/design-login` need no `@name`, since a login is the machine's.
  `/logout` opens a shell that runs `claude auth logout` instead, since Claude Code ignores it in a background session.
  `POST /api/dock/session` and `POST /api/dock/shell` take an optional `typed` slash command line.
- **`/logout` and `/design-login` are on the terminal list,** since Claude Code draws both and refused them from Sidecar.
- **A message that failed with "Not logged in" runs again once a login lands,** with nothing to send. The mod keeps it
  and submits it again as your words when the session holds a login, from your terminal, the dock or any other
  conversation. A spare process from before the login needs nothing, since Claude Code reads the login on the next message.

### Changed

- **The server, not the mod, decides which builtins draw a screen,** from one list in `shared/utils/slash-command.ts`,
  so a conversation started on an older mod gets the new list without a restart. The mod's own "Run it in your
  terminal" toast is gone, since the app never sends it such a command.

### Fixed

- **The notebooks test checks for leftover processes with `ps`,** since `pgrep` fails outright while macOS's sysmond
  cannot be reached.

## 0.78.0

### Added

- **Drag a project or a workstream to reorder the sidebar.** A project moves by its row among the projects, and an open
  workstream moves among its own project's workstreams, with a line where it lands. The order is kept in the browser as
  `sc:org-order`, so it lasts across reloads, and a new project or workstream follows the ones you placed. A project
  keeps its colour when it moves.

## 0.77.9

### Fixed

- **A running conversation shows under its workstream from its first turn.** Agent view keeps the name a process started
  with, often its first prompt, until its turn ends, so the tree could not read a role from it and the row stayed out
  of the workstream while the channel still found it. An online conversation now takes the latest custom title in its
  transcript, read past the tail window because a long first turn pushes the record out of it, so a title or a drop's
  rename shows at the next poll. The tree, the channel's members and its posts read that one name, where a post from
  such an Individual Contributor had landed as the user's. A running process's own name no longer outranks its transcript.

## 0.77.8

### Fixed

- **Stopping Jupyter waits for the server to end.** Sidecar sent one SIGTERM and moved on, so a server that did not
  handle it stayed alive and kept the process open, which hung a full test run after the notebooks test. It now ends
  each kernel's session first, signals the server, waits for the exit and kills it after five seconds, in Sidecar's
  own shutdown too. The notebooks test checks that it leaves no process behind, with a fake server that ignores SIGTERM.

## 0.77.7

### Fixed

- **A name mentions the channel's own before a namesake in another project.** Names are unique in a project only, so
  `@Luca` for a removed member of the channel reached a live Luca elsewhere. It now resolves to the removed member and
  is refused with the reason, in the post route, the composer's marks and part 10's commands alike.
- **A name two agents outside the channel share is refused with both,** each with its key and project, as "@twin names
  Twin `dd000008` in meta and Twin `dd000009` in Home, outside #board, so @ the key of the one you mean".

## 0.77.6

### Fixed

- **The removed-member test in `channel.test.ts` no longer fails about one run in 190.** Its member drew a random
  name, which is unique in its project only, so when NELL in Acme drew the same one, `@<name>` rightly reached NELL as
  an outside read instead of being refused. The member now has a fixed name that no draw gives. The app is unchanged.

## 0.77.5

### Fixed

- **A kept message no longer reads as dropped when the machine is slow.** Under load Claude Code can write a kept
  message's enqueue record more than a second after it lands, so 0.77.4 called it a repeat and its sender sent it
  again, which the agent then read twice. The delivery now waits up to five seconds for the record. A kept message
  still returns as soon as its record is written, and only a real drop takes the full five.

## 0.77.4

### Fixed

- **Every repeat Claude Code drops reads as dropped, not only the first.** Claude Code throttles its drop notice, so
  0.77.3 caught the first repeat and later ones read as delivered. The delivery now checks the recipient's transcript:
  Claude Code writes an enqueue record for every message it keeps and none for one it drops, so a message that landed
  with no record within a second comes back `dropped-as-repeat`. This works with the mod of any conversation, however
  old.

### Changed

- **A kept message reads as delivered as soon as its enqueue record is written,** without 0.77.3's 300ms grace.
- **`POST /api/sessions/<key>/dropped` and the `message.dropped` event are gone,** since nothing reads the notice now.
  A conversation started on 0.77.3 still posts to the route, and the 404 changes nothing.

## 0.77.3

### Fixed

- **A message Claude Code drops as a repeat no longer reads as delivered.** Claude Code throws away a message that
  repeats the last one its sender sent that session, and says so only in a notice. The mod now reports that notice as
  `POST /api/sessions/<key>/dropped`, a delivery waits up to 300ms past the landed answer for it and comes back
  `dropped-as-repeat`, the prompt, the door and a workstream's message box keep your words and tell you to change them,
  a channel post lists the member under `repeated` and tells its author, and `relay` prints `dropped`.

### Changed

- **`Delivery` is one type in `shared/types/session.ts`,** used by the session routes and the app in place of three copies.
- **A message to an agent takes about 300ms longer to read as delivered,** the grace for Claude Code's notice. A
  conversation started before 0.77.3 runs the old mod, so its repeats keep reading as delivered until it restarts.

## 0.77.2

### Fixed

- **A scoped package name is no mention.** `@cela/design` read as `@cela`, so the channel refused a post that named
  one, and a `/spawn` whose prompt named one stopped before it started. A name with a slash after it stays the word it
  is, in a post, in the composer's highlight and in the handover post.
- **The spawn test no longer fails under load.** It waited a fixed 900 ms for the join line, and its fake `claude`
  rewrote the session's name whenever the jobs list refreshed. It now waits for the join line with a deadline, and the
  fake registers a session only when it launches one.

## 0.77.1

### Fixed

- **A removed member no longer leaves the channel's list without a word.** The first catch-up that finds a member
  with no conversation left writes one `removed` line, "Lou was removed · the posts stay, and an @ no longer reaches
  them", in place of the offline line it wrote before, and never a second one. A conversation removed before this
  release gets its line the first time its channel is read after it.

## 0.77.0

### Added

- **The agent icon carries a presence dot at its corner,** filled with the `success` green while the agent is online
  and a gray ring with no fill once it is offline, on every row, chip, hover card, post, thread and DM. It replaces the
  stop square, and an offline icon keeps its colour, since gray now means removed.
- **A removed conversation keeps its name and icon from `agents.jsonl` wherever it still shows.** It leaves the
  channel's member list, the channel answers it apart as `removed`, and its posts stay grayed out with a short gray bar
  under its picture. An @ to it, by name or key, is refused with the reason, and so is `/offline`, `/online` or a
  Claude Code command aimed at it from the channel.

### Changed

- **Killed and alive read offline and online everywhere you read them:** the tree's rows and tips, the hover card's
  Status, the marks, the channel's lines and member list, the specialist chips, the strip and its note, the menus and
  the CLI. Kill reads Take offline, "Kill its N agents" reads "Take its N agents offline", "Kill its agents first"
  reads "Take its agents offline first", and Resume stays. The CLI verbs and the routes keep `kill` and `resume`.
- **`life: "alive" | "killed"` is `presence: "online" | "offline"`** on every session, `conversation.changed`, the
  kill and resume answers and the channel's members, and a specialist's `killed` state is `offline`. A running
  session on the old mod posts `killed` for an aborted specialist, which the server refuses until it restarts, so that
  specialist reads from its transcript meanwhile. `events.jsonl` keeps its old `life` lines, which the reader skips.

### Migration

Run once from Sidecar's checkout with the server stopped, after pulling this release:

```sh
node tools/migrations/killed-to-offline.ts --dry   # prints what it would change
node tools/migrations/killed-to-offline.ts
```

It rewrites the channel lines `"kind":"kill"` to `offline` and `"kind":"resume"` to `online`, and a join line's
`"killed":true` to `"offline":true`, in `~/.claude/sidecar/channels/*.jsonl`, leaving every other line byte for byte.
A second run changes nothing. Until it runs, those lines fail to parse and the channel drops them.

## 0.76.0

### Added

- **One slash menu, Claude Code's commands plus Sidecar's.** The prompt, the door, an Individual Contributor's field
  and the channel's composer list both. Sidecar's rows read `sidecar`, exist only in Sidecar and are never
  registered with Claude Code, and a name Claude Code lists or answers to stays Claude Code's.
- **`/spawn [opus|sl] <prompt>` starts an agent** in the workstream you are in: an Individual Contributor on Sonnet at
  xhigh, Opus with `opus`, the Solution Lead with `sl`. Its title carries the slug, it joins the channel with a line
  saying you spawned it, and your prompt is posted there as its handover. Outside a workstream it starts a plain
  conversation in the project. The project's Domain Lead gets a note that asks nothing of it. `POST /api/spawn`
  answers `{ key?, role? }`.
- **`/offline @name` and `/online @name`** take an agent offline or back, over the kill and resume routes.
- **In the channel a Claude Code command takes an `@name`** and runs in that agent: `/compact @Eva`, `/clear @Eva`.

### Fixed

- **A door message that opens with a dash starts the Assistant** instead of failing as an unknown option, because
  `Roles.launch` ends its options with `--`.

## 0.75.0

### Changed

- **The app is called Sidecar.** The desktop bundle is `~/Applications/Sidecar.app`, and its window, menu, Dock name
  and the page title say Sidecar, as does the manifest the CLI and the shell use to tell Sidecar from anything else
  on the port. The Electron packages are `sidecar-desktop` and `sidecar-app`. The bundle identifier
  `local.sidecar.desktop` is unchanged, so macOS keeps what it granted the app.
- **The shell strips the app's name from the user agent** it shows pages, which Electron builds from the product name,
  so the token to strip is now `Sidecar/<version>`.

### Migration

- **What moved.** Electron names its userData folder after the app, so `~/Library/Application Support/Claude Code Sidecar`
  becomes `~/Library/Application Support/Sidecar`, carrying the imported Chrome cookies, the import marker, so no
  Keychain prompt comes back, and the saved zoom. `~/Applications/Claude Code Sidecar.app` is removed.
- **The install does it.** `sidecar setup desktop` and `sidecar update` run
  `tools/migrations/claude-code-sidecar-to-sidecar.ts` before they place the new bundle. It quits the old app if it
  runs, moves the folder when `Sidecar` has none yet, and removes the old bundle. `--dry` prints the plan, and a
  later release drops the call.
- **Stop Sidecar before pulling this release.** A server on an older build answers as `Claude Code Sidecar`, so
  `sidecar stop` from this build refuses it as not Sidecar, and a `sidecar update` that pulls this release still
  runs the old code for its install. Run `sidecar stop`, `git pull`, then `sidecar update`.
- A Dock icon pinned to the old app points at nothing now, so pin Sidecar again.

## 0.74.0

### Added

- **Clear context in a conversation's menu,** for one that is alive. It stops a running turn, runs `/clear` in that
  session and keeps the agent: its name, icon, title, tree row and channels move to the new session id, the channel
  reads "You cleared Eva's context", and the agent gets a note on who it is and where its workstream stands. An Undo
  toast, or ⌘Z, resumes the old conversation in the same process. `POST /api/sessions/<key>/clear` and `/unclear`
  answer `{ from, to }`.
- **A conversation's identity follows a `/clear` from anywhere.** The mod reports it from its session end hook to
  `POST /api/sessions/<key>/clearing`, the process is held under its old id in `~/.claude/sidecar/moving.json` until
  its name, artifacts, row and channel membership have moved, and the move lands in `moves.jsonl` and on the bus as
  `session.moved`.
- **A key that moved still reaches its agent.** A delivery, a relay, a wake or an `@<key>` to a key a clear moved away
  goes to where it went, and the old transcript is never woken as a copy.

### Changed

- **A job is keyed by its current session id,** and `claude stop`, `rm`, `attach` and a rename take the job's own id,
  which a clear never changes.
- **`/resume <id>` runs from Sidecar,** and only a bare `/resume` still asks for the terminal.

### Upgrade

A conversation started before 0.74.0 runs the old mod until it restarts. Clear context still moves its identity, but it
gets no note, a `/clear` typed in its terminal is not followed, and its Undo is refused because the old mod sends
`/resume` to the terminal.

## 0.73.0

### Added

- **Each specialist reads working, idle or killed.** The chips under an Individual Contributor carry a conversation
  row's marks, with the specialist's name and what it works on in the tip, and grey once it was stopped or its lead's
  process is gone.
- **A lead reads working while any of its specialists works,** its tip saying which, `Working: 2 of 7 specialists`,
  and a question or a wait on you still wins.
- **The mod tells Sidecar each specialist's turn start and end** with `POST /api/sessions/<key>/agents`, published
  as `agent.changed`. A conversation on an older mod reads the specialist's transcript instead until it restarts, and
  `SIDECAR_SPECIALIST_STALE_MS` sets how long an open turn with no write stays working, ten minutes by default.

### Changed

- **`SessionAgent` carries `id`, `state` and `description`** beside its name and colour.

## 0.72.0

### Added

- **Attach a file in the channel's composer and its reply box,** as screen 64 draws it. The paperclip, a paste or a drop
  uploads through `POST /api/uploads`, and the post carries one `Attached: <path>` line per file in its text, so the
  channel's post route is unchanged and an agent reading `sidecar task <slug> channel` sees the path.
- **A post's saved images draw as picture cards** in the stream and the thread, the way a conversation draws a sent
  attachment, served by `/uploads/<slug>/<name>`. Other files and images from outside the uploads keep their line.

### Changed

- **The tree runs the window's full height.** Its 44px top row holds the traffic lights, Back and Forward, and at its
  right end New workstream, the chat switch and the theme toggle, while the bar sits over the main panel only, from
  the tree's edge, with the run widget of the conversation in front. Either row drags the window and zooms it on a
  double click. The desktop app needs no update, since it places the lights wherever the page reports their room.
- **The tree is at least 256px wide,** so its top row always fits, and a narrower width kept in `sc:tree` opens at 256.
- **One upload and one paperclip.** The prompt, the door and the channel upload through `Attachments.upload`, and the
  prompt and the channel's composer share `ComposerAttach`. A picture card from the uploads shows its type without a size.

### Fixed

- **The main panel keeps its column while the tree floats over a fullscreen artifact,** where it used to slide into
  the tree's track under the sheet.

## 0.71.0

### Changed

- **Done is Archived, your mark alone.** The stored state `done` is `archived`, the strip's last step reads Archived,
  and the history says "You archived it." A lead's `done`, or its `state archived`, files the workstream finished and
  never undoes your mark, and `sidecar task <slug> state done` is refused with the list of states. The CLI keeps its
  noun and its `done` verb.
- **The strip's Archived step obeys the row menu's rule,** off with "Kill its agents first" while any of the
  workstream's Individual Contributors is alive.
- **The unit of work reads workstream** in the tree, its menus, the sheet, the rail, the notices and toasts, the rule
  and the README, which also teaches `post "<text>" --thread <id> --broadcast`. The finished notice says what you do
  now: check it, kill its agents, then archive it.
- **A settled conversation reads Idle,** never Completed, since no conversation is ever done.
- **Mode 0.27.0 is needed,** since its `artifact stamp` takes `--state archived` and refuses `done`.

### Removed

- **The hide shelf.** `POST /api/tasks/:slug/hide`, `tasks-hidden.json` and the `doneAt` and `hidden` fields lost their
  last reader when the tree dropped its hide button.

### Migration

Run once from Sidecar's checkout with the server stopped, after pulling this release and Mode 0.27.0:

```sh
node tools/migrations/done-to-archived.ts --dry   # prints what it would change
node tools/migrations/done-to-archived.ts
```

It rewrites `state: done` to `state: archived` in the stamps of `NOTES_ARTIFACTS` or `~/.claude/sidecar/artifacts` and
of `~/.claude/sidecar/trash`, rewrites `done` to `archived` only in the `move` of each entry in
`~/.claude/sidecar/history/*.jsonl` and the trash's histories, leaving every other line byte for byte, and deletes
`~/.claude/sidecar/tasks-hidden.json`. A second run changes nothing. Until it runs, a stamp that still says `done`
is not a workstream to the app or the CLI. `events.jsonl` keeps its old `task.changed` lines, which the reader skips,
and the snapshots in `~/.claude/sidecar/versions` keep theirs, so a page restored from before the sweep needs
`artifact stamp <slug> --state archived`.

## 0.70.0

### Added

- **A workstream's row opens its channel** over the main panel, with Messages, DMs and Document. Posts read like Slack,
  with the agent's icon, name, role and time, what it works on in the name's tip, and its conversation one click on the
  icon away. Join, kill, resume, archive and restore lines sit centred and muted, a post that waits on you is tinted red
  with Reply in thread, and a red New line marks what came in since you last looked.
- **A thread opens in a pane on the right** with its replies and a reply box, and says when your answer reached the
  agent that raised it. An archived channel is read only, with Restore in place of the composer.
- **A thread reply can go to the channel too.** Also send to the channel in the reply box, `broadcast` on
  `POST /api/tasks/:slug/channel` and `--broadcast` with `--thread` on `sidecar task <slug> post` make it one post that
  stays in its thread and lists in the channel as a reply to it, notifying once.
- **The channel's @ picker** offers its live members with what each is doing, `@all` with how many it notifies, and
  agents outside the channel with their one read, and the composer says who a message will notify.
- **DMs between the channel's agents** list in their own tab, newest first, each readable beside the list.
- **An `@boss` raises a notice wherever you are**, with Reply into its thread and Open on it, then a toast with Open.
  It leaves once the raise is answered anywhere or the workstream is archived, and a raise the bus replays after it was
  answered never shows.
- **Back and Forward after the traffic lights**, with ⌘[ and ⌘], across the conversations and channels you opened.

### Changed

- **A task row opens its channel instead of its document,** which moved to the channel's Document tab, and an
  escalation's notification lands on that tab.
- **A raise's system notification fires only while the app is in the background,** since a window in front shows its
  own notice with Reply.

## 0.69.1

### Fixed

- **A mention inside backticks or a code fence is only the word,** so a post that writes about `@boss` or `@all` no
  longer raises it to you or interrupts every member, which a kickoff describing the syntax did.
- **An @ that matches no one is refused** with the channel's members, instead of posting as if it reached someone.
  `@ALL` and `@Boss` work in any case, like names.
- **What a member receives says to answer with the asking agent's @ in it,** since a thread reply with no @ notifies
  no one and the agent that asked never heard back.
- **`sidecar restart` from inside a conversation no longer hands the server that conversation's id,** which stamped
  it on every event the server published.

## 0.69.0

### Added

- **A task's row menu closes it in two steps.** Kill its N agents, in red and only while some are alive, runs
  `POST /api/tasks/:slug/kill` and names who in its tip, and the toast's Undo, or ⌘Z, runs `POST /api/tasks/:slug/resume`
  with exactly the keys it killed. A conversation that would not stop or start is named in a toast with its reason.
  Archive is off with "Kill its agents first" while any Individual Contributor is alive, and moves the task to Done
  through the lane, with an Undo back to the state it left. An archived row has Restore, in its menu and as a button,
  which returns it to the state its history says it left, finished when the history never recorded it.
- **An agent shows its icon and name on its row and its chip,** from `LiveSession.agent`: the pack's 5×5 glyph in its
  ink on a tile, 16px in the tree, with the name in place of the subject and `Name · subject` in the tip. A killed
  one's icon is gray at half strength. The same icon component draws a hover card (name, role, works on, status,
  joined) for the channel to use.
- **A task whose channel has an `@boss` waiting on you shows a red @ and a red name,** read from `GET /api/channels`
  and kept live by `channel.changed`. It wins over every other mark, counts for its project's row, opens a folded
  project like a question does, and goes back to the task's own mark once you answer.

### Changed

- **No conversation is ever done.** An Individual Contributor is alive or killed, and a killed one stays under its task
  after the live ones, its name and icon gray, each group sorted by name, in place of the "N done" fold. A task in Done
  is archived: it lists in an "N archived" fold at the end of its project and stays there whatever its age, in place of
  the fold that dropped it a day after Done.
- **New task, the Simple and Detailed switch and the theme toggle sit at the right end of the window's bar,** so the
  tree starts right under it.
- **A conversation chip's terminal mark shows only while your terminal holds it.**

### Removed

- **Follow terminal.** The tree's header row, its three switching modes and the Your terminal moved card are gone, and
  a move by typing or by Terminal's tab no longer switches Sidecar. A move Claude points at, `/sidecar` and
  `sidecar open` still land. `sc:follow-mode` is no longer read.
- **Attach on a tree row, on a task row for its lead, in the row and chip menus, on the chip's hover card and in the
  door's header.** It stays on a task's rail, where the follower still takes it.
- **Mark done and Remove on a task's menu, and the ✕ on a Done row.** A backlog row keeps its trash. The hide route and
  `tasks-hidden.json` stay without a button and no longer shape the tree.

## 0.68.0

### Added

- **Every task has a channel its conversations share,** in `~/.claude/sidecar/channels/<slug>.jsonl`. Its members are
  the conversations titled under the slug plus the project's Domain Lead, and they stay members once killed. It writes
  a join line the first time a member appears, naming who spawned it, a kill line when one's process ends and an
  archive line when the task goes to Done, which is what archived means until the rename. `GET` and
  `POST /api/tasks/:slug/channel` read it and post as you, and `GET /api/channels` counts what each one has raised to you.
- **Every agent has a name and an icon,** drawn at random the first time it shows up alive with a title, or at its first join line, and kept for good in
  `~/.claude/sidecar/agents.jsonl`: a short given name unique in its project and one of the pack's 64 icons. They come
  with every conversation the server lists and every channel member as `agent: { name, icon }`, and the Assistant has
  neither.
- **`sidecar task <slug> post "<text>" [--thread <id>]` and `channel [--new] [--upto <id>]`** let a conversation speak
  in its task's channel and read it, and the rule teaches both. No @ notifies no one, `@<name>` interrupts that member
  and wakes it if its process is down, `@all` every member alive, and `@boss` raises it to you until you answer in its
  thread, which reaches the agent that asked and notifies you through `channel.raised` the way an escalation does. An
  agent can @ only members, while you and the Assistant can @ a conversation outside the channel, which gets one read
  of it. A killed member is never woken by a mention. An archived channel refuses posts. The key still works for any @.
- **`POST /api/tasks/:slug/kill` kills the task's Individual Contributors alone,** never its Domain Lead, its Solution
  Lead or the Assistant, and `POST /api/tasks/:slug/resume` with the keys it killed undoes it.
- **A message from another conversation carries its sender,** `[[sidecar slug=<slug> from=<key>]]`, whenever the caller
  of `sendToInbox` or `deliver` passes `from`, and each such message is recorded as `relay.sent`, so a channel lists the
  relays between two of its members as DMs, folded into its own file from where it last read the log. The CLI passes
  its own conversation, and the page passes none.
- **`session.spawned` records who started a conversation,** through `Spawns.record({ key, by })` in
  `server/utils/sessions/spawns.ts`, which Sidecar calls when it starts one for you and `relay --new` can import.

## 0.67.0

### Changed

- **The roles are the Domain Lead (DL), the Solution Lead (SL) and the Individual Contributor (IC),** and Sidecar
  reads and writes only those tokens and EA, with no mapping of the old PL, DL and TL kept. The tree files a Domain Lead
  and a Solution Lead per project and an Individual Contributor under its task, the drop on a task writes
  `[<project>] IC <slug> <subject>`, and the history, the escalation card, the CLI help, the rule and `agents` in
  `~/.claude/sidecar/config.json` (now keyed DL, SL, IC) say the new names. A title that still holds PL or TL is no
  longer a role conversation, so it files as a plain one.
- **Only SL and IC carry a task slug,** so a drop or a project move strips a hyphenated word after the role only for
  those two, and a Domain Lead Sidecar starts for a task is named `[<project token>] DL <project name>`.

### Migration

Run once, by the old meaning (PL to DL, DL to SL, TL to IC), because DL is reused and a second pass would turn every
Domain Lead into a Solution Lead. The sweep retitles every conversation through `PATCH /api/sessions/:key`, rewrites the
`who` and the titles in `~/.claude/sidecar/history/*.jsonl`, and rewrites the `lead:` stamp and the escalation threads
in the task documents, which the app reads by exact name and would otherwise drop. It leaves a marker at
`~/.claude/sidecar/roles-renamed.json` that refuses a second run. `events.jsonl` keeps its old `task.decided` lines,
which the reader skips.

## 0.66.0

### Added

- **A conversation reads alive or killed, and you kill and resume it from the page.** The tree row shows a stop square
  and the faces row says Killed with a Resume, whatever the turn bus last heard. Kill and Resume are on the
  conversation menu, which the ellipsis beside the faces opens too. `POST /api/sessions/:key/kill` runs `claude stop`,
  Remove's first half, and `POST /api/sessions/:key/resume` is the wake a message does, without the message. Each
  answers `{ key, life }`, or 409 with a reason when the conversation already is that way.
- **A killed conversation never says loading.** Its context meter, model picker and permission mode picker open on a
  one-line reason and a Resume instead of asking a process that is gone, and Stop does not show, since no turn runs.
  The prompt, the door and the notes still work, because a message resumes it.

### Changed

- **`/api/sessions` answers `life: "alive" | "killed"` in place of `live: boolean`,** and `conversation.changed` carries
  `life`, which a kill or a wake publishes, so every open page agrees at once. Anything that reads `live` off the API
  reads `life === "alive"` now; the render check in this repo is updated.

## 0.65.1

### Fixed

- **The caret sits where the text shows after a mention or an attached file,** in the door, the prompt and a Task Lead's
  message field. The mark under the text was semibold over a regular-weight textarea, so the text after a mention sat
  about 13 px right of the caret and wrapped earlier. The mark keeps the field's weight and shows through its tint and
  colour alone, and a test fails when a mark sets anything that changes a glyph's width.

## 0.65.0

### Added

- **A switch between a Simple and a Detailed chat,** the list icon beside the theme toggle in the tree's header. Simple is
  the default and stays as 0.62.0 made it, words only. Detailed brings back the narration as it is written, the tool
  rows and the notes, and its busy line says what the turn is doing again. It is one setting for every conversation,
  remembered in the browser like the theme, and the open conversation redraws when you press it.

### Changed

- **The model chip's stand-in for a pick clears at the turn's first block again,** as it did before 0.62.0, since the
  turns that name the model are back in the chat's stream, hidden while it is Simple.

## 0.64.1

### Changed

- **A reply leaves one blank line below every block,** as the terminal does, where a paragraph had 8px, so a bold
  run-in paragraph reads as a block of its own.
- **A conversation's chip inside a sentence is compact,** the status mark, the role token and the name, no taller than
  the line. Attach in your terminal moved into its hover card, and the right-click menu still has it, while the door's
  receipts and the tree keep their own rows.
- **The busy line under a running turn says Reading your message, Thinking or Working,** where it said Working alone,
  so it moves with the turn and still names nothing of what the turn does.

## 0.64.0

### Changed

- **The context ring sits at the prompt's bottom right, beside Send,** where it sat after the model.
- **The dock strip says nothing about an empty tool.** Terminal and Run read as just their names until a shell or a run
  exists, and Run carries a play icon like Terminal's. The dock's Terminal and Run switch carries the same two icons, so
  the strip and the switch read as one control.

## 0.63.1

### Fixed

- **The context meter's ring no longer sits in a square.** Its class was named `ring`, which is also Tailwind's own
  utility for a one pixel outline, so the ring drew a box around itself.

## 0.63.0

### Changed

- **A hidden terminal dock is a strip at the foot of the main panel.** It names each tool and what it holds, Terminal
  with the project's shells and Run with its status, and a failed run shows its mark and the line that names the
  failure. Each tool opens the dock on it, the chevron and ⌥F12 open it where you left it, and Hide puts it back to the
  strip. The terminal toggle leaves the bar, so the bar holds the run widget alone, and the door rides above the strip.

## 0.62.0

### Changed

- **The chat shows only words.** Your messages, your commands with what they printed, the Compacted note and
  Claude's answer stay. Thinking, narration, tool calls and results, and notes such as a task notification or a hook
  receipt are gone from it, so a reply is one row and lands whole when the turn ends, while a running turn shows the
  mascot and Working. A question or permission prompt still draws while it waits on you and leaves once it settles,
  and every run stays in History and every edit in Review. An answered question no longer leaves a row behind.

## 0.61.0

### Added

- **`@` points at conversations in a conversation's prompt and in a Task Lead's message field too,** where only the
  door had it. In a project the list holds that project's conversations alone, so in Acme it holds Acme's,
  and a conversation outside every project, like an assistant, sees everyone, as the door does.
- **A Task Lead's message field suggests commands and skills,** and a command typed there runs as a command in that
  conversation, where the field was a plain input that sent every line as a message.

### Changed

- **The prompt, the door's field and the Task Lead's message field are one component,** `ComposerInput`, so the
  field, both menus, pasted and dropped files, and Enter and esc behave the same in each. A mention in the prompt
  now draws as a mark, as it does in the door, and a drop lands on the field and its files, no longer on the bar.
- **`GET /api/sessions/:key/commands` asks only a conversation that has given a list for a fresh one,** where it asked
  every key. A mod from before 0.48.0 hands the ask to Claude as words, so it landed in that conversation as a message.
  A conversation with no list reads its neighbours' list until it gives its own, and one on a 0.48.0 to 0.56.x mod
  gives its first list only after it restarts.

### Fixed

- **The `/` menu shows in a conversation's prompt,** where it opened with every row and stayed invisible: it shared a
  class with the hidden file input, and that class hid it.

## 0.60.1

### Fixed

- **The Compacted note and the context meter agree.** The note read the transcript's count, which covers the messages a
  compaction kept alone, so it said "106k → 23k" beside a meter at 9%. The mod now records the size the meter read as
  a compaction started and as it ended, tools, memory files and system prompt in, and the note reads that, falling
  back to the transcript's count for a compaction the mod did not record. A conversation started before 0.60.1 keeps
  its old mod until it restarts, and its notes keep the old count.

## 0.60.0

### Changed

- **The window is laid out like an IDE.** A 44px bar runs across the top with the traffic lights at its left and
  the run widget and the terminal toggle at its right, the tree sits flat under it with a hairline, and the two raised
  cards on a gutter are gone. The conversation header is gone too, since the tree's row names the conversation, so
  the faces are tabs atop the main panel. Follow terminal is one compact control, the mode's short name with the full
  one in the tip, with New task and the theme toggle as 28px buttons beside it.
- **A face's list docks on the right as a tool window,** so the tree is the only sidebar on the left. Under 1100 it
  folds to a stripe that opens it over the content; over a grown sheet it floats at the right edge.
- **The window reads its own width** and narrows the tree, the list and the faces' counts down to 760 by 560, the
  smallest the desktop app now opens. A fresh install starts the tree at 320px and the list at 280px, while a width
  you already dragged keeps its place. The lights move to the bar with the page alone, while the desktop app's
  minimum size takes `sidecar update` and one reopen.

## 0.59.2

### Fixed

- **The context meter reads the whole window right after a compaction,** where it read 2% against the 10% the next
  response measured, because a compaction counts the messages it kept alone. The mod adds back the tools, memory files
  and system prompt it counts apart. The Compacted note still shows the transcript's own count, which has the same
  gap. A conversation started before 0.59.2 keeps its old mod until it restarts.

## 0.59.1

### Fixed

- **The context meter follows a compaction and agrees with its popover.** The engine reports nothing after a compaction
  until the next response, so the meter kept its old share; the mod now says when a compaction starts and the size it
  ended at, which covers one the threshold starts and one typed in the terminal too. The ring and the popover read
  against the model's window, where the popover had counted the smaller compaction window. A conversation started on
  0.59.0 keeps its old mod until it restarts.

## 0.59.0

### Added

- **Your plan's usage sits under the tree, and a context meter after the model in the prompt.** The block shows the
  5-hour and 7-day windows with when each resets and the share used; the 5-hour row dashes the rest of its bar and
  says when the limit hits if it would run out first, with Use Sonnet 5.5 here, and a full window says when Claude
  picks up again. The meter's popover breaks the window down as `/context` does, with Compact, off while Claude works,
  and a field for what the summary keeps. The mod posts the figures on each `session.measure`, so a conversation
  started before 0.59.0 shows no meter until it restarts.

### Changed

- **The Compacted note reads the sizes between two hairlines,** `Compacted · 124k → 32k · 10:52`, taken from the
  transcript's `compact_boundary` row.

## 0.58.2

### Fixed

- **The rule tells every role to title a conversation under the task it works on,** since the tree groups
  conversations by the slug in their title: one ask is one task with a part per piece, a conversation started for a part
  carries the task's slug and never one of its own, and a Project Lead or the assistant that finds a lead titled outside
  its task retitles it at once, through the conversation's own title hook or `PATCH /api/sessions/<key>` with
  `{"title"}`, which the rule now names. Conversations started before 0.58.2 keep the old rule until they restart.

## 0.58.1

### Fixed

- **Lists in the chat show their bullets and numbers again.** Tailwind's preflight sets `list-style: none` on every
  list and the chat's prose restored the indent but never the marker, so a bulleted reply read as indented paragraphs.

## 0.58.0

### Changed

- **The run widget is one pill,** where it was a segmented control: the configuration first, with a dot that breathes
  green while it runs and turns red after a failure, its name and a chevron, then after a hairline its action, Run at
  rest, Restart and Stop while it runs, Rerun after a failure. The command no longer sits in the pill: it shows in
  the tip and in the list, which marks the current configuration with a check and no longer carries a play mark on
  every row. The dock's Run tab, the exit status, the failure band, the filter and the keys are as they were.

## 0.57.1

### Fixed

- **A `-p` run no longer posts its command list when it starts,** where its narrower list (84 entries against 169) was
  the newest one held and so what a conversation that answered nothing was given. The mod posts at start only when a
  person is at the prompt, which `--bg` conversations report and `-p` runs and SDK sessions do not. A `-p` run started
  on 0.57.0 keeps posting until it ends, and a list it already left stays held until a newer one replaces it.

## 0.57.0

### Added

- **Typing `/` suggests commands and skills in the door too,** listing the conversation it routes to, and a picked
  command runs there through the chat's path, with the same refusal for one only the terminal can show. Both menus open
  on the keystroke, since the chat loads its list when the conversation opens instead of at the first slash, and a row
  says where its command comes from: `user` for yours, the plugin's name, or `mcp`, and nothing for a builtin.
- **The server keeps each conversation's last command list** in `~/.claude/sidecar/commands/<key>.json`, and the mod
  posts its list at `session.start`, so one is there before anyone types. A conversation that never answered, one
  older than 0.48.0 or asleep, reads the newest list from one in the same folder, else from any. A change in a list
  reaches open pages as the `commands.changed` event.

### Changed

- **`GET /api/sessions/:key/commands` answers at once with the last list held** and asks the session for a fresh one in
  the background, where it waited up to three seconds and answered `[]` when the session said nothing. It answers `[]`
  for a key that is not eight hex characters.
- **A command typed in the door runs in the conversation it routes to,** where it went as a plain message. A
  conversation started before 0.57.0 keeps its old mod, which answers the ask as before but posts no list at start and
  names no plugin.

## 0.56.0

### Added

- **The Compacted note opens the compaction's summary,** read from its transcript row on click and drawn as markdown,
  where the terminal shows it behind ctrl+o. `GET /api/sessions/:key/summary?at=<ms>` serves it and answers 404 when
  no summary landed at that time. The note's turn is now kind `summary`, which a client older than 0.56.0 draws as a
  plain note.

### Fixed

- **A compaction draws once in the chat,** where it drew `❯ /compact`, Compacted, `❯ /compact` again and the
  terminal's raw output. A command typed in the terminal joins its receipt into one line, a hook's completion line in
  a command's output draws as a `Hook(PostCompact)` note without its script, and the terminal's own "Compacted (ctrl+o
  to see full summary)" hint is left out. The same line printed twice in a row now draws twice, where the second was
  dropped as an echo.

## 0.55.2

### Fixed

- **A question or a permission prompt that comes back after a sidecar restart takes a pick at once,** where 0.55.0
  refused picks for five seconds while the mod rested.

### Changed

- **`POST /api/questions/:ref` answers 400 for a body it cannot read,** where it answered 200 with `asked: false`.

## 0.55.1

### Fixed

- **A permission prompt keeps its chat card while Sidecar is down for more than ten seconds,** where it used to
  lose it for good. The mod rested between retries on a clock wait, and the engine ends a hook after ten seconds of
  those, so a restart took the prompt's wait with it. A conversation started before this release keeps the old mod.

## 0.55.0

### Fixed

- **A question or a permission prompt left open when Sidecar restarts comes back in the chat and the door,** about
  ten seconds after the server is up. The mod announced it once, so a restart left the conversation waiting on a
  dialog only a terminal could answer. A conversation started before this release keeps the old mod and still loses it.

### Changed

- **`GET /api/questions/:ref/answer` answers 404 for a question the server does not hold,** where it used to hold the
  poll empty. The mod reads that as the cue to announce the question again.

## 0.54.2

### Fixed

- **The mode picker shows Plan as soon as you pick it,** where 0.54.1 kept the old mode until your next message,
  because `/plan` writes no mode on its rows.

## 0.54.1

### Changed

- **Picking Plan in the permission mode picker runs `/plan` in the conversation,** the one mode change Claude Code
  lets a running conversation take from the chat. The other modes still say to press ⇧⇥ in the terminal and offer
  Attach.

## 0.54.0

### Added

- **A tool use that needs your permission draws in the chat and the door like a question,** with the tool, what it
  runs, and Allow once, Allow always and No. A click answers it and closes the terminal's dialog, and Allow always
  writes the rules the engine suggested and says where they land. A conversation started before this release runs
  the old mod and keeps asking in the terminal only.
- **A permission mode picker sits beside the model picker** and shows the session's mode, read from its transcript.
  Claude Code has no way to change a running conversation's mode from outside its terminal, so a pick says so and
  offers Attach.

### Changed

- **A question that no tool row claims stands under the newest row of the chat,** and a question's text keeps its
  line breaks.
- **A turn from `GET /api/sessions/:key/conversation` can carry `mode`,** the permission mode on the rows a person's
  side wrote, which a reader takes from the newest turn that has one.

## 0.53.1

### Fixed

- **A message you send while Claude works stays in the chat after a reload.** It used to come back as a queued copy
  that the turn then withdrew, and so did one typed as a turn ended, whose delivered row the reader dropped as an echo
  of the queued copy.
- **A relay from another session that reaches a running turn shows in the chat,** the way your own messages do.

### Changed

- **A turn from `GET /api/sessions/:key/conversation` can carry `joined`,** for a message delivered into a running
  turn, which a reader should not treat as the start of a new one.

## 0.53.0

### Added

- **A conversation whose turn just ended shows a small dot in place of the check until you open it.** Clicking its row
  or bringing it in front any other way makes it the check, and a turn that ends while the conversation is in front in
  a visible window never draws the dot. A question open, a wait and a working turn keep their marks over it, and a
  project or a task shows the dot while one of its conversations does.
- **Sidecar keeps which turns nobody opened in `~/.claude/sidecar/seen.json`,** with each turn's end time, so a
  reload, the desktop app and Chrome agree. It publishes `conversation.unseen`, and `GET /api/sessions/unseen` and
  `POST /api/sessions/<key>/seen` read and clear it.

## 0.52.0

### Added

- **The chat draws a pending AskUserQuestion with its header, options and picks,** where its tool row sat with a
  spinner, and a click answers it through the door's `POST /api/questions/:ref/answer`. A pick in the chat closes the
  terminal's dialog, and a late one says it didn't reach the question.
- **A message the session takes mid-turn reads as landed.** The mod's `session.receive` tells Sidecar with
  `POST /api/sessions/:key/landed`, published as the new `message.landed` topic, and the chat draws the message in the
  stream with its picture cards and chips instead of captioning it "queued behind the turn in flight". It covers a
  relay from another session too.

### Changed

- **The door and the chat share one `$questions` store and one `QuestionAsk` component.** The door no longer keeps
  the question on its exchange, and a conversation started before this version has to restart before its mod tells
  Sidecar a message landed.
- **The chat hides its Working line while a question waits on you.**
- **`app/components/door/question.vue` moved to `question/options.vue`,** as `QuestionOptions`.

## 0.51.0

### Added

- **A message to a conversation no process runs wakes it.** Sidecar resumes the session in the background with
  `claude --bg --resume`, waits for its inbox and delivers, so the chat, the door, the notes, a task's message box,
  an escalation's answer, a handoff and a review action land on a lead whose process died. The conversation keeps its
  title and its role, and messages sent while it wakes share one resume.
- **The chat, the door and the notes say Waking while it resumes,** in place of the refusal.
- **`relay <key> "<text>"` wakes a key the tree knows but no process runs,** and prints `woke  <key>` before
  `delivered`.

### Changed

- **`no-live-session` now means nothing ran under the key and none would wake,** and its messages say the
  conversation didn't wake. Stop and the command list never start a process.
- **`keyFileOf` moved from `server/utils/sessions/inbox.ts` to `registry.ts`,** where `relay` in Notes now imports it.

## 0.50.0

### Added

- **A finished state sits between running and done.** A Task Lead's `done` moves the task to finished, which reads
  In progress in the tree with the needs-you mark, heads its project's tasks, shows a red Finished step on the task
  and waits on your check. Mode's `artifact stamp --state` does not list `finished` yet, so only the lane writes it.
- **Done is your mark alone.** Done in the task's strip, Mark done in the tree row's menu and `sidecar task <slug>
done` typed at your own terminal move the task to Done and file it in the history as your decision, which your
  decisions filter lists.
- **A task with a Task Lead working under it reads In progress whatever its state,** from the turn bus, and its own
  status returns when the turn ends.

### Changed

- **The Done fold lists done alone,** so a task someone still works on never sits in it.
- **A lead's `done` on a task you already marked leaves it Done.**
- **Sidecar's rule says `done` means finished and waits on your check,** and that a conversation leads one task only.
  A conversation started before this version keeps the old wording, but its `done` files finished all the same.
- Nothing migrates: tasks that were Done stay Done.

## 0.49.0

### Added

- **A command Claude suggests with a leading `!` has a Run.** A fence whose first line starts with `! `, or an inline
  code span that does, shows a Run beside Copy that opens the dock on Run and runs the command without its `!` in a
  new, focused run tab named by its first words. It runs in the conversation's folder, a fence with several `!`
  lines runs them in order as one script, and nothing is saved to `runs.json`. `POST /api/runs/<project>` takes a
  `command` with an optional `folder` beside its `config`.

## 0.48.0

### Added

- **A slash command typed in the chat runs in the session as in the terminal,** a skill too, through
  `POST /api/sessions/:key/command` and the mod's new `command` action. A path, or a slash later in the text, is
  still a message.
- **Typing `/` lists the commands and skills the session has,** which `GET /api/sessions/:key/commands` asks the
  session for through the new `commands` action. ↑ and ↓ move, Tab or Enter completes the name, esc closes it.
- **A command that draws a screen only the terminal can show is not sent.** `/config`, `/status`, `/usage` and the
  like get one line saying to run it in your terminal, and an Attach. `/config`, `/model`, `/mcp` and a few more
  are refused only without arguments.

### Changed

- **The chat draws a command as Claude Code does,** `❯ /compact` with what the command printed under it, in place
  of the `Command(compact)` and `Command output` labels. A command the session refuses prints the reason.
- **A command's caveat and a skill's expansion no longer draw,** where the expansion showed as a message from you.
  This also holds for commands typed in the terminal and for skills Claude loads.
- **A conversation started before this version has to be restarted to run a command from the chat,** because its mod
  hands the action to Claude as words.

## 0.47.0

### Added

- **A path in the chat is a file chip.** An absolute or `~/` path, bare or in backticks, or a relative one in
  backticks, to a file on disk draws as a chip with a hover card, the picture of an image or the first lines of a
  text file, its folder and its size. A click lists the file in Artifacts when it lists there and opens Files
  otherwise, and a right-click offers Open, Copy path and Copy filename.
- **A conversation's title in backticks is its chip,** like its key, when exactly one conversation has that title.
- **A quote has a grey bar, a lighter background and smaller text.**
- **Sidecar's rule says to name a conversation by its key alone and a file by its path alone,** with no
  `claude attach` line and no slug. It takes effect in a session once the plugin has updated.

### Changed

- **`files/stat`, `files/raw` and `files/content` also answer for a path the conversation names in a message,** so a
  chip can read a file the conversation never touched, while saving still needs a file it touched or sits under.
  This replaces 0.46.1's rule that an `Attached:` path counts only inside `uploads/`.
- **A conversation chip is capped in width with its subject cut,** where its full width had let it leave its
  paragraph on a line of its own in a narrow chat.

## 0.46.1

### Added

- **An image you attached shows in the chat as the picture card,** not as its `Attached: <path>` line. The lines that
  end a message leave its bubble for the card under it, and a file that is not an image keeps its line. `files/raw`
  and `files/stat` answer for such a path only when it sits in Sidecar's `uploads/` folder.

## 0.46.0

### Added

- **A pasted image draws in the chat.** The `[Image #2]` marker in your message is a chip that opens the file in Files,
  and the `[Image: source: …]` message Claude Code writes beside it is the picture card the prose already draws
  for an image path. When the file is gone, `files/raw` and `files/stat` serve the base64 block sent with it, for
  a path the conversation's own messages named and no other.
- **An image attached in the prompt or the door shows as a thumbnail chip,** with a hover preview and a ×. In the door
  the × takes the `@name` out of the text. The message still carries its `Attached:` line.

### Changed

- **The prompt's chips are one component,** `ComposerPiece`, shared with the door.

## 0.45.0

### Added

- **The dock's tabs close and reorder.** Each tab shows an × while you hover it and while it is selected. Closing a
  shell ends it, closing a run that still runs stops it with Ctrl+C first, and closing a conversation's tab detaches
  it the way Ctrl+Z does, so the conversation keeps running. Drag a tab to move it: the order is kept per project in
  the browser as `sc:dock-order`. `POST /api/dock/<id>/close` is the new route behind the ×.

## 0.44.7

### Fixed

- **No room is left for the traffic lights while the window is fullscreen,** where macOS hides them, so the tree's
  header no longer opens on a blank corner there. The shell tells the page when the window enters and leaves
  fullscreen. Takes a rebuild of the desktop app, `sidecar update`, then quit and reopen it.

## 0.44.6

### Fixed

- **The traffic lights sit on the tree's header instead of over Follow terminal.** The page reports the room the
  header reserves for them and the desktop shell draws them there, hidden until it knows where, so the shell's
  fixed position and the header's padding can no longer drift apart as they had. Takes a rebuild of the desktop
  app, `sidecar update`, then quit and reopen it.

## 0.44.5

### Fixed

- **The desktop app takes clicks again.** Since 0.40.0 its whole window was a drag region, so nothing clicked and a
  double-click anywhere zoomed it: the headers' drag rule wrapped the shell in `:global()`, which Vue's scoped
  compiler keeps alone, dropping the header it was meant for. Only the two header rows drag now, and the traffic
  lights get the room the tree's header reserves for them, which the same wrapper had been hiding.

## 0.44.4

### Fixed

- **Remove ends a background session for good,** from the tree's menu and from a task's Remove of its leads.
  The daemon resumed one within seconds of the SIGTERM it got before, so it now goes through `claude stop` and
  `claude rm`, and its row leaves once `claude agents` no longer lists it. A job in worktree isolation the daemon
  lists goes the same way.

## 0.44.3

### Fixed

- **A model switch refused in the terminal stops showing in the picker** once the next turn lands, which names the
  model the session really runs.
- **Stop and the chat's own messages survive a reload of the mod,** because the running turn and the relayed bodies
  now live in the session state. Before, a message queued across a plugin update showed the peer frame.

## 0.44.2

### Fixed

- **Stop shows as soon as a turn starts,** because the chat reads busy from the turn bus rather than waiting for
  the turn's first block.
- **A model pick in a conversation with history warns first,** because Claude Code confirms that switch in a
  dialog only the terminal shows, and Confirm in your terminal sends it and attaches the session to answer it.

## 0.44.1

### Changed

- **The repo the conversation runs in heads the run menu** when its folder is inside one, so the first `dev` in
  that order is the default pick.

## 0.44.0

### Added

- **Run configurations per project** in the conversation header's run widget, whose menu lists the `package.json`
  scripts and `Makefile` targets of every repo under the project's folder, grouped by repo and file, with a
  filter, and the ones written for the project. Run (⌃R), Restart (⌘R) and Stop (⌘F2) act on the picked one.
- **Runs in the dock's Run tool,** a tab per configuration with a live dot while it runs. A run that ends keeps
  its screen, marked passed, stopped or failed, and a failed one shows the lines that name the failure with Send
  to Claude, which adds them to the prompt.
- **`sidecar run <project> [add|remove]`,** which Ask the Assistant for one leads to, and the `runs.changed`
  event that shows a new one in every open Sidecar at once.
- **`GET /api/runs/<project>`, `POST /api/runs/<project>` and `POST /api/dock/<id>/stop`,** which refuse every
  origin but Sidecar's own, and `dock.changed` tabs carry a run's configuration, status and failing lines.
- **`$door().compose(text)`** opens the door on a draft with its field focused, for any part of Sidecar that
  writes one for you to finish.

## 0.43.0

### Added

- **The Conversation face is a chat.** A prompt at its foot sends through the inbox the door uses, a message sent
  mid-turn queues, and one typed in the terminal says so under it. Stop, or esc, ends the running turn, and the
  model picker shows the session's model and runs `/model` with Fable 5.1, Opus 5.5, Sonnet 5.5, Haiku 5.5 or one
  of the Older models once the turn ends. The prompt takes files and blocks of text, the latter through
  `$prompt().attach({ label, text })` for any part of Sidecar that has lines to send.
- **Tool calls are folded rows paired to their result:** Read with the files and lines it read, Edited and Wrote
  with `+` and `−` counts, the diff and Review, Ran with its command and output, and a failed call in red.
- **In the chat, a fence named `ts [src/menu.ts:3-9]` opens Files at those lines,** every fence has Copy, a media
  path in backticks renders under its paragraph as an image, a video or an audio waveform, and a web link
  previews on hover, a local one with Open in Artifacts.
- **The conversation chip has a role, a peek card and a menu** shared with the tree's rows: Open, Attach in your
  terminal, Mention in the prompt, Reveal in the tree and Copy id, with Rename and Remove under them.
- **`POST /api/sessions/:key/stop`, `POST /api/sessions/:key/model` and `GET /api/sessions/:key/files/stat`,** and
  each turn of `/api/sessions/:key/conversation` carries its call, its result's diff or output, whether you typed
  it in the terminal and the model.

### Changed

- **Sidecar's rule tells Claude to name another conversation by its key alone in backticks,** such as
  `70ef962c`, and to name a fence's file and lines and a media file by path. `@<key>` and the door's
  `@<title> (<key>)` still draw as the chip.
- **`/api/web/preview` answers 204 when there is nothing to preview,** rather than 404.

## 0.42.0

### Added

- **The terminal dock, one per project,** at the bottom of the conversation's main panel, opened by the header's
  terminal toggle or ⌥F12. Its header switches between Terminal and Run, names the project in front and lists its
  tabs, each a login shell in the project's folder named after what runs in it, with New terminal (⌘T in the
  desktop app) and Hide. A tab belongs to the project in front, the shells you leave keep running and the dock
  says where, and the server holds them, so a reload or a second window finds them with their last screens. The
  terminal draws on the dark tokens in both themes. Run says nothing is running until run configurations land.
- **Follow terminal heads the tree** as the canvas draws it, the mode named beside it, with Auto, Ask and Manual
  switch in its menu and Your terminal moved under it, Switch or ↵ to go and Not now or esc to stay.
- **`GET /api/dock`, `POST /api/dock/shell`, `POST /api/dock/session`** and the websocket at `/api/dock/<id>`,
  which refuse every origin but Sidecar's own, and the `dock.changed` event with the tabs.

### Changed

- **Attach goes to the dock while it is open,** as a tab running `claude attach`, and a conversation in another
  project takes Sidecar there. A session has one holder, so the follower gets a `release` event and goes back
  to agent view when the dock takes its conversation, and an Attach to the follower detaches the dock's tab.
- **The card asking to switch lives under Follow terminal** rather than in the bottom left.

## 0.41.0

### Changed

- **The door's context is a suggestion.** The conversation or task in front shows as a dashed `+ about` chip above
  the field and goes with a message only once you click it or take one of the prompt's suggestions, and it starts
  again as a suggestion whenever what is in front changes. Before, it went with every message unless removed.
- **The assistants menu marks each assistant from the turn bus,** as the tree does, so one whose turn ended no
  longer spins.

## 0.40.0

### Added

- **The workspace.** The tree is the left sidebar on every screen, with Follow terminal, New task and the theme
  toggle as its header, and the main panel beside it holds the conversation in front under a header of its own:
  the project's image, the role, the title, the session key that a click copies, the run widget drawn but not yet
  wired, and the terminal toggle, off until the terminal dock lands.
- **The Conversation face,** first of five in one row before Artifacts, Review, Files and History: the turn stream
  read only, what you typed, what Claude said, each run of tool calls as rows, notes, and the step it is on.
- **A task picked in the tree opens in the main panel** in place of the conversation, on any screen, and esc or
  picking a conversation brings the conversation back.

### Removed

- **The Tasks face, the jump palette and the top-right island.** The assistant's conversations leave the tree for
  the door, and the switching mode moves into Follow terminal.
- **The `/desk` and `/tasks/<slug>` routes and `?face=tasks`,** with no redirect into a face: an old link lands
  on Listening, and `?task=<slug>` on a conversation opens that task.

## 0.39.2

### Fixed

- **An escalation option keeps the commas inside it.** Each `--options` is one option, and the `--options a,b`
  shorthand splits only when every option is one word, so a sentence stays whole.

## 0.39.1

### Added

- **`sidecar task <slug> judge "<verdict>" --pick <n> --settle`** settles an escalation within the Project Lead's
  reach: the thread resolves as the Project Lead's decision under its title, the task goes back to running and the
  conversation that asked hears it. A judge without the flag still waits on you, a decide on a settled thread is
  refused, and `--settle` with no verdict settles the one already standing.

## 0.39.0

### Added

- **`@<key>` draws as that conversation live,** its tree row inline with project, mark, name and Attach, wherever
  Sidecar renders prose. The door's `@<title> (<key>)` reads the same, and a key the tree does not list stays
  text.
- **One conversation menu** on a right-click of a chip or a conversation row in the tree: Open, Attach, Rename and
  Remove, the transcript staying on disk.
- **Sidecar's rule tells Claude to write another conversation as `@<key>`.**

### Fixed

- **The door shows one loading line.** A second message sent mid-turn joins the turn already running, so only the
  last open message carries the live step and the answer lands once, under it. Whether the assistant works is read
  from `conversation.changed`.

## 0.38.0

### Added

- **Paste or drop any file into the door.** It uploads to `POST /api/uploads` under `uploads/door/` with its own name
  made safe, shows as an `@name` file mark, and the message carries its path on an `Attached:` line.
- **The door's pill grows into its panel and shrinks back,** as one surface, with the panel's height easing as its
  content grows. A keyboard toggle stays instant and reduced motion keeps only the crossfade.

### Changed

- **A door receipt shows the task's project and current title,** read from the catalogue when drawn, with the state
  change under it.

## 0.37.0

### Added

- **The door answers the assistant's question with one click.** An option click answers it, a multi-select sends
  its picks on Send, and the terminal's dialog closes, while a pick in the terminal still answers it first.
- **`/api/questions` and `question.changed`,** the channel between the door and the mod's `tool.call` hook on
  AskUserQuestion, keyed by the call's tool id: `POST` and `DELETE /api/questions/:ref` open and settle a
  question, `GET /api/questions` lists the open ones, and `GET` and `POST /api/questions/:ref/answer` carry the pick.

### Fixed

- **An open question shows in the door and turns its conversation's mark red while it is open,** not only once
  answered. A tool call reaches the transcript only after it finishes, so 0.36.0's question and asking mark,
  read from the transcript, never showed in time; the mod now announces the question itself.

## 0.36.0

### Added

- **The door draws the assistant's AskUserQuestion,** its header, question, options with their descriptions and
  one or several picks, with an Attach to answer it in the terminal, and goes back to working once it is answered.
- **`conversation.changed {key, doing, asking}` on the events bus,** published by the turn bus when a conversation's
  turn opens or ends, with `GET /api/sessions/busy` for the ones open now.

### Fixed

- **A task in progress no longer spins while its Task Leads are idle.** A row works only while the turn bus says its
  conversation has a turn open, and a task only while one of its Task Leads does, so `running` alone shows a check.
- **An interrupted turn ends the door's working state,** since an interruption rarely writes the `turn_duration` line.

## 0.35.0

### Added

- **Right-click on a task row opens Attach, Rename and Remove,** in the backlog and under a project.
- **A task renames on its slug,** through `PATCH /api/tasks/:slug {title}` and `sidecar task <slug> rename "<title>"`,
  which rewrite the stamp title and the heading and keep the file name, with a history entry.

### Changed

- **Remove takes a task in any state.** `DELETE /api/tasks/:slug` stops the task's live Task Leads, writes one history
  entry naming them, and trashes the document and its history, and Undo brings back those two only.

## 0.34.2

### Fixed

- **The conversations toggle shows when the rail is open,** because a pill action now draws pressed as on.

## 0.34.1

### Fixed

- **The tree lists every conversation agent view lists again,** done ones included, because agent view is
  `claude agents --json --all` and the plain call returns only the running ones.

### Changed

- **Two projects show their own icon** in the tree by default.

## 0.34.0

### Added

- **Each project shows its image or icon** in the tree and on Route to, set as `image` or `icon` on a project in
  `~/.claude/sidecar/config.json`, with Acme's and Cela's app icons and an emoji for the rest by default.
- **The task tree resizes** from its edge, sharing its width with every other face's pane.
- **The strip moves a task**: clicking Assigned, Assessed, In progress or Done sets that state through the lane.
- **The conversations on a task hide behind a toggle** in the sheet's bar, remembered across reloads.

### Changed

- **A task `.md` renders like any other `.md`,** with the house type sizes and page width instead of its own
  numbered compact style, and the document runs the width of the sheet under the title and strip.
- **The task sheet's bar keeps Document and History and the actions,** and Back, the breadcrumb, the saved line
  outside Edit and the status chip go. Esc still closes the task, and Blocked comes from an escalation only.
- **What a fold of done tasks or done Task Leads holds sits one level under it,** and a selected row's box starts
  at its indent instead of covering the tree's guides.
- **A task row offers Attach only while its lead's own row is folded away,** so one conversation shows one Attach.
- **The conversation rail is narrower,** its rows tighter, and its note on `sidecar terminal` is the dot's tip.

## 0.33.0

### Added

- **Four statuses on every task, Backlog, In progress, Blocked and Done,** over the lane's states, set by hand from
  the chip or by agents through the lane's verbs, and the inbox reads Backlog.
- **A Done task leaves the list** when you remove it, or a day after it went Done, with its file and history kept.
- **A backlog item deletes** into `~/.claude/sidecar/trash/`, with Undo.
- **A conversation dropped on a task is told it leads it**, with the task-lead agent's file to read as its role, and
  a project with no Project Lead starts one with `--agent project-lead` when a task lands on it.
- **The specialists a Task Lead hired show under it** in the tree.
- **`sidecar terminal` opens on agent view,** comes back to it when a conversation ends, and stops when you quit it.

### Changed

- **The tree lists only the conversations agent view lists.**
- **A fold of done tasks or done Task Leads opens below its toggle,** not above it.
- **The rule names every task verb,** and the title shape Sidecar reads a role and a task from.
- **One `Agent` domain runs every blank Claude,** `Agent.haiku` and `Agent.sonnet` in safe mode with no tools unless
  given, and Route to asks Haiku at low effort with the assistant's home `CLAUDE.md` as its map.

## 0.32.0

### Added

- **Your own conversations drag onto another project too,** renamed `[<project token>] <subject>`.
- **The task's state chip moves it by hand** to running, needs you, waiting, done or back to the inbox, through
  `PATCH /api/tasks/:slug` with a `state`.

### Changed

- **Your own conversations list under the project their title's `[token]` names,** so No project keeps only a
  title with no known project.
- **The door shows what the assistant is doing as it does it,** following its turn stream from a snapshot, and a
  message sent mid-turn reads as queued until the queue hands it over instead of a static "Reading it".
- **Route to asks Haiku directly through `claude -p`** on your Claude Code login, and leaves a task with too little
  to tell unrouted.
- **Moving to another conversation keeps the page,** and the tree's folds persist across reloads.

## 0.31.0

### Added

- **A conversation in No project drops onto an open task as one of its Task Leads,** renamed
  `[<project token>] TL <slug> <subject>` through the new `PATCH /api/sessions/<key>`, with Undo.

### Fixed

- **A title's role is the first role token in it,** so a subject that happens to hold PL or EA no longer outranks
  the TL before it.

## 0.30.1

### Changed

- **An @ in the door only points the assistant at a conversation,** writing its title and key into the prompt,
  and the message still goes to the assistant, as the approved design draws it.
- **Your own conversations list under No project** at the foot of the org tree, with any whose project matches
  none, and a project starts folded unless something in it waits on you or holds what you are looking at.

### Removed

- **This conversation leaves the door, and with it the `/btw` fork behind it.** The side question a comment
  opens on a block stays as it was.
- **The Terminal pill,** since the Tasks face draws none; the pressed Attach on a row says what the terminal holds.

## 0.30.0

### Added

- **Tasks is the fifth face of the conversation screen,** in its own island beside the other four with the open
  count and a red mark while something waits on you, so a task is one tap from Artifacts and one tap back.
- **The org tree is the Tasks rail:** the inbox, the assistant, each project with its Project Lead and Design Lead,
  each task with its Task Leads, done ones folded, your own conversations out, Attach on every row.
- **The assistant's door,** bottom right on every screen and ⌥↵, asks the newest live EA conversation through its
  inbox, follows its turn with receipts and Undo, starts a new one when none runs, and an @ sends to anyone in
  the tree instead. A message sent from an open task carries its slug and joins that task's history.

### Changed

- **`/desk` and `/tasks/<slug>` redirect into the open conversation's Tasks face,** and a task's History shows in
  its sheet, the picked entry opening in place.
- **The conversation's title opens the conversation picker,** which now deletes a conversation, the job the Desk's
  Conversations list did.

### Removed

- **The Desk, its sentence per project and `GET /api/desk/standing`,** since the tree says where each project
  stands, and the old Ask panel, whose side question lives on as This conversation in the door.

## 0.29.0

### Changed

- **A conversation lists what its turns hand over, not every path it mentions.** The reply that ends Claude's
  turn lists the web addresses and drawable files it names, while narration, a research turn's sources and a
  local file named in a message, which may be a session's handover, never do. A rule file Claude reads or a
  README it edits stays out of Artifacts, and the rule asks for a page's full path in that reply.
- **One turn bus feeds the chat stream and link adoption,** parsing each transcript growth once instead of once
  per open window, and the end of a turn settles its answer right away.

## 0.28.0

### Added

- **`sidecar task new "<title>"`** writes an unassigned task with the four parts, the way the Desk's New task
  does, and prints its slug, so the Executive Assistant opens tasks through the lane.
- **New task sits at the foot of a task page's projects rail** too, with the same N and naming field as the inbox.

### Fixed

- **A job's scratch copy of a task no longer lists.** A `.md` a conversation recorded under `~/.claude/jobs` is
  never a document, so the Desk shows one row per task.

## 0.27.1

### Fixed

- **Every decide is yours in the history,** whichever conversation ran it, so one typed at a Task Lead's prompt
  shows under your decisions instead of as the Task Lead's.

## 0.27.0

### Added

- **A Tasks tab in the top-right island** opens the Desk on Tasks from any page, beside a conversation's faces or
  a task's Document and History, and on its own where there are none.
- **The title island carries Sidecar's icon,** and in the desktop app it starts at the window's left edge with
  the traffic lights inside it, moved with the zoom so they stay there.

### Fixed

- **`sidecar terminal` no longer sits silent.** It says it is connecting, and the attach stream greets it with a
  `ready` event carrying what Sidecar thinks it holds, so a dev server's proxy sends the headers at once.

## 0.26.0

### Added

- **The Desk triages tasks.** Tasks shows what waits on you first in red, then each project with one sentence
  from the fast model, cached a minute, and its tasks, then the inbox, where a card dropped on a project or
  routed to the fast model's suggestion is assigned through the lane, with Undo. The project's Project Lead gets
  the task to assess once Undo's window has passed. New task writes an unassigned `.md` with the four parts and
  opens it in Edit.
- **`sidecar terminal` follows Sidecar.** Started once in a terminal, it attaches the conversation you
  Attach on a task's rail or in the Terminal pill with `claude attach`, detaching the one it held with Ctrl+Z
  first, and the pill says which one it holds. It adds `node-pty` 1.1.0.
- **A Task Lead takes a message from its document,** through the field on its selected rail row.

### Changed

- **`/desk` opens on Tasks,** and the conversations it listed before are its Conversations face.
- **What Sidecar sends a Task Lead lands in the task's history** as your message, the notes tray's included.

## 0.25.0

### Added

- **The desktop app zooms the way a Chrome tab does.** ⌘+, ⌘− and ⌘0, or a trackpad pinch, zoom the whole
  app with the page inside it, and the zoom is kept across launches. A file preview keeps its own pinch and
  zoom pill, and a site that handles the pinch itself keeps it.
- **The top edge of the desktop app is its title bar,** so it drags the window and a double click there zooms
  or minimises it as System Settings says.

## 0.24.0

### Added

- **A task has a lane, `sidecar task <slug>`.** `state`, `assign`, `escalate`, `hire`, `judge`, `decide` and
  `done` rewrite the stamp, thread an escalation or a hire on the document, append to the task's history and
  publish `task.changed`, `task.escalated` or `task.decided`, and bare it prints where the task stands. An
  escalation blocks the task, its decision puts it back to running and reaches the conversation that asked.
- **Escalate and hire notify you,** through Sidecar when it is open, whose notification opens the task, or through
  `osascript` when Sidecar is not open, whose click macOS sends to Script Editor.
- **Every task keeps a history** in `~/.claude/sidecar/history/<slug>.jsonl`, fed by the turns a Task Lead
  ends with an answer, the lane, Edit mode's saves, and what you type at a Task Lead's prompt. History on the
  task face opens on where it stands, written by the fast model and cached until the history changes, then
  each entry with its badge and chips, what is new since the Project Lead read it, and your decisions alone.
- **The task document shows what waits on you.** An open escalation sits on top with one-click options, the
  Project Lead's pick or your own words, the four parts fold, the asking lead's row turns red, and once settled
  it folds to a row that links to the history. A waiting, resumed or done task says so above the document.

### Changed

- **An escalation's thread pins no note in the reader's margin,** since the task face draws it as its own card.

## 0.23.0

### Added

- **A `.md` can be a task, with a face of its own.** A stamp holding `project`, `state` and `lead`, which the
  Mode plugin's `artifact stamp` writes, makes a `.md` a task, and `/tasks/<slug>` shows it: the Desk and each
  project with its tasks on the left, then the task with where it is in its life, its four parts and the
  conversations whose titles name it, with the state `claude agents` gives them. The terminal pill says
  `sidecar terminal` isn't following yet.
- **A task is edited in place.** Edit puts its markdown in an editor beside the page it renders and saves with
  the hash check Files uses, a pasted image lands in `~/.claude/sidecar/uploads/<slug>/` as a captioned figure,
  and ⌘K tunes the paragraph around a selection with the fast model, shown inline until Keep or Discard.

### Changed

- **The inline edit route takes a `.md` paragraph,** which it used to refuse, and writes the proposal between
  `<del data-sc-edit>` and `<ins data-sc-edit>` the way it does on a page.

## 0.22.0

### Changed

- **The rule asks a plan or brief to draw its roles, structure and flows in a mermaid fence,** since a plan is
  first an alignment check, and to keep prose for what a diagram cannot carry.

## 0.21.0

### Added

- **A file path said in the chat lists as a File entry,** the way a web address already did. A path to a page,
  a `.md`, a notebook, an image, a video, audio or a PDF that you or Claude write, bare, in inline code or as a
  `file://` link, lands in that conversation once, as if its link were clicked.

## 0.20.0

### Added

- **A hovered web link previews its page.** Resting on it grows the address in the bottom left into a small card
  with the page's title, description, image and site.

### Changed

- **The rule asks for `.md`, `.html` or `.ipynb` over any other format,** since only these list in the Artifacts.

### Fixed

- **The card asking to switch conversation shows over everything,** a fullscreen artifact and its veil included.

## 0.19.0

### Added

- **Jupyter notebooks are artifacts you can run.** A `.ipynb` in the artifacts folder lists as a page, and one
  opened by a link or a path lists as a file. It renders with its outputs, and a bar above it runs every cell,
  interrupts or restarts the kernel, while each code cell has its own run button. The kernel is a real
  Jupyter one started by `python3 -m jupyter_server`, or the Python in `SIDECAR_PYTHON`, which needs
  `jupyter_server` and `ipykernel`. Outputs stream in as they arrive and are saved back into the notebook.
- **An open artifact refreshes when its file changes,** keeping the block you were reading at the top of the
  pane where it was.
- **Every artifact is a tab of the same browser.** A file gets the address island with its name and folder,
  ⌘L, ⌘R, the open-outside action, find on the desktop surface, and the link status, and Open a URL takes
  `~/…`, `/…` and `file:///…` paths. Images, video, audio and PDFs open as File artifacts.
- **Hovering a link shows where it goes** in the sheet's bottom left corner, cut in the middle when it is long.

### Changed

- **A link to an image, a video, audio or a PDF opens in Artifacts** as a File entry, where it opened Files.
- **A notebook or an image keeps its threads in `~/.claude/sidecar/comments/`** even inside the artifacts
  folder, since neither has room for a seed.

## 0.18.0

### Changed

- **Sidecar has its own repository, `cela-sage/sidecar`, and is one plugin named `sidecar`.** It
  left the mode plugin, whose history up to 0.17.0 is below, and took in its Claude Code mod, so the app,
  its CLI, the Electron shell and the mod install together and the modes system is no longer part of it.
- **The mod finds the CLI in its own checkout**, `bin/sidecar` beside its manifest, instead of reading
  `~/.claude/mode/plugin-root`.
- **The node a Claude Code started outside an nvm shell falls back to** is recorded by `sidecar setup` in
  `~/.claude/sidecar/node`, where it was `~/.claude/mode/node`, carried over once.
- **The desktop app's bundle id is `local.sidecar.desktop`**, so macOS asks once more for the Keychain
  key the cookie import reads.
- **Sidecar no longer jumps to the conversation you type in by default.** A switching mode beside the
  theme toggle picks Ask to switch, the new default, which shows a card in the bottom left that switches when
  pressed, Auto switch, which moves straight there as before, or Manual switch, which never moves on its own.
  An explicit `/sidecar` still always lands.

### Added

- **Installing Sidecar tells Claude it is there.** The mod adds `rules/sidecar.md` to every system
  prompt: where to save pages for you, that chat says only what Claude did while any explanation goes
  there as a `.md`, that a `[[sidecar]]` message is yours, and to read a page's threads with
  `sidecar comments` before changing it.
- **⌘F finds in a Web artifact on the desktop surface.** The title island turns into a find field with a
  match count, ↵ and ⌘G step forward, ⇧↵ and ⇧⌘G step back, and Esc hands the keys back to the page.
- **`sidecar update`** pulls Sidecar's latest on the current branch, then rebuilds your surface: the
  desktop app and its server for desktop, the server for a webapp. It never quits or opens the app, so a
  running one picks the new build up the next time you reopen it. A dirty or diverged checkout stops it with a
  message rather than a half-update.

### Fixed

- **The setup picker no longer stacks on narrow terminals.** Each row is clipped to the window width, so a
  long description can't wrap and throw off the in-place redraw.
- **The desktop build fetches Electron's binary itself when it is missing** rather than crashing with a raw
  `ENOENT`, which can happen when a checkout links Electron without running its postinstall.
- **Closing the sign-in sheet in macOS fullscreen no longer crashes the app.** The OAuth window stays pinned to
  Sidecar while it is open and leaves its parent the instant before it closes, so dismissing it no longer
  runs the exit-fullscreen transition AppKit choked on.
- **The sign-in sheet now reads as embedded.** The page webview hides while the sheet is up, so its dim and
  origin header show instead of a bare floating Google window, since an Electron webview always paints over
  page content.
- **The desktop window has an integrated title bar.** The traffic lights sit inset over the page and the
  title island clears them, in place of the plain native strip above the floating UI, and ⌘W closes the window.
- **Relaunching the desktop app opens a window** even when it was sitting windowless in the dock.
- **`sidecar import` refuses to run while the desktop app is open**, since a running app keeps the cookies it
  loaded in memory and never sees the import.
- **The desktop app wears Sidecar's icon** instead of the default Electron one.
- **Google sign-in no longer stops on a cookie settings error.** The cookie import widened Chrome's host-only
  cookies into domain cookies, so a site's own cookie landed beside a stale copy and Google refused the pair.
  They now import host-only, expired ones stay out, and the next launch re-imports once to clear the copies,
  HttpOnly ones such as Google's `LSID` included, which asks for the Keychain key one more time.
- **A local https dev server opens in the desktop app.** A site on this machine with a cert the system doesn't
  trust, such as mkcert's, failed with `ERR_CERT_AUTHORITY_INVALID`, and it now loads the way it already did
  through the proxy, while a remote site with a bad cert is still refused.
- **Open in your browser opens your default browser in the desktop app**, along with the links in a page or
  a reply, where each one used to open a second Sidecar window.

## 0.17.0

### Added

- **`mode forget --session <id>`** deletes every state file mode holds for a conversation that is gone,
  which is what Sidecar runs when you remove one.
- **Two surfaces, chosen in `sidecar setup`.** `sidecar setup` asks whether to run Sidecar as a desktop
  app or as a webapp in Chrome and remembers the choice, prompting on first run (or `sidecar setup desktop|web`).
  Desktop builds and packages a small Electron app around Sidecar and opens it, where a Web artifact
  is a real top-level Chromium page rather than a framed one, so Gmail, Reddit and anything that refuses framing
  work, with the comment layer, pins and Ask Claude drawing over it as before. On first launch it copies your
  Chrome cookies into its own session, decrypting them with a key read once from the login Keychain, so you
  arrive signed in, and `sidecar import` re-reads them later. `sidecar open` honours the chosen surface, and
  `sidecar uninstall` removes the desktop app and all its data. The shell is `desktop/`, its own pnpm package,
  so Electron is downloaded only when you build the app. A fresh Google sign-in and passkeys are still refused
  inside any embedded browser, with Open in Chrome in the View menu as the way out.
- **Sign-in opens as a sheet in the window.** On the desktop surface a site's own OAuth popup, Continue with
  Google and the like, opens as a card centred over the page with the rest dimmed rather than a separate OS
  window, and it stays a real child window underneath so the opener survives and the sign-in still completes.
  Close it with its own button or by clicking away. Google may still refuse a from-scratch sign-in inside an
  embedded browser, where Open in Chrome remains the way out.
- **Every link in the chat opens as a Web artifact.** A web address you or Claude write in a conversation,
  outside code, lands in its Artifacts once, the same entry clicking it in Sidecar makes, as it is said
  and with the New artifact toast, whichever conversation is on screen. One said while Sidecar was
  stopped lands quietly once it is back. A link you remove stays removed however often it is said again, and
  a page a WebFetch or WebSearch brought back stays out even when Claude cites it, unless you write it
  yourself.
- **Hand-rolled styling is flagged as it is written.** `token-guard` reads what a Write or Edit adds to a
  `.vue` or `.css` file and names each raw colour, duration, `cubic-bezier` curve, arbitrary Tailwind
  bracket holding a px, rem, ms or hex value, and raw type, radius or spacing size, pointing at the token
  or utility the design system already has. Token definitions, keyframe animations, reduced-motion resets,
  `var()` fallbacks, generated files and a design system's own stylesheets pass, and a line that really
  has no token says why in a `no token` comment.
- **Open a URL live, with the comment layer.** The Open a URL field in Artifacts, or `artifact open <url>`,
  shows any local app or website in the sheet through a proxy on this machine that injects the comment
  agent, so a block takes a thread, Ask Claude and the tray the way an artifact's does, and Claude answers
  with `artifact comments`. A Web artifact is a tab, and every one is a tab of the same browser: Open a URL
  always makes a new one, and inside it links, redirects, forms, scripts and the address bar go to any
  site in place. Every site gets one host of its own under Sidecar's, the same in every artifact, so a
  site's cookies are shared by its other hosts, its cross-site scripts and their CORS answers load, as
  reddit's did not before, and a sign-in, a solved captcha or anything a site stores carries from one Web
  artifact to the next and lasts across conversations and browser restarts. Text that isn't an address
  searches Google. Open a URL and the address bar show the typed site's favicon, with a spinner while it
  is fetched, Google's G for a search, or a globe when the site has none.
  `artifact open <url>` and a link clicked in Sidecar reuse the conversation's artifact already on that
  address. A thread names the whole address it was left on, a thin bar under the header runs while a page
  loads, hovering a Web entry offers to remove it with Undo, no site can navigate Sidecar's window
  itself, and a page reaches no host closer to this machine than its own, as Chrome's Private Network
  Access draws it, so a remote site can't call localhost, the local network or Sidecar's API. Back and
  forward arrows, ⌘[ and ⌘], step through the artifact's own history across every site and never
  Sidecar's, each artifact keeps that history in its record so it survives a switch or a reload, a reload
  button after the arrows does what ⌘R does, and ⌘L edits the address. A reCAPTCHA checkbox and its
  picture challenge work inside a Web artifact, so the "unusual traffic" check Google gives a browser it doesn't know can be passed there.

- **Fullscreen is three islands over the page.** F, from Sidecar or inside a live site, grows any artifact to the whole window
  under a strip of islands: the list button on the left, which lays Artifacts or Files over the left edge
  to switch without leaving fullscreen, the title in the middle, and Comment, the theme and Exit on the
  right. A live site's title island carries the arrows, its favicon, title and host, and open in a browser
  tab, and clicking the title edits the URL in place. The top bar, the board and the dock step aside, and
  Esc closes comment mode before it leaves fullscreen, from Sidecar or inside a live site.

- **A live site's threads sit beside their blocks.** On the face they dock in a gutter at the sheet's
  right edge headed by the page and its thread count, and the frame narrows to make room. Grown, each
  card floats on its own beside its block on a short tether, and leaving fullscreen docks it again.

- **Links open in Artifacts.** A link anywhere in Sidecar, in a page, a rendered file, a live site, a
  note, an answer or the code editor, opens there instead of in a browser tab: a web address as a Web entry,
  a local `.md` or `.html` as a File entry listed beside the pages, with its threads kept beside the file
  rather than in it, and any other file in Files. A relative link reads against the file it sits in, a mail
  link still leaves, and the href stays real so Copy link gives it.

- **A live site follows Sidecar's theme.** Light or dark reaches the page through the frame's
  `color-scheme`, so `prefers-color-scheme` answers with Sidecar's choice, and a `data-theme` on its root.

- **Ask Claude, `/btw` from Sidecar.** The session's mascot sits beside the notes, hovering it slides its
  field out without taking focus, and ⌥↵ or a click puts the cursor there to ask a side question with the whole conversation as context, the running turn
  included, and nothing reaches the transcript. The mascot acts out the session's status, hopping under a
  "!" while it waits on you and asleep once it's gone, apart from the side chat's state. The exchanges
  stack in one scrolling thread that Clear empties with Undo, asking works on a finished conversation, and
  Send to session turns an answer into a real turn. `POST /api/sessions/<key>/ask` serves it.

- **Quick ask from a comment.** The comment popover on lines in Review's diff, lines in Files, and a
  block of an artifact gets Ask (⌘↵) beside Add to tray. A blank Claude answers in a side question card
  under the lines or in the margin: a bare `claude -p` with none of your configuration that can only
  read files, so it looks at the code instead of quoting your rules. It has follow-ups, Resolve (⌘⌫, with Undo) and Send to conversation (⌘↵),
  which also carries what is still in the field, and the lines an answer names light up as chips you
  can click. Asks never enter the tray.

- **Claude reaches Sidecar through events, and a new artifact raises a notification.** Producers
  append typed events to `~/.claude/sidecar/events.jsonl`, and `/api/events/stream` streams them to every
  open Sidecar with Kafka's offsets, so a consumer resumes where it stopped. The first topic,
  `artifact.created`, is published by `artifact new` and by the observe hook when Write creates a page in
  the artifacts folder; Sidecar shows "New artifact" with an Open that takes you to it, and the
  Artifacts list picks the page up without a reload. `sidecar publish <topic> <json>` publishes from a
  shell and `useEvents().on(topic, handler)` consumes in the app.
- **create-artifact builds pages from a component kit.** `artifact new <slug> --ds <key>` scaffolds a
  local page with the pack's stylesheets, the kit and the review layer in it, and `artifact kit <slug>`
  refreshes the kit in place. The kit is one runtime keyed on `data-cx`: a figure whose named controls
  drive steps, panes, outputs, bars and a verdict through attribute expressions, a table the reader
  searches, filters and sorts, a verdict band, folded detail, a chapter rail, the theme toggle, reveal and count-up.
  `references/components.md` is the contract and `references/components.html` runs every piece.
  `templates/interactive.html` is rebuilt on it, which also fixes its `--color-*` tokens that no pack
  defined, and `templates/showpiece.html` drops its own reveal, count-up and toggle for it.
- **A Review face, side by side, for what Claude changed since your last approval.** It reads the
  ledger the `sidecar` mod keeps in `~/.claude/turn-diff/<session>/`, a job the `turn-diff` mod did
  before it folded into `sidecar` with no window of its own in Claude Code: the original on the left, the
  disk on the right, in Monaco's diff editor with the One Dark theme the Files editor uses, Compact
  hiding unchanged regions and Wrap wrapping both sides. The files sit in a folder tree like JetBrains'
  commit view, coloured by status, with single-folder chains merged. Take a whole hunk with the check
  or the x on the seam between the sides, or approve and reject files, while selecting text in a pane
  stays a plain selection. Each press is relayed into the session, where the mod applies it and tells
  Claude about a reject, so the mod stays the only writer, and a reject of a hunk or a file opens the
  composer on it to say why. ⌘Z undoes the last approve or reject and ⌘⇧Z redoes it,
  up to 50 back, with the same pair as buttons whose tooltip names the step; the mod refuses one whose
  file Claude edited since, and tells Claude when an undo or redo rewrites a file. Comments go to the
  tray, and the comment icon in either gutter or ⌘K notes a line the way it does in Files.
  `/c/<key>?face=review` opens on it.
- **Review approves or rejects a whole folder, or one file, from its row in the tree.** Hovering or
  focusing a row lays the hunk seam's check and cross over its right end, so the row keeps its full
  width at rest and its name runs under the pill with no ellipsis. A folder's pill opens on how many
  files it decides and sends their paths in one press, which ⌘Z takes back as one step. Reject arms
  first and asks Reject 8?, the second press opens the composer to say why, and Esc disarms it.
  Sidecar's mod labels a step over several files by their count and shared folder, `approving 8 files in
.claude/hooks/`, so the undo tooltip stays one line.
- **The chat island is hidden; Claude Code is the chat.** The prompt, the transcript and the mode and
  style pickers no longer show in a conversation or on an artifact page. Notes left on a page or a line
  still collect in the tray, which shows bottom right with one button that sends them to Claude.
- **An Artifacts face lists what a conversation made: its pages and its plans.** A page is one in the artifacts
  folder and a plan is one Claude Code wrote to `~/.claude/plans/`, both newest first and each opening in the
  reader beside the list. A conversation opens on it, after Review in the switcher, and `artifact open`,
  `?artifact=<slug>` and a followed slug land here. Any other `.md` the conversation wrote stays in Files.
- **A Files face replaces the Canvas.** All is the conversation's whole folder as a tree that follows `.gitignore`,
  with a toggle that brings the ignored files back dimmed, and two narrower scopes: Produced, the
  files Claude created, and Interacted, the ones it read or changed. A dot marks every file the
  conversation touched, solid for what its latest turn read or edited. Any page the artifact catalogue
  holds, every `.html` and `.md` in the artifacts folder included, opens in `<ArtifactReader>`, the
  reader the artifact route now shares, with comments and the tray working as they do there. Its
  header carries Comment and Fullscreen, which grows the same sheet over the whole face, its shadow
  deepening as it goes and the frame never reloading, with Comment as an island beside an X, or Esc,
  that shrinks it back. A page opened at its own address carries the same islands, its X in place of the
  back arrow. A comment ring on a block
  the pane has scrolled half away stops at the pane's edge. Every other file opens in an editable
  Monaco: ⌘S saves through
  `PUT /api/sessions/:key/files/content`, which refuses a save over text that changed on disk since it
  was opened, an unsaved draft survives switching files, ⌘K, the comment icon in the gutter or
  "Note for Claude" in the context menu drops a line note into the tray, and the Note pill notes the
  whole file. The editor is always dark, in One Dark Pro with its `vivid` and `italic` options
  on, and its header takes the same palette. `.vue`, `.svelte`, `.astro`, `.jsonc`, `.toml`, `.zsh` and
  the usual dotfiles highlight through the nearest language Monaco ships, and type errors from imports
  it cannot resolve are off. The scope pills fill the sidebar's top row and drop to icons when the pane
  is too narrow for their labels, and Ignored sits on the folder's own row. The canvas face and its
  zoom control are gone from conversations; the desk still uses the canvas.
- **The left pane of Files, Review and History resizes.** Drag its edge, or focus the edge and use the
  arrow keys, and double-click to reset. Every face shares one width (340 by default), so resizing it in
  Files carries over to Review, History and Artifacts, capped at half the face so a width kept from a
  wider window never squeezes the other pane.
- **Review's right pane is editable, and the left stays read-only.** ⌘S saves through the same hash-guarded
  endpoint as Files, so a turn that changed the file in the meantime is never overwritten; the diff
  refreshes after a save, an unsaved edit survives switching files, and while one is open ⌘Z undoes
  the edit and the hunk arrows wait. A deleted file and History stay read-only.
- **History diffs between turns, side by side.** Pick a turn to see what it did, shift-click another
  to see what the turns between did together, or read through to the newest version. Each file draws
  in `<DiffSideBySide>`, the same Monaco diff Review uses, read-only here, as tall as its lines up to a
  cap and built only once its card scrolls near, from a `pair` the version store hands over whole
  (`GET /api/sessions/:key/versions/pair`).
- **One file tree for every face.** `<FileTree>` draws any `TreeSource`: `useFolderTree` lists a folder
  a directory at a time as it opens, with git deciding what is ignored, and `usePathsTree` lays out a
  fixed set of files with single-folder chains merged. Files uses the first, Review the second.
- **Sidecar listens to Claude Code.** Home no longer shows the desk: it says it is listening to a
  Claude Code session and jumps to the one Claude Code points it at, and every conversation page
  follows the next point. The `sidecar` mod points it: `/sidecar` in a conversation, which starts
  Sidecar when it is down and opens it only when no page is listening, and typing in a conversation's
  prompt. `POST /api/follow` takes the point, with an optional `face` to show there, and
  `/api/follow/stream` carries it. While a page listens Sidecar also reads Terminal's front tab
  title once a second and moves when that tab switches to another conversation, so a `/sidecar` point
  holds until you switch. Following and the jump palette replace the page rather than push it, so Back
  never walks through every conversation Sidecar followed. The head carries only the conversation's
  name, where the link back to the desk was, and the desk itself moved to `/desk`. ⌘K means comment
  everywhere: an editor notes its selection, a picked block opens its edit, and anywhere else it arms
  the comment picker, so it no longer opens the jump palette.
- **Sidecar installs as an app, at an address of its own.** `nuxt dev` serves it on port 4747, read
  at `http://sidecar.localhost:4747`, which Chrome resolves to this machine with no hosts file, so it
  shares neither a port nor an origin with whatever else runs on `localhost:3000`. A web app
  manifest, icons and a title bar colour that follows Sidecar's theme make it installable from Chrome
  as a standalone window with its own Dock icon, and `/sidecar` launches that app when it is installed,
  else a Chrome app window, else the default browser. `node tools/icons/render.ts` redraws the PNG
  icons from their SVGs.
- **`bin/sidecar` opens, starts, stops, restarts and installs Sidecar, and `/sidecar` is that
  CLI.** Bare `sidecar` opens it the way `/sidecar` always did: started when down and pointed at the
  conversation, then a Sidecar window already open in Chrome comes to the front, even one still
  reconnecting after a restart, and a new window opens only when there is none. A page whose follow
  stream a restart closed opens it again by itself. `status` says whether it is up. `stop` takes
  down Sidecar wherever it was started, a terminal's `pnpm dev` included, and leaves another app on
  the port alone. `install` makes it a launchd agent that starts at login. `/sidecar <args>` runs
  `sidecar <args>` in the session and shows what it printed.
- **"you are dispatcher." takes a pinned default, and the dispatcher runs in `fast`.** A contract that
  sets `enter-over-pin` may take a slot that only holds a pin, judged on the prompt's opening sentence
  so a prompt that merely talks about it never switches, and a slot typed by hand stays out of reach.
  A mode's `style:` puts its own style in place whenever it is entered unless the conversation typed
  one. `dispatcher` carries both, with role phrases such as `you are dispatcher` in place of the bare
  word `dispatcher`, which fired on any prompt that mentioned it.
- **Every ask has a north star.** Each mode declares in its front matter what it can deliver, `pair`
  and `ic` anything, `studio` and `tester` an artifact, `dispatcher` nothing, and the ask in hand
  narrows it with `mode deliverable change "the retry fix merged"`, or Jev reads it from the prompt when
  nothing is named. How far a change ships is the project's `delivery` row, a commit when none matches,
  overridable per ask with `--ship`. The hook restates it every turn, a third status chip shows it, and
  `deliverable-guard` refuses an edit before one is named and any edit, commit, push, MR, publish or
  post outside it. Opening an MR and stamping an artifact mark their part delivered. `mode deliverables`
  prints every mode against how a change ships where you stand, then every project's row. A mode that
  declares nothing is untouched by all of it.
- **`dispatcher`, an eleventh mode for a batch of requests.** It splits the batch, grounds each request
  just far enough to triage it, and every request ends as one of three outcomes: a new conversation in
  `~/Notes` on Sonnet at xhigh effort, told to spawn an Opus medium `director`, a relay to the live
  session that already holds it, or an answer here when a look settles it. `mode triage` gives each
  request Jev's reading first, two yes-or-no questions and a match against every live session, in one
  line and one 3 s call, silent without an OpenRouter key. It writes every prompt itself
  in the user's voice, never waits on a reply, delivers nothing of its own, and titles its conversation as
  the dispatcher rather than after any request. It is read-only, and
  `router-guard` now denies `Write`, `Edit` and `NotebookEdit` for it as it does for `swarm`, with a
  subagent call left alone. It needed an eleventh chip colour, so `violet` joins the palette. Nothing can
  switch a running session's model or effort, so when the lead is not on Sonnet at high effort the line
  confirming the switch asks the user to type `/model sonnet` and `/effort high`.
- **`pair`, a tenth mode and the new default.** Claude keeps its hands on the whole loop and hears two
  views built to differ. A teammate named `director`, spawned once per conversation on Opus,
  whatever model Claude runs on, with no edit tools, owns the outcome as design director,
  product director or tech lead, and is briefed with pointers rather than conclusions so it forms its
  view from the work itself. Claude Code's `advisor` tool, when the session has one, reads the whole
  transcript and checks the method against the evidence. What to build, scope, taste and the sign-off
  go to the director; approach, evidence, being stuck and receipts go to the advisor. Both weigh in at
  `plan?` and at `review?`, after verification and before any commit, with the director's brief never
  carrying the advisor's view. On a split over direction the director's answer stands, and a sign-off
  never stands in for the user's yes. `ic` is now the same loop without the director and no longer
  calls itself the default. A fresh slot still starts empty, so making `pair` the default is
  `cd ~ && mode mode pin pair`.
- **Two guards hold `pair` to its own contract.** `director-guard` denies the director any write, spawn,
  board item or git write over Bash, keyed on the name it was spawned under, read from its meta file
  beside the lead's transcript, since a named teammate can keep tools its type would drop.
  `pair-guard` denies the lead a commit over 30 changed lines, or `review-lines` in the config, until
  the director has answered after the lead's last edit.
- **Human prose outranks every mode, style and skill.** A contract's reminder is restated every turn
  while a ground rule is told once, so a contract that asked for another register won by repetition.
  A rules file can now declare `outranks: contracts`, and its own `## Standing reminder` is restated
  on every turn, last, after the mode's and the style's, under a line saying it wins wherever they
  disagree. `prose` carries the flag and a four-line reminder, and `mode why` lists it.
- **A tenth chip colour, `orange`.** ANSI 256-colour 208, the first code outside the sixteen, because
  the unused brights (91, 92, 93, 96, 97) sit too close to red, green, yellow, cyan and grey to read
  apart, and Sidecar already paints `orange` in a tint no other mode holds. The ten modes hold
  all ten colours again, so an eleventh mode means an eleventh colour.
- **Sidecar's home page shows the conversations `claude agents` shows, and deletes them the same
  way.** The list used to be built from whichever sessions had left an artifact list behind, which on
  this machine meant 89 rows against the agent view's 9. It now takes its set from
  `claude agents --json --all`, cached for one poll, so the names and the lane each conversation sits
  in are the CLI's own rather than something re-derived; reading the job files directly is a fallback
  for a machine with no CLI, and a lane that came from there is marked as derived. Everything
  Sidecar kept but no background job owns is still returned and still reachable by link, flagged
  archived and folded behind a toggle in the header.
- **The home page is a canvas.** Conversations are cards on the same pannable, zoomable plane the
  session canvas uses, arranged where you drop them, with the layout held in this browser rather than
  in the conversation. Each card carries a thumbnail of that conversation's own canvas, drawn from the
  placement it saved, or nothing when it never saved one. Double-click opens it.
- **A conversation can be deleted from Sidecar.** The card's context menu asks a second time in
  place, the way `claude agents` wants ctrl+x twice. It stops the worker before it removes anything,
  and gives up rather than escalating if the worker will not stop, so a live one is never stranded.
  It removes the job directory and the six places Sidecar keeps per-session state. It never
  touches the transcript, the file history, or a document that a conversation's artifact list merely
  points at, and it refuses outright on a job running in worktree isolation.

- **Sidecar's board writes Claude Code's task store directly.** Ticking a task complete, adding
  one, or reassigning it in the Board panel now writes the task file itself, stamped
  `#id [CATEGORY] subject` exactly as a `TaskCreate` would be, and sends nothing to the chat. The
  agent learns what moved from one line of injected context on its next `PostToolUse`,
  `UserPromptSubmit` or `SessionStart`, so a board edit costs it no turn and never arrives looking
  like something the user typed. Ids are claimed the way the harness claims them, highest plus one
  and written only if absent, so the two writers cannot collide. The drag order is a webapp-only
  preference kept outside the task store, where the agent never reads it.

- **`board-cap` bounds open USER work on the board.** It guards `TaskCreate` and `TaskUpdate`, denying
  past the cap and naming the alternative: fold the work in, or take the default and proceed.
- **The chat panel parses an assistant turn's X/Y/Z read into its own panel**, tinted apart from the
  rest of the answer and open by default, so the read the user actually wants first is not buried inside
  the prose. A turn without one renders exactly as before.
- **The chat panel takes a `compact` mode.** Over the artifact page it now starts as a narrow closed
  pill instead of a full-width, half-height block; focusing the prompt or new assistant activity opens
  it, and it never auto-closes once open.
- **Code is syntax highlighted**, in History's and the artifact page's diff rows (by the file's own
  extension), in a `.md` artifact's fenced code blocks (by the fence's language), and now in the chat
  panel's own fenced code blocks too. One shared util, `Syntax` (`shared/utils/highlight.ts`,
  re-exported from `app/utils/highlight.ts` for the client), wraps `@speed-highlight/core` and maps
  its token classes onto the app's own light/dark theme colours rather than a bundled theme, so it
  reads like the rest of Sidecar in either mode.
- **One guard can be turned off without the rest.** `"disarm": ["board-check"]` in
  `~/.claude/mode/config.json` silences only the guards it names, by file stem, where `"guards": "off"`
  still turns every one of them off.
- **A git switch or checkout stops before it carries someone else's work to another branch.**
  `git-guard` denies it while the checkout holds uncommitted changes to files the session never
  edited, and says to park them with a named stash first.
- **A shell command can't destroy what the session doesn't own.** `delete-guard` reads each Bash command
  the way the shell and the tool would, following `cd`, variables, loops, subshells and `bash -c`, and
  denies `rm`, `rsync --delete`, `find -delete`, `git clean`, `reset --hard`, a `checkout` or `restore` of
  paths, `mv`, `cp` or `ln` over a file, or a truncating redirect when it would take the filesystem or home
  root, a whole git working tree, another session's job folder, more than 50 tracked files, or an untracked,
  ignored or uncommitted file the session never wrote. It lists `find` and `git clean` matches with their own
  dry runs, and reads rsync with openrsync's option grammar, so an option that swallows a path is caught
  before a one-operand `--delete` mirrors a scratch folder onto the current directory. What it can't see,
  such as an unknown variable or `xargs rm`, is denied too. The session's `$CLAUDE_JOB_DIR/tmp` and build
  output like `node_modules` stay free.
- **Following Claude Code switches pages under a loading veil.** When Sidecar moves on its own,
  from a conversation to Listening, from Listening to a conversation or between two conversations, a
  blurred veil fades over the page, the page changes underneath it and the veil lifts once the new one
  has rendered. Claude shows up on it only when the new page is slow, and a switch you start yourself
  stays instant.
- **Select any text to ask Claude about it.** Selecting words in an artifact, a Files preview, a live Web
  page, the code editor, a Review or History diff or a past version's diff shows an Ask Claude chip at the
  end of the selection, and clicking it or pressing ⌘K opens the comment popover quoting exactly those
  words. Where the surface has nowhere to show an answer the chip reads Note for Claude and adds to the
  tray. In comment mode a drag selects and a click still picks the block.
- **Review can list the files under `.claude/jobs`.** A jobs chip in the To review header, like History's
  changes only, adds what Claude writes in its job folders, which Review leaves out with the rest of
  `.claude`. It is off by default.

### Changed

- **`artifact` knows only pages and recorded documents.** `artifact list`, `path`, `url`, `touch` and
  `stamp` no longer see Web artifacts or files a link opened, which are Sidecar's, so the status line
  stops showing Web artifacts. The `artifacts` key in `~/.claude/mode/config.json` is gone, and
  `NOTES_ARTIFACTS` is the one way to move the folder, read the same by Sidecar.
- **Sidecar announces a new page itself.** It watches the conversation lists in `~/.claude/artifacts/`
  and toasts a page the first time a conversation records one it was not already showing, so
  `artifact new` and the observe hook no longer publish `artifact.created`. The observe hook now records
  every page Write or Edit touches in the artifacts folder against the conversation, where before only
  `artifact stamp` did. A page made while Sidecar is stopped lists when it starts, without a toast.
- **Comments and opening a page moved to Sidecar's CLI.** `artifact comments <slug>` is now
  `sidecar comments <slug>`, with the same `--reply`, `--resolve`, `--json` and `--ingest`, and
  `artifact open <slug|url>` is now `sidecar open --artifact <slug|url>`. The `user` key that names who
  left a comment moved from `~/.claude/mode/config.json` to `~/.claude/sidecar/config.json`, carried over
  once. `artifact` keeps scaffolding, stamping and `review`, which installs the layer.
- **Sidecar keeps its own list of conversations.** It used to find past conversations by reading
  mode's session state, so the list now comes from `~/.claude/sidecar/conversations/`, where Sidecar's
  Claude Code mod leaves one empty file per conversation as it takes a turn. Removing a conversation in
  Sidecar runs `mode forget` for mode's share of it, and `/api/sessions` no longer carries each
  session's mode, style and pipeline, which nothing read. Conversations listed before this are carried
  over once from mode's state.
- **Comment mode lights the paragraph under the pointer, not its whole wrapper.** A pick is the
  innermost block that owns the words, holding ⌥ takes the box around it such as a whole card, and
  crossing the gap between two paragraphs keeps the last one lit. Blocks inside an artifact's or a Web
  page's own iframes pick and select too, and an embed from another origin picks as one block. Wrappers
  are still indexed, so a thread left on one before this keeps its place. The banner says ⌥ widens, and
  pressing or releasing ⌥, or holding C to arm, re-lights the block under a resting pointer at once, with
  no need to move the mouse.
- **Sidecar is styled with Tailwind and Cela's tokens.** Every component's scoped style `@apply`s
  Tailwind and `@cela/design` utilities in place of about 3,700 hand-written declarations, and every size,
  radius and colour is an existing token, so text sits on Cela's `typo-*` scale (12.5px text is 13px now),
  radii on `rounded-field` and Tailwind's scale, and a Surface's own radius is no longer overridden.
  `sidecar.css` registers Sidecar's colours and the faces' split layout in `@theme` and its shared
  helpers as `@utility`, and what stays raw is what no token can say, such as keyframe animations and SVG
  geometry. Prettier sorts the classes, `tools/mascot-states.ts` compiles the mascot's style before
  inlining it, and `rules/code-style.md` asks the same of every Tailwind project.
- **Pages, live sites and rendered files share one comment layer, the page artifact's.** A picked block
  opens the same popover everywhere, and its notes float over the page's inline end once the sheet is
  grown or the page has its own address, with the page kept clear of them. A live site drops its notes
  column for it and narrows its frame rather than padding a site it doesn't own, and a Markdown or HTML
  file previewed in Files takes block comments too, kept in the tray against the file, with F growing the
  Files sheet so they show. Edit shows only on a page it can rewrite, and every pick carries the artifact
  it was made on, so a note no longer lands on whichever one another face held last.
- **The sheet's header carries the fullscreen title before it grows too.** A page or a live site opens
  under the same centred title it has in fullscreen, a live site's with its arrows, favicon, title, host
  and open in a browser tab, and only Comment and Fullscreen sit at the right, so the path line, the
  labelled buttons and the reload button leave the sheet and ⌘R still reloads. The title sits flat in the
  header and turns into a glass island only once the sheet grows, so it never reads as one more of the
  app's islands. Growing and shrinking keep the one header, so an address being typed in it survives the
  switch.
- **Growing and shrinking the sheet move as one.** The app's islands and dock fade out of the way, the
  header's buttons fade and scale into the fullscreen islands and back, the title's flat fill crossfades
  into glass and the sheet's border eases away, all while the sheet travels, and a page's notes fade in
  where they land. Reduced motion still snaps.
- **Tooltips draw above everything.** Every tip opens in the browser's top layer, so a live site's frame,
  the next button along or a clipping pane no longer covers it, and it goes once its control fades out.
- **Faces stay as you left them.** Artifacts, Review, Files and History each stay mounted behind the
  others once opened, so switching back fades the face in with nothing read again, and a list says it is
  reading until its data lands instead of saying it is empty.
- **Loading shows a spinner, not the mascot.** The cover between Listening and a conversation spins the
  favicon's loader once a switch runs slow, and Sidecar's first load shows the same loader on the
  theme's own canvas, so a dark Sidecar never starts white.
- **Picking another page, file or turn never flashes.** A loading line waits a beat before fading in,
  so a quick read never shows it. Another artifact no longer blinks "could not be read" or the last
  page's versions while it loads, Files keeps the last file up until the next one lands, and History's
  diffs fade in where "Reading…" was while turns already read stay instant.
- **Artifacts rows show their kind as an icon.** A Web artifact shows its site's favicon, a `.md` the VS
  Code Markdown mark and an `.html` page its `<>`, in place of the Web, Page and Plan chips, and a row's
  title and every toast stop at two lines.
- **Sidecar opened at plain localhost moves to sidecar.localhost.** A site in it opens on a
  subdomain of Sidecar's host, and under plain localhost that frame is cross-site, so no login stuck.
  Theme, pane width and the other settings Sidecar keeps in the browser start over once.
- **comment-guard challenges every comment an Edit adds.** Two short notes per edit no longer pass
  quietly, and a comment the edit only carries over from `old_string` no longer counts, so a short
  one-liner that restates the code gets flagged the moment it lands.
- **Leaving a conversation in Terminal sends Sidecar to Listening.** When Terminal's front tab
  switches to one with no conversation in it, or the conversation in it exits, the page goes to
  Listening, and coming back to the same conversation opens it again. A Terminal that could not be
  asked counts as no change. A conversation opened by hand or pointed at by `/sidecar` still stays put
  until the front tab switches.
- **Review leaves out `.claude` files.** Plans, job scratch, artifacts and config under a `.claude`
  folder never show in the Review face, so Approve all and Reject all never touch them either.
- **Sidecar, when it opens, shows the conversation in front in Terminal.** Opening the app, reloading or
  coming back on a restored page reads Terminal's front tab first, and goes to Listening when no
  conversation is there. Whichever came last wins, a `/sidecar` point or the front tab switching after
  it, so the app `/sidecar` launches opens on what it pointed at, and a switch made while Sidecar
  was closed still counts because the front tab is read when the point is made. Before, an opening page
  went to whatever was pointed at last.
- **A session waiting on a permission prompt or a question reports `waiting`.** `/api/sessions` used to
  drop that status to nothing, so a client reading `status` sees a third value beside `busy` and `idle`.
- **Every key Sidecar shows is a keycap, and only in the one tooltip under the pointer.** A tip
  writes its shortcut as `{cmd K}` so it shows inverse caps, as in "Comment on anything · ⌘K or hold C",
  and no screen draws a cap inline anymore. A key sits in the tip of the button it presses, and a key
  with no button, such as ↑↓ in a list, ↵ in a field or esc on the comment banner, sits in a tip on that
  list, field or surface, which opens on hover and never while you type. The key legends under the Desk,
  the jump palette, Ask Claude, the comment popover, the edit panel and an adrift thread are gone, and
  `app/utils/keycaps.test.ts` fails when a component mounts `UiKbd` again.
- **Listening and the Desk follow Sidecar's design.** Home waits for Claude Code under a breathing
  Listening tag, offers to resume the last conversation, lists the three ways to point Sidecar and
  links to the Desk, a link that goes quiet with a tooltip when no other conversation exists. The Desk at
  `/desk` is a centred list instead of a canvas of cards: the conversations `claude agents` lists, the
  ones ready for review or needing input first, each with its tint, its age and the job's one-line status
  (`detail` on `/api/sessions`, read off the job's state file). ↑↓ and ↵ open one, esc or the Back island
  returns, and right-click still deletes. The archive toggle, card previews, badges and Tidy up are gone,
  so a conversation `claude agents` no longer lists is reached through the jump palette, and
  `/api/sessions` no longer carries the `preview` the cards drew. When the server
  stops answering, every route shows the Reconnecting screen over a page that stays mounted underneath,
  in place of the banner by the composer, and it offers no conversation, Desk link or way to point it,
  since none of them work without the server.
- **Every mode and style contract keeps every rule in about two thirds of the words.** The eleven modes
  went from 113k to 75k characters and the six styles from 33k to 25k, each body small enough to share
  one hook with a switch line, the pipeline position, the deliverable and an outranking reminder, which
  a contract test now enforces. Front matter and standing reminders are unchanged.
- **A mode and a style switched on one prompt never spill to a file.** When the two whole contracts
  would outgrow one hook, the mode's goes now and the style's arrives with the next prompt, under a
  line saying so. Entering `dispatcher`, which also sets `fast`, is the case that needed it.
- **The ground rules and the held contracts arrive at session start, each part under the hook cap.** Four
  new `SessionStart` hooks, `start/rules-1`, `start/rules-2`, `start/mode` and `start/style`, each carry
  one part with Claude Code's whole 10,000-character budget, so the first prompt no longer runs over the
  cap and hands Claude a file to read. They fire again on a resume, a clear or a compact, which re-arms
  everything before the next prompt instead of on it, so `resume` no longer clears the announced markers.
  A session whose start hooks never ran still gets the ground rules on its first prompt.
- **A held contract goes out once, and again only when it changes.** The prompt hook no longer restates a
  mode's or a style's standing reminder every turn: an unchanged turn carries only a pipeline position or
  deliverable that moved, plus the outranking rule's reminder. A switch arrives as "The mode switched from X
  to Y. The X contract no longer applies", then the whole new contract, and a slot turned off arrives as a
  line saying so. A resume or a compact still re-arms the whole contract. In measured sessions the
  per-prompt repeat was about 800 tokens, and every copy stayed in context until the next compaction.
- **A ground rule already loaded as memory is not injected again.** List its stem under `memory` in
  `~/.claude/mode/config.json`, such as `"memory": ["prose"]` for a prose rule a CLAUDE.md imports, and the
  first prompt skips its body while its `outranks` reminder still comes from the file every turn.
- **The notes column shows only on a routed page or a fullscreen sheet, and ⌘↵ sends the notes.** On a face
  the sheet is too narrow for it, so notes stay in the tray until the page grows. ⌘↵ does what Send notes to
  Claude does, unless a note box already took the keystroke to save.
- **Sidecar's app keeps shared state in Pinia.** Stores are `$<name>()` and composables stay `use<Name>()`.
  A store in `app/stores` is written `export const $artifact = defineStore(() => {...})` and the build
  (`app/utils/define-store/`) injects the id `artifact` from the variable, so the name is written once; an explicit id still wins.
  It is used as a plain Pinia store: `const artifact = $artifact()`, then `artifact.isFull = true` and `artifact.open()`.
  The first is `$artifact`, holding the fullscreen flag and replacing the `useArtifactFullscreen` composable;
  the other `useState` flags move as they are touched.
- **`artifact open` shows the page in Sidecar, not the browser.** `artifact open <slug>` points
  Sidecar at the conversation and shows the page in Artifacts. The browser is still `artifact open <slug> --browser`,
  or `--web` for the published URL, and `sidecar open --artifact <slug>` and `POST /api/follow` with a `slug`
  do the same from outside.
- **create-artifact no longer opens the page it built.** It hands over the path and stops, and the artifact
  rule says the same, so a finished page opens only when you run `artifact open <slug>` yourself.
- **What Sidecar sends a session opens on `[[sidecar]]`, and a Review press is just its JSON under it.**
  `[[cc-sidecar]]` and the inner `[[turn-diff v1]]` are no longer sent, and `[[cc-sidecar]]` and
  `[[mode-relay v1]]` are still read in older transcripts. A conversation started before this update runs Sidecar's
  old mod, which reads neither, so restart it before pressing anything in Review.
- **The Review file tree drops its trailing labels.** The `T3 T5` turn tags on files and the file count
  on folders are gone, and a line down the left of each open folder wraps its children instead.
- **Sidecar keeps its data under `~/.claude/sidecar/`.** The server log is `server.log` there, History's
  versions moved from `~/.claude/mode/versions/` to `versions/`, and the Review ledger is written to `review/`.
  A review already begun in `~/.claude/turn-diff/` is still read from there and carries on in it, and the
  existing versions were moved by hand, so a machine with older ones needs
  `mv ~/.claude/mode/versions ~/.claude/sidecar/versions`.
- **Artifacts live in `~/.claude/sidecar/artifacts` by default, instead of `~/artifacts`.** `NOTES_ARTIFACTS`
  and the `artifacts` key in `~/.claude/mode/config.json` still override it, and the CLI and Sidecar now
  resolve it in one place. A machine on the old default either runs `mv ~/artifacts ~/.claude/sidecar/artifacts`
  or sets the key to `~/artifacts`.
- **The deliverable guard only counts a page directly inside an `artifacts/` folder as an artifact.** Code
  under a folder of that name, such as `server/api/artifacts/`, is an ordinary change.
- **Mode runs on Node alone.** python3 and jq are no longer needed, and Node 24 or newer is. Every
  hook, `bin/mode`, `bin/artifact` and the create-artifact scripts are TypeScript run by node, and a
  hook reads mode state in process instead of starting `bin/mode`, so the prompt hook went from about
  330ms to about 35ms. The installer edits `settings.json` through `bin/_install.ts`, the generated
  `statusline.sh` pipes its JSON into `chips.sh`, which hands it to `bin/mode chips --stdin`, and
  `chips.sh` finds the plugin in `installed_plugins.json` with node. A `statusline.sh` written by an
  older installer still calls jq, so re-run `./install.sh --force` if you remove jq. The plugin's
  own suite is `pnpm test:plugin` and its typecheck `pnpm typecheck:plugin`.
- **The theme switch is one island in the top right of every route and face,** beside the other
  islands, and no view carries its own copy. It themes all of Sidecar, and the page inside the
  frame follows it. Comment sits with the page, as a pill in its Files header and as an island when it
  is fullscreen or open on its own. Comment, the theme switch, Fullscreen and X are one
  `<ChromeAction>`, a pill in a bar or an island in the top row, so each keeps one icon, one tooltip
  and one motion wherever it shows.
- **The board and the notes float over the faces,** which now run to the bottom of the window, the
  counter above Send notes is gone, every island is liquid glass, and the faces read Files, Review,
  History.
- **A delivery from Sidecar reads as what the user wrote.** Sidecar marks what it sends
  `[[cc-sidecar]]` instead of `[[mode-relay v1]]`, and the `sidecar` mod takes it out of Claude Code's
  peer envelope before it lands, so the "Another Claude session sent a message" lines never reach
  the conversation. `hooks/relay.ts` still reads both markers, for a session running without the mod.
- **A note sends Claude a short quote.** The lines or block it is about travel cut to one line of 160
  characters, since Claude reads the file itself, and the composer shows only the first three lines
  of a long selection.
- **`edu` explains things the way a friend who knows the subject would.** It used to call prose the
  expensive medium, gloss every term, and close every explanation on a three-to-five-line recap, all
  of which its reminder repeated every turn against the prose rule. It now talks in the first person
  and in connected sentences, keeps the top-down order without the labelled skeleton, explains a new
  term in passing, draws what has shape, and ends on the one thing to keep, said once. `debug`'s
  explainer and `studio`'s register lost their gloss-every-term lines for the same reason.
- **The `prose` ground rule is written from how colleagues type to each other at work.** It came out of
  setting human messages beside an agent's in the same threads. It now asks for the fact that settles a
  question and nothing after it, a quote of the words it disagrees with, agreement kept to one word,
  yes or no first on a yes-or-no question, your own take unfiltered when you are convincing someone or
  saying how something feels, thoughts joined with "because" and "so" under light punctuation, one
  word kept for one thing, the user's own voice on anything sent under their name, chat replies to
  the user laid out to scan with spacing, bold and small tables and bullets only for parallel items,
  while messages to others stay plain paragraphs, and
  no colon or parentheses standing in for a banned dash. The
  `prose-check` hook's rewrite hint stopped suggesting those two as the substitute.
- **Parentheses can hold an aside again, and the `evidence` rule says confidence the way `prose` does.**
  The prose rule had limited parentheses to an id or a path, which the artifact register's own good
  example broke. A dash still can't become a colon or parentheses. The evidence rule listed confidence
  as four categories that read as the labels the prose rule bans, so it now asks for the verb on the
  claim itself.
- **Files fullscreen shrinks back faster than it grows,** and every transition timing on a mounted
  surface reads a `@cela/design` token instead of a number.
- **Tooltips come from `@cela/design`.** Once one has shown, the next along a row opens at once, and
  each opens away from the nearest window edge.
- **Every face says empty, loading and failed the same way,** through `@cela/design`'s
  `StateMessage`: one sentence-case line where uppercase mono and sentence case used to mix, and a
  failure is announced.
- **Lines that are still working sweep, and the desk's running bar and the listening dot breathe.**
  Both come from `@cela/design` and go still under reduced motion.
- **Toasts leave upward and the lane closes up behind them.** A toast used to vanish in one frame and
  the ones below it jumped. The lane stays mounted while empty, so the first toast is announced too.
- **A toast's Undo is an icon.** Clearing side questions and removing a Web entry offer Undo as an arrow
  where the word used to be.
- **A saved note lands beside its line, and the notes column snaps open.** The column used to tween its
  width, which re-wrapped the page and moved every mark on every frame.
- **Moving between Terminal tabs no longer sends Sidecar to Listening.** A front tab with no
  conversation in it leaves the page where it is, and Sidecar switches only when a conversation is
  detected, in front or pointed at by `/sidecar`.
- **Sidecar's controls come from `@cela/design`.** Buttons, badges, initials marks, warning banners,
  approve and reject, the zoom stepper and the Files scopes are the design system's own components, so
  they press, squash and tint the way Cela's do, the main action is the gradient pill, and every tooltip
  is a design tip. The dark editor bars remap the palette to One Dark, so the same components sit on them.

### Removed

- **The board island.** Hidden on the conversation and artifact pages, the only ones that showed it, so its
  components, the `/api/sessions/:key/board` routes, the board helpers behind them and the `board-island`
  render-check region are gone.
- **The Canvas face.** The Files face replaced it, so its components, the `/api/sessions/:key/canvas`
  routes and the canvas types are gone.
- **The chat island.** Hidden since Claude Code became the chat, so the dock, the mode picker, the
  transcript and the question options are gone, and the session perch keeps only its mascot.
- **`/api/why` and `/api/contracts`.** Nothing has called them since the tab rail and the pipeline strip
  went, and `mode why` on the CLI is unchanged.
- **The delivery receipt.** `board-deliver` (the warning on ticking a delivery-shaped item), `board-done`
  (the stop check that re-opened an all-ticked board whose receipt failed), the `metadata.done` receipts
  they verified and the `delivery` config rows are gone, so ticking an item no longer runs `glab` or
  `git`. A stale `delivery` key in `config.json` is ignored, as is `DELIVER_MODE`.
- **The deliverable.** `mode deliverable` and `mode deliverables`, the `deliverable` ground rule,
  `deliverable-guard`, the `deliverables:` front matter key, the status-line chip and the
  `Deliverable:` line in the injection are gone, so an edit, a commit, a push or a post is no longer
  held to a named north star. The `delivery` config rows stay, since `board-deliver` still reads them.
- **`artifact wait` and the page's local sink.** The review layer sends Send and Approve to
  Sidecar's relay, and with Sidecar not running it downloads `<slug>.comments.json` for
  `artifact comments` to pick up. `artifact review --sink` goes with it, and a page built by an
  older layer still pings port 7391, which now just fails and falls through to the download.
- **The python hooks.** `hooks/*.py`, `hooks/guards/*.py` and `hooks/sync.sh` are gone, since every
  hook runs from its `.ts` beside them. A session opened before 0.17.0 still calls the python files
  and has every guarded tool call blocked once they are missing, so restart it after updating.
- **Starting at login through launchd.** `sidecar install`/`uninstall` and the `~/Library/LaunchAgents`
  plist are gone; Sidecar starts when you run `sidecar`, `/sidecar` or `open`, which brings it up when
  it is down. `sidecar uninstall` now removes the desktop app and all its data instead, and `sidecar desktop
install|import|uninstall` became `sidecar setup`, `sidecar import` and `sidecar uninstall`.

### Fixed

- **A folded Ask Claude takes clicks only on itself.** The empty strip beside it, the whole width of the
  dock, swallowed every click meant for the page underneath, so the bottom of a Web artifact could not be
  clicked. Only the island, the Send pill and the tray chips take a click now.
- **A claude.ai artifact loads in a Web artifact.** Its sandbox frame reached claude.ai as a top-level page,
  so claude.ai sent it back to itself and showed Couldn't load artifact. A frame a site makes inside its
  page now reaches the site as a frame, while the Web artifact's own page still reads as a browser tab.
- **Continue with Google works in a Web artifact.** Google's sign-in popup was told the proxy's address as
  the site's origin and answered Error 400, and its answer could not have reached the page anyway. A
  page's own address in a request now reaches the site as the site's real one, and the popup and the page
  that opened it hear each other at the addresses they expect.
- **A Web entry's domain stays on one line in the Artifacts list.** A long one wrapped under its icon and
  now truncates.
- **Sidecar stops flooding `/api/why`.** Every five-second poll asked for the why of every listed
  conversation, close to 300 requests a tick, for a tab rail nothing renders anymore, so the poll and
  the screen's gate and ground rule counts it fed are gone.
- **The five-second poll asks for live conversations only.** It fetched every conversation on disk, about
  330 KB and 170ms of server work a tick with three hundred of them, and now asks for the running ones,
  the jobs and the one on screen, about 28 KB in 16ms, while the full list loads once with the page.
- **Gmail and the Google Store open from google.com.** The proxy sent each request marked as a framed
  page with Sidecar as its referrer, which Google's sign-in answers with a 401, and a form posted to
  the site's own or another of its hosts, such as the consent page's, left the proxy for a 403. Requests
  now go out as a browser tab's, forms and redirects stay on the proxy, a link clicked inside a site opens
  where it points, and all of a remote site's hosts share one cookie jar. A remote entry opened before
  this starts with fresh cookies once, because its proxy origin is now named after its site.
- **Google's cookie consent sticks.** A site's calls to its other hosts, such as consent.google.com, go
  through its proxy, so the cookies they set land where the site reads them.
- **A live page shows as soon as it is parsed.** Sidecar held a site behind its full load, which on
  Storybook meant its own slow preview, and the loading line now sits centred instead of over the page.
- **Switching faces keeps a live page loaded.** Artifacts stays mounted behind Files, Review and History
  once opened, so a site comes back with its scroll and sign-in as you left it, and its F, ⌘R and Esc
  stay quiet while another face is up.
- **Switching apps no longer sends Sidecar to Listening.** While another app activates, Terminal
  reports a hidden tabless window, or another of its windows, as the front one for a moment, and a read
  landing there left the conversation. The read now skips hidden windows, and a front tab change counts
  only once it still holds 300ms later.
- **Listening opens the conversation it offers to resume.** Pointing Sidecar at the last
  conversation, from Terminal, `/sidecar` or typing, left the page on Listening, because it took that
  conversation for the one already on screen. Now it opens it like any other.
- **Edit on an artifact block and Ask AI on a note run through Claude Code.** They called the Anthropic
  API and failed without `ANTHROPIC_API_KEY` in Sidecar's environment, then fell back to Gemini
  through `agy`. Now both are `claude -p` on your own login, Haiku first and Sonnet when Haiku hands
  the instruction over, so nothing outside Claude Code needs setting up. When neither answers, the toast
  says why, such as not being logged in or Claude Code not being installed.
- **Fenced code shows in answers, turns and notes.** Every fenced block rendered as an empty box,
  because the highlighter read the fence's text as a string while Vue holds it as an array.
- **Artifacts and Files open what this conversation picked, not the last page opened anywhere.** Each
  conversation keeps its own pick, so switching to one that never made a page opens its own first page
  or nothing. Before, the page last opened in any conversation stayed open in every other one.
- **A restarted Sidecar opens a conversation only when one is in front in Terminal.** When the server
  goes down the page now leaves for Listening and shows Reconnecting there, so once the server is back
  it opens whatever conversation is in front and otherwise stays on Listening. Before, the page waited
  under the Reconnecting cover and came back on the conversation it was showing.
- **Notes beside an artifact push its content, not the page.** The page keeps its full width and its own
  background runs under the notes column, while its content reflows clear of the notes. Before, the
  whole page narrowed and the notes sat on Sidecar's background beside it.
- **`artifact review` and `artifact kit` no longer list a page as the conversation's own.** Refreshing
  the layer or the kit is upkeep, so a conversation that refreshes many pages no longer shows them all
  in its Artifacts face. `artifact new` and `artifact stamp` still record the pages a conversation builds.
- **Review shows the folder its files share, so files from one folder get a tree too.** The shared
  folder used to be left off the top, which made a review of files from a single folder a flat list.
  The switcher now reads Review, Files, History.
- **A Claude Code started without node on PATH no longer turns every hook off.** The hooks, `bin/mode`,
  `bin/artifact` and `bin/sidecar` use the node on PATH first and otherwise the one `install.sh` now
  records in `~/.claude/mode/node`, so run `./install.sh` once after updating.
- **A pipeline step reads what the call printed, not only how it exited.** A suite piped into `tail`
  that went red counts as red, one that could not load its tests counts as nothing, a `git commit` that
  had nothing to commit is not a commit, and `git -C <dir> commit`, `node --test`, mocha and python test
  files are recognised. `/approve` now passes an `@approve` step, which nothing recorded before.
- **Buttons at the bottom of Review, Files and History clear the floating Board and Send pills.**
  Undo, Redo and Reject all sat under the glass once the islands began floating
  over the faces.
- **The server banner follows every poll.** It used to show only when the first load failed and then
  stay; now it appears when the server stops answering, says it is retrying, and clears with
  everything reloaded once the server answers.
- **The tray copy says what happens.** Toasts and threads promised a note "sends with your next
  turn", but only Send notes sends it, and they now say so. The thread's queued resolve reads "Ask
  Claude to resolve".
- **A comment already sent to Claude never rides the next send.** It used to stay in the tray after
  sending and go out again with every later note; now it is marked sent, keeps its pin on the page,
  and leaves the count and the handover. Answering a comment's thread queues the answer on its own,
  so Send notes comes up for it.
- **Line notes from Review reach Claude with their file and lines.** The tray's handover only carried
  the quoted text before.
- **An artifact fetch that resolves late no longer replaces the one picked after it.**
- **The version store keeps what a turn writes after the store last looked.** A build in the middle
  of a turn counted that turn as done, so its later writes never reached History; each build now
  writes the last turn it saw again, which adds versions only for what changed since.
- **A `.gitignore` the conversation wrote no longer hides its other files from the version store.**
  The store mirrors every touched file into its own git repository, the ignore file included, so a
  rule like `/projects/*` dropped whole folders from History. The store now adds past ignore rules.
- **A conversation that has written nothing no longer breaks the version store.** Its first build
  read the log of a repository with no commit and failed.
- **History's panes scroll instead of squeezing.** Each pane is a flex column, so a turn whose files
  overflowed shrank every card to fit; the cards now keep their height and the pane scrolls.
- **`board-check` no longer points at an X/Y/Z read that may not be there.** Its message said the board
  goes up straight after the read, which only happens while the `xyz` style is held. It now says the
  board goes up before the first action.
- **The artifact prose register points at the live `prose` rule.** It named `~/.claude/rules/prose.md`,
  a path that stopped existing when the rule moved into this plugin.
- **The chat panel no longer replays a flash of "thinking" on reload.** A page load replayed a
  finished exchange through the same timers a live stream uses, so a reload showed the mascot land on
  the answer, flip back to "thinking" for a couple of seconds, then show the answer again at a
  different width. The composable now settles a dangling turn immediately when the session is not
  busy, so a reload renders the final state once.
- **The mascot's reserved space no longer collapses when it teleports.** Its perch in the transcript
  was mounted only while a beat was active, so settling could tear down the whole row — including the
  answer's layout — for the ~2s hand-over animation. The perch is now a permanent sibling of the
  swapped text; only the mascot's own opacity toggles.
- **The transcript panel is shorter by default.** Its cap only ever grew with the conversation; the
  ambient single-turn preview now caps well below the full-history view, which still gets the old
  room when expanded.
- **The panel's open/closed state survives navigating between the conversation, the artifact page and
  history.** It lived in a local ref that reset to the same state on every page mount, so switching
  views always landed back on the same view regardless of what was open before. It is now shared
  state, defaulting to minimized.
- **History's default view now shows what a turn actually changed.** Selecting the latest turn
  compared its own result against itself, so "vs head" always read as unchanged even when the turn
  wrote real content; it now diffs from just before that turn's edit. A past version of a `.md` that
  already existed renders that diff too, instead of the whole document — a `.md` a turn created still
  shows the full page, since there is nothing to diff against. The rendered changes, in History and on
  the artifact page alike, now sit in the same capped, scrollable height as the chat transcript instead
  of growing without limit. A file whose baseline had to be reconstructed from git no longer shows every
  turn after its first as a full deletion: the reconstructed content only patched that first turn, so a
  later edit folded from nothing and the store read it as removing the whole file. Every turn for such a
  file now replays the full chain from that same baseline.
- **Picking a block on an open artifact opens the composer again.** The app disarmed comment mode on
  every window blur, so a held C could not leave the page swallowing clicks, but clicking into the
  artifact frame moves focus into it and blurs the app window too. The mousedown on a block turned the
  mode off and the click that followed found nothing armed. Focus entering the frame no longer counts
  as leaving the app, and a hold of C that began in the app window now ends when C comes up inside the
  frame.
- **Comment mode has something to pick in the chat and in a diff.** Arming it and clicking the reply in
  the dock, the narration of a running turn, or a changed file in History did nothing at all: only the
  board rows, the mode and style chips, the pipeline strip, canvas cards and blocks inside an artifact
  carried a target, so most of the screen ignored the click without saying so. The settled answer and
  the live beat now describe themselves the way an expanded turn already did, and a file in History's
  Changes pane picks as a whole, with its path and its churn in what Claude gets told.
- **A home canvas card no longer spills past its own box.** The card slot forced a fixed height that
  ignored its content, so a card with many badges or artifact chips overflowed onto the row below;
  the slot now grows with the card the way the canvas primitive already does for every other item.
  A card with no saved spot on first load could still land close enough to overlap its neighbour once
  it grew past that guess; the unplaced ones now settle the same way "Tidy up" packs a selection, by
  their real measured height.

## 0.16.0

### Added

- **`namespace-guard`, a fourth style guard on `Write|Edit`.** It reads the whole file after the
  edit and flags what the domain-namespace rule bans: two or more exports sharing a prefix
  (`googleLogin` beside `googleSignout`, which want to be `Google.login()`), and `export *`, which
  turns a curated index into a firehose. Verb prefixes such as `format` and `create`, and the
  `use` of a composable, are exempt because they name an action rather than a domain.

## 0.15.1

### Fixed

- **`--insert-chips` no longer appends to the interpreter.** A status line of
  `node /path/to/index.ts` has two files on the command: the Node binary, then the
  script. The installer took the first file that existed, so it wrote a shell block
  onto `node` itself and SIGKILL'd every new Node 24/26 process on that path. It now
  skips interpreters, and it refuses to edit a file that is not a shell script.

## 0.15.0

The plugin stops pointing at things it does not carry. The skills its contracts name now ship with
it, and the catalogue is smaller and sharper than it was.

### Added

- **Four skills ship with the plugin**, namespaced `mode:<name>`, with a bare `/<name>` command each
  written by the installer. `create-artifact` builds one self-contained HTML page in a named design
  system. `edge-induction` generates an edge-case checklist from a problem's structure. `design`
  carries interface craft. `showpiece-prompt` writes one-shot generative prompts. Until now the
  contracts named these and hoped the setup happened to have them.
- **The artifact CLI, `bin/artifact`**, beside `bin/mode`: slug resolution, the metadata stamp, and
  the comment round trip that lets a page be reviewed and the threads answered from the terminal.
- **`artifact ds`**, which resolves a design system through the shipped packs first and
  `~/.claude/mode/design-systems/` second, so a pack you write beats one that ships.
- **`rules/code-style.md`**, the rule the null guard already enforced, now shipping beside it.
- **`goal` mode.** Implement, verify through a channel that could disagree, then hand the diff to a
  fresh subagent to audit against the project's own bar. Any finding restarts the loop, and it ends
  only after two consecutive clean rounds.
- **`config.json` grows two keys.** `user` names the person a review comment is from, and `delivery`
  maps a path fragment to the receipt a delivery in that tree owes. Both ship absent.
- **The installer links the shipped rules into your own rules directory**, and creates
  `~/.claude/mode/design-systems/`. A path-scoped rule is not a plugin component, so Claude Code
  reads one only from there; without the link `rules/code-style.md` would ship and never load. An
  entry you wrote yourself is left alone.

### Changed

- **`prove` is gone, folded into `goal`.** Naming the channel, recording a baseline, and breaking the
  thing once to check the channel notices are all steps of the new mode, and `ic` already carried the
  discipline for smaller work.
- **`maintainer` is gone, folded into `ship`.** One style slot meant the two could never be held
  together, yet a change that goes out wants both. `ship` now carries what travels with the change,
  the blast radius, and the restraint on bumping a dependency.
- **`enter-when` phrases that misfired on ordinary asks are dropped**: `why is` and `why does` from
  `debug`, `end to end` and bare `regression` and `qa` from `tester`, bare `explore` and `think
about` from `studio`, and `make it work` from `fast`.
- **The delivery bar is read from config rather than compiled in.** It used to name one person's
  repositories.
- **`artifact open` uses `xdg-open` off macOS.**

### Fixed

- The guide embedded two diagrams for contracts that no longer exist, and the axes diagram still drew
  a grid of sixty-three combinations. Both now match the catalogue.

## 0.14.0

A contract can now outlive the conversation, refuse an edit, and explain itself.

### Added

- **Pins: a slot filled by the directory rather than by the conversation.** Both slots still die
  with the session, which is right for a contract set for one piece of work and wrong for the answer
  that never changes. `mode <axis> pin <name>` writes that answer against a directory, and every
  later conversation started inside it adopts it. Two layers resolve, mirroring the contract folders:
  `~/.claude/mode/pins.tsv` is personal to the machine, and a `.mode` file committed at any directory
  is shared with everybody who clones the repo, carrying `mode:` and `style:` lines a person
  hand-writes. Lookup walks up from the working directory and takes the first answer, so the deepest
  file wins and one package in a monorepo can differ from the repo around it; within one directory
  the personal layer beats the shared, because a machine outranks somebody else's default.
  `mode pins` prints what a fresh conversation here would begin in and which file decided each slot.
- **Three restraints that keep a pin a default rather than an override.** An axis anybody has already
  spoken for is never adopted into, and `off` counts as speaking for it, so `/mode off` in a pinned
  directory is not undone by the next message. Adoption runs once per axis per conversation, so a
  switch made after it is never reverted. A name this machine has no contract for is stepped over in
  silence and does not take the rest of its file down with it, so a repo pinning somebody else's
  private contract costs a stranger nothing. `mode <axis> pin off` writes a personal no that masks a
  shared file without editing the repo, and `--forget` drops the row so the shared one shows again.
- **A third source mark on the chip.** `=maintainer` says the directory pinned it, against
  `~maintainer` for the chooser and a bare name for one that was typed. Nobody should be held to a
  contract they cannot see they did not pick, which was already true of the chooser and is now true
  of a repo.
- **`no-code-without-red`, the hook `tdd` shipped without.** The contract carried a section titled
  "Nothing enforces this", naming the gate that was cut from v1. It exists now: a PreToolUse guard
  that refuses an edit to an implementation file while no watched failure stands. It opens on a suite
  the recorder saw exit non-zero and shuts again on the pass that closes the lap, which is why the
  ledger had to become ordered: read as a set it says a failure happened forever. The flag is on the
  front matter rather than in the code, so any contract can arm it, and the guard carries no mode
  name. It judges narrowly on purpose: only a file whose extension carries behaviour, outside a test
  directory, whose name is not test shaped. The test itself, prose, config and fixtures are never
  refused, because a rule blocking those would block the only route to a red.
- **`/why`, the report that says what is actually steering the turn.** Everything here is either a
  chip too small to explain itself or text injected where nobody can read it, so the plugin had no
  way to answer its most obvious question. It prints what each slot holds and how it got there, where
  the pipeline stands, every gate the mode declares with whether it is open right now and what would
  open it, which ground rules have been injected and which are still waiting on a trigger, and
  whether the next prompt costs the whole contract or the four standing lines. Answered inside the
  hook like a switch, so it costs no tokens and returns immediately. `/why`, `/mode:why` and
  `/mode why` are one code path; `/why fix the parser` puts the report in front of Claude and then
  runs the turn.
- **`mode red` and `mode <axis> pin`, `pins`, `adopt`, `why` on the CLI**, so the guard, the hooks and
  a person all read the same state through the one tool that owns it.

### Changed

- **The done ledger is ordered.** `declared` was a set, which cannot answer a question about a pair
  that cancels out. It is built on an ordered read now, and nothing else about it moved.
- **The dispatch gate is no longer the only mechanism**, so the README's limitations, the guide's
  enforcement table and the manual's flag paragraph now say two rather than one, and name
  `no-implement` as the gap that remains: no hook can tell a two-line seam between finished domains
  from a domain somebody decided to build themselves.
- **`/why` joins `/mode`, `/style` and `/approve`** as a bare command the installer writes, since a
  plugin cannot register an un-namespaced name.

## 0.13.0

The pipeline stops being a drawing and becomes state.

### Added

- **`mode <axis> step`.** Every mode already declared a `steps:` pipeline, but only the status line's
  bash ever read it, so the position was something a renderer derived and nothing else could see.
  `bin/mode` parses it now, reads the ledger, and answers where the pipeline stands: in prose for a
  turn to read, or as tab-separated rows for a renderer. The status line asks rather than parsing
  front matter itself, which is what stops the drawing and the injected text disagreeing.
- **The position is injected on every turn.** `announce` carries it under the standing reminder, in
  the same shape the rest of the plugin uses: the model is never remembering which step it is on,
  it gets told again each turn. The line names the step, what came before, what comes next, and the
  command that closes it.
- **`observe.py`, a PostToolUse hook that records what actually happened.** A step's `@event` suffix
  names the moment that closes it, and most of those moments are observable: asking the user closes
  a `@question` step, spawning an agent closes `@agent`, writing an artifact closes `@artifact`, a
  test run closes `@test` and a red one closes `@test-fail`, a commit closes `@commit`. Those advance
  with nobody remembering to say so. Steps with no event, four of `ic`'s seven, still need declaring,
  which is what the injected line asks for. Registered on `PostToolUseFailure` too, since that event
  is the only honest way to tell a passing suite from a failing one.

### Changed

- **A finished pipeline says so** rather than pointing at its last step forever.

## 0.12.0

Switching stops costing a turn.

### Added

- **A message that is only a switch ends in the hook.** `/mode debug`, `/mode:debug /style:edu` and
  `/mode off` now do the switch, print the chips back, and stop there. Claude Code's
  `UserPromptSubmit` hook can block a prompt, and a blocked prompt is never sent, so the turn costs
  no tokens and answers in roughly a quarter of a second instead of a request's worth of latency.
  This is what the mode commands were already reaching for: each one's body said "confirm the switch
  in one line", which is a whole model turn spent writing a sentence a script can print. The
  confirmation is the same chips the status line shows, with each held contract's summary under
  them, so what you read after switching matches what you look at while working. It closes on "Set.
  The status line catches up when the conversation continues." Claude Code redraws that line off the
  model's own reply and a turn ending in the hook never writes one, so the chips there are a switch
  behind until your next message. The line says the outcome and when the surface follows, which is
  what someone actually wants to know; `statusLine.refreshInterval` would redraw it on a timer, at a
  180 ms subprocess every interval in every open session, and is not worth that.
- **A bare `/mode` or `/style` answers with that axis's contracts.** Naming an axis with nothing
  after it is a question rather than a switch, and it is answered the way `/model` answers, by
  listing what you could pick. The slot is left untouched.

### Changed

- **The whole contract now lands on the first prompt that has a use for it.** It used to be spent on
  the turn you switched, which was usually a turn that did no work. A switch-only message leaves the
  announcement unspent, so the next real message is the one that carries the contract. Nothing
  changes for a message that switches and asks in the same breath.
- **A switch carrying real words still runs.** `/mode debug fix the parser` sets the slot and then
  goes to work, and so does a message with another plugin's command in it. The rule is whether a
  word is left over that only the model can answer, which is why an unrecognised word after the
  contract name is enough to keep the turn. `/mode:approve` is untouched and still runs a turn,
  since an approval exists to let work continue rather than to record a fact.

## 0.11.0

A ninth mode: the team, reached without a spec.

### Added

- **`swarm` mode.** Copilot's team with the spec and the approval removed, which leaves a gateway
  rather than a lead. It keeps a standing roster of owners, one per domain, held on the board so it
  survives the turn that built it, and routes each ask to whoever owns that domain. Nobody owning it
  means one gets hired, chartered by the files it takes, and there is no cap on how many. What
  replaces the approval gate is triage: an ask unclear on something that would change what gets
  built is refused in one line rather than guessed at, because with no spec there is nothing else
  standing between a wrong read and a fleet building the wrong thing. The register is close to
  silent, normally one or two lines a turn naming who got the work, and the file is explicit that
  terseness removes the narration and never the verification. One rule carries the whole design: a
  domain is a set of files no other owner writes to, which is what stops a swarm degrading into one
  agent per file. Sky chip, `no-implement` declared, no dispatch gate.
- **A ninth chip colour, `sky`.** The eight modes already held all eight colours, and no two
  contracts on one axis may share one, so a ninth mode needed a ninth name. ANSI 94, bright blue,
  distinct from `blue` on both light and dark terminals. The manual now says out loud that the modes
  have taken the whole palette again, so a tenth mode means a tenth colour.

### Changed

- **The manual's "Adding a thirteenth contract" heading loses its count.** It had already drifted by
  three, since nothing recomputes a number written into a heading. It is "Adding another contract"
  now, and the numbers that remain are the ones a reader would notice going wrong.

## 0.10.0

A seventh style, and the deliverable stops being implicit.

### Added

- **`creative` style.** The failure it exists to stop is the average answer: the first plausible
  approach, competently built, that nobody would have missed. It widens the search before anything
  gets built, asks for several genuinely different options rather than one and its variations,
  spends the boldness in one place and names what that risk cost, and keeps the rejected idea
  visible with its reason. One boundary is absolute: creativity lives in the approach and never in
  the facts, so the grounding rules bind exactly as hard here as anywhere. Pink chip, paired with
  `ic` in the colour map, since the everyday all-rounder with the imagination turned up is a pair
  that means something.
- **`deliverable` ground rule.** What lands was previously welded into each mode, which is why
  there was no way to ask for one mode's rigour with a different output. The rule names the four
  forms, chat, artifact, merge request and MVP, requires the form to be stated before it is
  produced, and routes each one: an artifact always goes through the `create-artifact` skill, a
  merge request follows the outbound-writing rules, an MVP is code that was run once for real.
  Several at once is ordinary. Whatever the form, grounding, sources, prose and scope still bind.

### Known limits

- The deliverable is routed but not pinnable: there is no slot holding it for a whole session, so
  a mode whose exit depends on its own output keeps that dependency. Whether it becomes a third
  slot, or a `delivers:` key each mode declares, is open.

## 0.9.0

The artifact rule becomes a contract about interactivity.

### Changed

- **An artifact is operated, not read.** The `artifact` ground rule grew from a theming note into
  the full contract, folding in the method from a vendor artifact skill and two of our own best
  pages. It now fixes what the reader must be able to _do_ per subject: reproduce the bug, switch
  the mockup variants, run the backend scenario, explore the real rows. Two tests decide whether it
  shipped: strip every control and see whether the page still says the same thing, then ask whether
  a reader can reach a conclusion nobody wrote into it.
- **Sources are links, not labels.** Every load-bearing claim carries a clickable receipt that
  resolves outside the page, to a repository permalink pinned at the line, an observability query
  already filtered, the ticket or the pipeline. Monospace `file:line` text is not a source.
- **No tab bars, and every visual is data-driven.** A wall of text behind five tabs is five walls
  with a nav in front, so the shape is a hero and scroll chapters, each carrying a figure the
  reader operates. Scenes are rendered from exported records rather than invented shapes.
- **Light stays the default, explicitly.** The rule now says so against any vendor convention that
  defaults to a dark showcase, and adds the standing bar against wearing another organisation's
  brand on work that is not theirs: take the method, run it on the design system the work belongs
  to.
- **Verification splits behaviour from taste.** Proving the controls work is required and is done
  headlessly; judging how it looks stays the user's, so no browser is driven for appearance.

## 0.8.2

### Fixed

- **Two commands in one prompt both land.** `/mode:debug /style:edu` set only the mode: the whole
  prompt was read as a single command, so the second command became an argument of the first,
  failed the name lookup, and was dropped in silence. The parser now splits a prompt into command
  chunks and obeys each, in any order, while a single command with words after it (`/mode ic fix`)
  is still one command. Another plugin's command sitting between two of ours is skipped rather
  than swallowing what follows.

## 0.8.1

### Fixed

- **A slash command led by `<command-message>` now switches the slot.** A real invocation reaches
  the hook as tags in no fixed order, and a plugin command leads with `<command-message>`, so the
  parser, which anchored on `<command-name>` first, saw nothing and left the slot unchanged. This
  is why `/mode:tester` silently did not switch while a differently-shaped `/style:edu` did. The
  parser now finds the command name in either tag, in either order. Restart or a new conversation
  is needed, since a running session cached the old hook.

## 0.8.0

The plugin becomes the whole system.

### Added

- **The guards.** Eleven enforcement hooks move into `hooks/guards/`: the board fences (category,
  keep, deliver, check, done), the prose fence, the comment, null and shell-write guards, the
  memory guard, and an X/Y/Z read fence that stands only while the `xyz` style is held. One switch
  disarms them all, `"guards": "off"` in `~/.claude/mode/config.json`, with absent meaning armed.
  Their messages cite the rule they enforce rather than a file on one person's machine.
- **Scoped ground rules.** A rules file may carry a `when:` pattern; it stays out of the first
  prompt and injects once on the first prompt that matches. The new `artifact` rule ships this
  way, delivering the HTML theming contract the first time a page is asked for.
- **Every mode draws its shape.** Each contract now carries a mermaid diagram of its own
  procedure, readable in the file and rendered wherever the repo is browsed.

### Changed

- **`ic` is the flagship default.** Rewritten from a thin sketch into the all-rounder contract:
  one senior contributor runs the whole loop, read, ground, build, verify, deliver, borrowing each
  specialist discipline without its ceremony, asking only the forks whose wrong guess wastes the
  task, and offering a team mode when independent domains pile up.
- **Contracts are isolated.** No mode or style names another. Each file stands alone, and
  cross-catalogue comparisons live only in the README and the manual.
- **Nobody's name.** The identity config, `mode init`, the installer's name prompt and the
  `{{USER}}` machinery are gone: contracts say "the user", and Claude already knows who that is. A
  legacy token in a user-authored contract is still substituted for compatibility.

## 0.7.0

The ground rules.

### Added

- **A third kind of file: ground rules.** `skills/mode/rules/*.md`, layered under
  `~/.claude/mode/rules/` the way contracts are. Their bodies are injected whole on the first
  prompt of every conversation, ahead of any contract, and never repeated; a resume or a compact
  re-arms them, since either drops the injected block. No slot, no chip, no palette entry: they
  are always on. A user file sharing a shipped stem replaces that rule, and an empty body silences
  it. Five ship, extracted from a working setup: an evidence bar, scope discipline, a live task
  board, collaboration defaults, and a prose register. The point is economics: a rule in a
  CLAUDE.md is paid for on every request of every session, and a ground rule costs one injection
  per conversation.
- **`mode rules`**, the command behind it. It prints once per session and exits 1 ever after,
  refuses to print at all without a session to remember by, and is re-armed by the same
  `clear --announced` the resume hook already runs.
- The installer creates the user rules directory beside modes and styles.

## 0.6.0

A sixth style.

### Added

- **`xyz` style.** Every substantive reply opens with a three-line read before any work happens:
  X what was typed, Y what was actually meant, inferred from the repo and the conversation rather
  than asked, and Z the adjacent work those two force into existence. A Z inside the topic that the
  user would ask for anyway gets done in the same turn and reported; examples are treated as
  illustration to complete, never as the spec; open questions are resolved by lookups instead of
  being handed back. Red chip, paired with `autopilot` in the colour map, since being away makes
  the read the only interpretation pass the work gets.

## 0.5.0

The clean palette, and an eighth mode.

### Added

- **`ic` mode.** Copilot with the spec step removed: the same shared intake, then Claude builds it
  himself. No spec artifact, no approval gate, no team; a real fork is asked as it appears, and the
  board is the record. A read-only search agent is fine, but the moment an agent writes code the
  contract says to offer copilot instead. It takes the new `pink` chip colour, since the eight
  modes outgrew the seven-colour set.

### Changed

- **The palette holds three shapes and nothing else: `mode`, `mode:<mode>` and `style:<style>`.**
  The skill that sat in the palette as `mode:mode` is `MANUAL.md` now, deliberately unregistered,
  and the init skill is `INIT.md` for the same reason. `/mode`, `/style` and `/approve` are small
  files the installer writes into the user commands directory, because a plugin cannot register an
  un-namespaced command. The style shortcuts moved out of the plugin too: inside it they arrived as
  `/mode:style:<name>`, so `mode sync` now writes `style:<name>.md` beside the bare files and they
  arrive as `/style:<name>`. Always-on token cost fell from about 556 to about 154 per session.
- **`ship` stands alone and carries the whole standard.** Every reference to the fast style is
  gone, and the contract now spells out the rules it holds work to: comments that say why or
  nothing, names that mean something, grouping by domain, explicit types on the exported surface,
  reuse before building, splitting a touched file that outgrew itself, tests where the risk is
  real, and one-line commits by logical group. Written out in full because an install has none of
  the private rule files the old summary leaned on.
- **The first name per axis wins.** `/mode tdd debug` holds `tdd`, and `/mode tdd tdd maintainer`
  fills each slot once. Names can arrive in any order, and a duplicate is noise rather than an
  overwrite.
- **The status line gets one chip per axis.** `mode chips` always prints two entries, `🎚` for the
  mode and `💬` for the style, with `off` in an empty slot, so the segment never vanishes and the
  spacing never jumps. The host line embeds the output raw and adds nothing.
- **The installer writes the bare commands by default** and refreshes only files carrying its own
  marker, then runs `mode sync` so a fresh install gets the per-style shortcuts immediately.

### Fixed

- **The stale-shortcut sweep is sentinel-gated.** Sync deletes only a file carrying its generated
  sentence, so a hand-written command sitting in the same folder can never be swept.

## 0.4.0

The ship and fast split.

### Changed

- **`ship` no longer means hurry.** It is the quality-shipping contract now: shipped code is code
  somebody maintains, so the style optimises for the next developer. Readability, real names,
  grouping by domain, explicit types on the exported surface, and refactoring a touched file that
  has outgrown itself. Its centre is an inner compass: a repo's habits are followed when they
  amount to a standard, and where they do not, our standard applies instead of mirroring the mess.
- **`fast` carries the economy `ship` used to.** Make it work, prove it ran, polish nothing:
  no tests, no comments, no naming care, no reuse, no weighing of dependencies. The reply rules it
  already had stay, and so do the floors, since ugly is allowed and wrong is not, and speed is
  never bought from data loss, secrets or irreversibility.
- **The trigger phrases moved with the meaning.** `just ship`, `hotfix`, `quick and dirty` and
  `make it work` now select `fast`; `ship this`, `ship it`, `get it out` and `ready to ship`
  select `ship`. A message carrying both, like "just ship it", is ambiguous on purpose and
  selects nothing.

## 0.3.0

The command palette.

### Added

- **A shortcut per contract.** Type `/mode:` and every contract is listed, rather than typing
  `/mode ` and recalling what exists. A mode is its own name and a style carries its axis, so
  `/mode:tdd` and `/mode:style:ship`. The files are written by `mode sync` from the contract
  folders, so a new contract arrives with its shortcut already in place and a deleted one takes its
  shortcut with it.
- **The hook understands the colon spelling.** `/mode:tdd`, `/mode:style:ship` and `/mode:approve`
  previously matched nothing and switched nothing, so a shortcut would have autocompleted and then
  done nothing at all. One parser now covers the colon and spaced forms together.

### Fixed

- **Two components no longer answer to `mode`.** The skill and `commands/mode.md` both carried the
  name, which put two identical entries in the palette with nothing to tell them apart. The command
  is gone and the skill keeps the name.

### Known limits

- A style's command file has a colon in its filename, which Windows does not permit, so those five
  files will not check out there. Renaming them to `style-ship.md` gives `/mode:style-ship`.
- The twelve shortcuts add roughly 250 tokens to the always-on cost of every session, taking the
  plugin from about 300 to about 550.

## 0.2.0

Two new modes, and one change to how a slot is filled.

### Added

- **`prove` mode.** Nothing is claimed to work until a channel that can disagree with you says so.
  A channel is an HTTP response, a browser, a log line, a query, a test. Reading the code is not
  one, since it is the same mind that wrote the change. The lap is name the channel, take a
  baseline, make the change, prove it after, and once per behaviour break it on purpose to confirm
  the channel actually notices. It suspends the standing rule against driving a browser, because
  driving the thing is the whole contract, and it leaves taste alone: prove the button fires the
  request, never that the spacing looks right.
- **`tester` mode.** A QA sweep that reports a verdict and fixes nothing. Six phases, and the first
  four are the ones that get skipped: name the environment, make the preconditions true, enumerate
  the surface, then generate cases from its structure rather than from memory. Only then execute,
  for real, and report. It fixes nothing on purpose, because a repair mid-sweep changes what was
  being measured and leaves a report describing a system nobody ever ran.
- **`mode axis <name>`**, which answers which axis owns a contract name. It exists so the prompt
  hook can route a bare name without keeping its own copy of what exists.
- **`mode version`**, which prints what is in `plugin.json`. This is how you check that an update
  actually took.

### Changed

- **A bare name now goes to whichever axis owns it.** `/mode maintainer` reaches the style slot
  instead of failing quietly against the mode one, which previously looked like it had worked.
- **Both slots can be set in one command.** `/mode tdd maintainer` fills the mode and the style, in
  either order. Only `auto` and `off` stay tied to the command they were typed on, since neither
  names a contract.
- **Seven modes now take all seven colours**, so every style shares its chip colour with a mode.
  The pairs that share one are pairs whose combination already means something, so two chips in the
  same colour never read as an accident.

### Fixed

- **The `mode` skill is user-invocable again.** A skill named `mode` wins the `/mode` match over a
  command of the same name, so making the skill non-invocable removed the only working path to it:
  the match landed on the skill, which then refused.
- **The command bodies no longer reference the plugin root.** It only expands when Claude Code
  loads them as a real plugin, and is empty when they are loaded as project commands.
- **The bare `/style` alias carries `disable-model-invocation`.** Without it, accepting the aliases
  during install made `/style` model-invocable when the namespaced `/mode:style` is not.
- **The plugin-root pointer is read verbatim**, so an install path containing a space survives.
- **The `/style` command no longer claims it set a style.** Since a bare name routes by ownership,
  `/style tdd` fills the mode slot, and the command was telling the model to confirm the opposite.
  It now reads what is actually held. The alias the installer writes had the same wording.

## 0.1.0

The first cut. Two slots per conversation, one holding a mode and one holding a style, both
switched by a `UserPromptSubmit` hook before the model reads the message.

- Five modes: `autopilot`, `copilot`, `debug`, `studio`, `tdd`.
- Five styles: `edu`, `fast`, `maintainer`, `native`, `ship`.
- `auto` on either slot, choosing a contract from `enter-when` patterns matched at a word boundary,
  with a hand-set contract never overridden and an ambiguous message choosing nothing.
- One real gate: `copilot` refuses to spawn a team of agents until an approval is on record.
- Status line chips, emitted by `mode chips` rather than owned, so an existing line keeps whatever
  else it renders.
- `install.sh` and an interactive `init` skill, covering the identity config, the user contracts
  directory, the status line and the short command names.
