# Changelog

Versions are the number in `package.json`, which `.claude-plugin/plugin.json` carries too. That
number is not only bookkeeping: the plugin's copy names the directory a marketplace install unpacks
into, so bumping it is what makes an update land somewhere new rather than on top of the old copy.

This project is pre-1.0, so a minor bump carries new contracts and behaviour, and a patch bump
carries fixes. Nothing here is stable enough to promise otherwise yet.

## 0.442.0

### Added

- Read, fix and undo what an agent remembers, on a page beside its chat ([#307](../../pull/307))

## 0.441.0

### Added

- Pick how your Project Lead texts when you first meet them ([#305](../../pull/305))

## 0.440.0

### Added

- Code is coloured with VS Code's grammars in chats, files, diffs and documents ([#304](../../pull/304))

## 0.439.1

### Fixed

- Leaving a file before it has loaded no longer leaves an error behind ([#303](../../pull/303))

## 0.439.0

### Added

- A builder starts each new job in an empty chat and keeps its name and memory, with its earlier jobs above a line ([#301](../../pull/301))
- A lead keeps what was chosen and promised when its chat is compacted, and the next lead in its seat starts with the choices ([#298](../../pull/298))

## 0.438.0

### Added

- Agents see two short examples of how people write to each other beside what you write ([#293](../../pull/293))

## 0.437.0

### Added

- ⌘K on selected lines says what to change and shows the new lines in place ([#299](../../pull/299))
- A commit can take only some lines of a file, picked beside the code ([#297](../../pull/297))
- Every branch opens in a worktree of its own, and a push, merge or delete shows what it will do first ([#296](../../pull/296))
- Point at a line in Code to see who wrote it, and press to open that commit ([#292](../../pull/292))

## 0.436.0

### Added

- Code shows every branch, commit and file of a project, and you commit, push and merge there ([#291](../../pull/291))
- Every commit shows the agent that made it, also after a rebase or a squash merge ([#286](../../pull/286))
- Sidecar refuses an agent's edit in your own folder and sends it to its own worktree ([#300](../../pull/300))

## 0.435.1

### Fixed

- A finished agent that fell asleep by itself can be confirmed without waking it ([#280](../../pull/280))

## 0.435.0

### Added

- An agent that fell asleep by itself stays in sight until you read it ([#276](../../pull/276))

## 0.434.0

### Added

- An agent quiet for 50 minutes goes to sleep by itself and wakes on the next message, and a long one compacts first ([#275](../../pull/275))

## 0.433.0

### Added

- Every agent has a personality form, a domain sounds like its lead, and you can ask for more or less savage ([#295](../../pull/295))

### Fixed

- Nobody below a Project Lead can write to Chief of Staff unasked, and nobody tells their lead what to do ([#294](../../pull/294))

## 0.432.2

### Changed

- Drawing Sidecar while agents work takes under a third of the processor it did, and their dots beat together ([#279](../../pull/279))

## 0.432.1

### Fixed

- A rewind leaves nothing of the removed turns in the chat ([#277](../../pull/277))

## 0.432.0

### Added

- A file of nearly any language or tool has its own icon, also in the middle of a sentence ([#288](../../pull/288))

## 0.431.0

### Added

- Agents react, text one short thought at a time and show what they feel ([#289](../../pull/289))

## 0.430.1

### Changed

- Notebooks are gone, and an `.ipynb` opens in Files as plain text ([#290](../../pull/290))

## 0.430.0

### Added

- QA is gone, so the team that builds a ticket tests it and it comes straight to you ([#284](../../pull/284))
- Agents text you the way you text them, casual, direct and open about what they didn't try ([#283](../../pull/283))
- Every role's prompt is shorter, in plain words, and says each thing once ([#282](../../pull/282))

## 0.429.0

### Added

- Links, PRs, issues and files in a message have their own icon and colour ([#287](../../pull/287))

## 0.428.0

### Added

- A message is one bubble with all it brings, and you see how long the agent has been working ([#281](../../pull/281))
- Ask a Project Lead what something is, and it explains it in words you know ([#278](../../pull/278))

## 0.427.0

### Added

- A Mac notification asks the question, takes your answer and opens Sidecar at the message ([#258](../../pull/258))

## 0.426.0

### Added

- A face moves when its agent starts, needs you, fails or is done, then rests ([#274](../../pull/274))

## 0.425.0

### Added

- The second time you correct the same thing, in words or by hand, an agent asks once whether to make it a rule ([#273](../../pull/273))

## 0.424.5

### Fixed

- A button shows all of the command it runs and the words it sends as you, and a drawing asks before it sends any ([#269](../../pull/269))

## 0.424.4

### Fixed

- `sidecar uninstall` in a test copy removes only the copy, and leaves the installed app alone ([#272](../../pull/272))

## 0.424.3

### Fixed

- A test copy of Sidecar asks for no fingerprint and leaves the installed server alone ([#271](../../pull/271))
- A message to an agent's key or name reaches that agent, whatever another one's title quotes ([#270](../../pull/270))

## 0.424.2

### Fixed

- What a command you ran printed no longer counts as your words ([#268](../../pull/268))
- After you sign in again, an agent goes on with what failed and not with an older message of yours ([#266](../../pull/266))

## 0.424.1

### Fixed

- What one account used no longer lands on another account's curve after you switch ([#267](../../pull/267))

## 0.424.0

### Added

- What your agents use is kept hour by hour, so you can look back by day, week, project, agent and model ([#260](../../pull/260))

### Changed

- Sidecar takes about 100 MB less, and no longer jumps past 1 GB, because the search model runs only while you search ([#265](../../pull/265))
- A long chat opens with about a third less memory, because Sidecar reads only what is new in it ([#263](../../pull/263))

## 0.423.0

### Added

- Trust a project's folder with one press in Sidecar, in place of running `claude` there in a terminal ([#264](../../pull/264))

## 0.422.0

### Added

- A small change goes straight to one builder, and the full checks run once, before the push ([#259](../../pull/259))

## 0.421.2

### Fixed

- What a button's command printed no longer reaches an agent as your words ([#261](../../pull/261))

## 0.421.1

### Fixed

- The chat scrolls on when your pointer is on an open step ([#262](../../pull/262))

## 0.421.0

### Added

- Memory in Settings keeps the agents that take the most on top while it is open ([#257](../../pull/257))

## 0.420.0

### Added

- A lead holds less: no tools it never uses, one short line per skill, and a long guide only when its work needs it ([#256](../../pull/256))

## 0.419.0

### Added

- A lead's summary after compacting keeps only what is still open, your limits and what it promised ([#255](../../pull/255))

## 0.418.0

### Added

- The curve of every limit is kept once it ends, so your past weeks can be shown later ([#252](../../pull/252))

### Fixed

- A yes you press on a card while an agent works now lets it do what you allowed ([#254](../../pull/254))
- An agent asked by another answers that agent, and its chat no longer shows you the answer ([#253](../../pull/253))
- Handing a ticket over from a card works from the backlog, shows who gets it, says why it was refused, and wakes a lead who sleeps ([#251](../../pull/251))

## 0.417.1

### Fixed

- The curve of each limit keeps its shape for the whole window, instead of starting again at every rounded figure ([#250](../../pull/250))

## 0.417.0

### Added

- An agent that names another shows you its tag, and its name where no tag can be drawn ([#249](../../pull/249))

## 0.416.0

### Added

- A ticket shows the face and name of who builds it ([#248](../../pull/248))

## 0.415.2

### Fixed

- A command that failed while printing auto mode's denial words is no longer taken for a stopped call ([#247](../../pull/247))
- A test copy of Sidecar shows no notification on your Mac, and logs its words instead ([#246](../../pull/246))

## 0.415.1

### Fixed

- The app you download carries no folder path of the Mac that built it, and QA reads your project's own logs ([#241](../../pull/241))

## 0.415.0

### Added

- `@` imports in a `CLAUDE.md` reach every agent of the project ([#244](../../pull/244))
- Agents ask what you mean when it's unclear, and draw a few ways before they fix a look ([#240](../../pull/240))

## 0.414.0

### Added

- Memory in Settings shows how much of the Mac Sidecar takes and each agent's share, and Chief of Staff can tell you too ([#245](../../pull/245))

## 0.413.0

### Added

- `sidecar brief` and `sidecar domain list` say who leads each domain and team ([#239](../../pull/239))

## 0.412.0

### Added

- Run is green and Stop is red on a run's tab, and on the draft of a commit message ([#243](../../pull/243))

### Fixed

- "Ask Sprout about it" lines up with the answers, and Sprout sits in its middle ([#242](../../pull/242))

## 0.411.0

### Added

- A search for Sidecar in Activity Monitor finds its helpers and its server too ([#238](../../pull/238))

## 0.410.0

### Added

- Every agent gets the `CLAUDE.md` of each folder above its project, once ([#233](../../pull/233))

## 0.409.4

### Fixed

- Stop on a run is grey, Attach shows when the terminal holds a conversation, and buttons that can't be pressed look it ([#236](../../pull/236))
- The buttons on a Git hunk fit their line of code, and a preview's zoom level matches the buttons beside it ([#232](../../pull/232))

## 0.409.3

### Fixed

- What an agent does names who it is for, "Writing to Ted" and then "Wrote to Ted" ([#230](../../pull/230))

## 0.409.2

### Fixed

- Every command in a terminal lights up with its Ask button, also one that prints nothing, like `cd` or `mkdir` ([#228](../../pull/228))

## 0.409.1

### Fixed

- A time you give for an ask goes for every part of it ([#229](../../pull/229))

## 0.409.0

### Added

- A call you allowed reads by what it does, and opens to the whole command ([#227](../../pull/227))

## 0.408.0

### Added

- Merged is not done yet, so a lead waits until it is really out and then texts you ([#219](../../pull/219))
- Sidecar stays in the menu bar when you close its window, with what waits for you and what comes next, and ⌘Q asks first when a job is set up ([#210](../../pull/210))

## 0.407.0

### Added

- Agents start work by themselves, every Monday or when a check fails, and show what is coming up ([#207](../../pull/207))
- Hand any command in a terminal to the agent you're talking to, and get the answer to a `?` line as one card ([#225](../../pull/225))
- Answer what a command asks right in its bubble, so setup wizards, passwords and `vim` work in a chat ([#221](../../pull/221))
- Type `?` and what you want in a terminal, in any shell, and Claude writes the command and says how safe it is ([#212](../../pull/212))

## 0.406.0

### Added

- Once you took a lead's pick five times in a row, it offers to decide that kind of question alone ([#220](../../pull/220))
- A finished ticket shows about what it cost on its card ([#214](../../pull/214))
- A finished ticket says how many agents it took, for how long and at about what cost ([#211](../../pull/211))
- An agent can link its questions, so your answer to one closes the others ([#224](../../pull/224))
- Press a picture to answer, and ask Sprout about an agent's ideas ([#216](../../pull/216))
- Answers are buttons inside an agent's question, each with a line on what happens when you press it ([#215](../../pull/215))

## 0.405.1

### Fixed

- A picture sits in its sender's bubble, with the heart and reply beside it ([#223](../../pull/223))

## 0.405.0

### Added

- A ticket shows its tasks and its question on one live card, on the Board and on top of the chat ([#213](../../pull/213))
- An agent changes a question it asked you, or takes it back once it needs no answer ([#208](../../pull/208))

## 0.404.0

### Added

- An agent that advises against an idea says how little it tried it on ([#209](../../pull/209))

## 0.403.1

### Fixed

- Chrome sign-in asks for Chrome's files alone, not Full Disk Access, and goes on by itself ([#206](../../pull/206))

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

