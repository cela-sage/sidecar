<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/icons/sidecar.svg" />
    <source media="(prefers-color-scheme: light)" srcset="public/icons/sidecar-light.svg" />
    <img src="public/icons/sidecar-light.svg" alt="Sidecar" width="96" height="96" />
  </picture>
</p>

<h1 align="center">Sidecar</h1>

<p align="center"><strong>Claude Code agents that work as a team.</strong></p>

<p align="center">Sidecar is the macOS app at <a href="https://sidecar.madong.me">sidecar.madong.me</a>, open source at <a href="https://github.com/cela-sage/sidecar">github.com/cela-sage/sidecar</a>, that runs many Claude Code agents as a team.</p>

<p align="center">
  <a href="https://github.com/cela-sage/sidecar/releases"><img alt="Release" src="https://img.shields.io/github/v/release/cela-sage/sidecar?include_prereleases&style=flat-square" /></a>
  <a href="LICENSE"><img alt="Licence: MIT" src="https://img.shields.io/badge/licence-MIT-blue?style=flat-square" /></a>
  <img alt="macOS on Apple silicon" src="https://img.shields.io/badge/macOS-Apple%20silicon-black?style=flat-square&logo=apple" />
  <a href="https://github.com/cela-sage/sidecar/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/cela-sage/sidecar?style=flat-square" /></a>
</p>

<p align="center">
  <a href="https://sidecar.madong.me/download"><img alt="Download for macOS" src="https://img.shields.io/badge/Download_for_macOS-7c3aed?style=for-the-badge&logo=apple&logoColor=white" height="44" /></a>
</p>

<p align="center">For macOS. Works with Claude Code.</p>

https://github.com/user-attachments/assets/bbd453e0-9fcc-4ecd-b2f9-c4ff4e22cc4f

## Quick start

You need an Apple silicon Mac and a Pro, Max, Ultra, Team or Enterprise plan for Claude Code, which Sidecar installs and signs in on the first open where the Mac has none.

1. **Download** the disk image from [sidecar.madong.me/download](https://sidecar.madong.me/download), open it and double-click Sidecar. The app has no Developer ID yet, so macOS refuses the first open.
2. **Open Anyway** in System Settings, Privacy & Security, at the very bottom, lets it through. macOS asks once more, and there it is Open Anyway again.
3. **Move in** when Sidecar asks, and it puts itself into Applications. The first launch does the install and opens the New project flow.
4. **Trust** each folder you add to a project, with the button on its row, because Claude Code starts no agent in a folder it does not trust. Trust lets the folder's own settings run commands on your Mac.

Every later launch checks the install and repairs what moved, and a newer version downloads by itself and asks before it restarts Sidecar. The full steps, and how to run it from a checkout, are in [docs/install.md](docs/install.md).

## Why

Ten Claude Code sessions are ten terminals, and every one of them asks you. Sidecar is a desktop app for macOS that runs many Claude Code agents at once. A lead splits the work, a team builds it, and they come to you for an answer or a sign-off and nothing else. What a lead can settle, it settles.

## How it works

<picture>
  <source media="(max-width: 600px)" srcset="docs/media/how-it-works-phone.svg" />
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/how-it-works-dark.svg" />
  <img src="docs/media/how-it-works-light.svg" alt="You send one text to the Project Lead, who hands it to a Domain Lead, who gives a ticket to a team. In the team's channel an Accountable Lead gives builders their tasks and gets them back done, with proof. The verified work comes back as a sign-off that waits for you, and a question for you goes from the Accountable Lead to the Project Lead." width="100%" />
</picture>

You text your project's lead, the agent that knows the whole project and wears the color of its logo.

1. **The Project Lead** answers what it can. It gives a small change, such as a fix or a button you described, straight to one builder and reads the proof itself. Once you say so, it hands the rest to the Domain Lead of the part it belongs to, such as Product or Marketing.
2. **The Domain Lead** files it as a ticket and gives it to a team.
3. **The team's Accountable Lead** builds it alone when one can. Otherwise it splits the ticket into tasks in the team's channel, builders take them, and the lead checks each one before it moves on.
4. **You** decide what is yours. Such a decision waits in the Project Lead's chat, and your answer wakes the agent and the work goes on.

When a job is long, such as a review of a PR, the Project Lead splits off a little one, Sprout, which does it in a thread of its own, sends the result and goes home. You can go on texting the lead meanwhile.

Over all your projects stands one Chief of Staff, for what belongs to none of them or to several. [Who is who](rules/roles.md) says what each role does, and every agent is given the same page.

Every agent is a real Claude Code conversation on your Mac, started with your own login, so you can open any of them and read every tool call.

## Features

### Folders in, a team of AI agents out

Pick your project's folders. Chief of Staff reads them and draws the project as domains and teams, each domain with a lead. Say what to change, pick how each lead texts, and they start.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/new-project-dark.png" />
  <img src="docs/media/new-project-light.png" alt="Chief of Staff shows three leads, for Product, Engineering and Marketing, with their teams under them" width="100%" />
</picture>

### Agents you text

Domains, their teams' channels and the agents in them sit in one sidebar, each agent with its own face and its last message. You text an agent, it texts you back, and it answers while it still works. The row under the prompt picks its model and holds the lines it changed, which you keep or undo.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/org-tree-dark.png" />
  <img src="docs/media/org-tree-light.png" alt="A chat with an agent, beside the sidebar of a project's domains, channels and agents" width="100%" />
</picture>

### Channels where the agents talk

Each team has a channel. Agents post what they found and built, mention each other with `@`, answer in threads and react with an emoji instead of a post.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/channel-dark.png" />
  <img src="docs/media/channel-light.png" alt="A team's channel with one post's thread open beside it" width="100%" />
</picture>

### A board that moves by itself

Every ask is a ticket. It moves to Doing when a lead takes it, to Needs you when it waits on you and to Done once you sign it off, so the board stays current without you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/board-dark.png" />
  <img src="docs/media/board-light.png" alt="The ticket board with its columns, Next, Doing, Needs you and Done" width="100%" />
</picture>

### Artifacts you comment on

Pages and documents the agents write open beside the chat or fill the window. Comment on any block and the note goes back to the agent that wrote it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/artifacts-dark.png" />
  <img src="docs/media/artifacts-light.png" alt="A page an agent wrote, with a comment beside one block and the agent's answer" width="100%" />
</picture>

### One list of what waits for you

Every question and every sign-off waits in one list in the Project Lead's chat, with its answers as buttons. With another app in front, a Mac notification tells you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/waits-for-you-dark.png" />
  <img src="docs/media/waits-for-you-light.png" alt="The Project Lead's chat with two rows waiting, a question answered with Yes or No and a ticket to sign off" width="100%" />
</picture>

### A terminal that takes plain words

Type `?` and what you want in Sidecar's terminal, such as `? what is using port 3000`, and Claude writes the command and says how safe it is:

- **One that only looks at things** runs by itself, but only when every program in it is also on Sidecar's own list of programs that just read.
- **One that changes something** waits in a card under your line with what it does. Enter runs it, and Tab puts it on your line so you can change it.
- **One that can't be taken back** never runs from the card, it only goes on your line.

Point at any command you ran and press Ask, and it waits in your message to the agent you're talking to, with what it printed. You only write the question.

It works in zsh, bash, fish and most other shells, and adds nothing to your shell's files. The bash that comes with macOS is too old for this, a newer one works.

Nothing is sent until you press Enter on a `?` line. Then Claude gets, through your own Claude Code login:

- your words
- the folder and branch you are in
- your projects' folders and run commands
- how you like to work
- the last commands you entered in that terminal

Keys and passwords in those commands are hidden by what they look like, so an unusual one can slip through.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/terminal-dark.png" />
  <img src="docs/media/terminal-light.png" alt="Sidecar's terminal, where one ask ran by itself and a dangerous one says in a card what it would throw away before it goes on the line" width="100%" />
</picture>

### One Chief of Staff for every project

⌘K brings Chief of Staff over whatever you are on. Ask it what needs you today, have it start a project, add a folder to one or change a setting, and it hands the work in a project to the lead of that project. Press ⌘K again and it has the whole window, with all your projects beside it and what waits in each.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/chief-of-staff-dark.png" />
  <img src="docs/media/chief-of-staff-light.png" alt="Chief of Staff over a project that stepped back, with its answer on what needs you today" width="100%" />
</picture>

## Compared with

|                          | Claude Code alone      | Conductor                     | firstmate                       | claude-squad                | Buzz                         | Sidecar                           |
| ------------------------ | ---------------------- | ----------------------------- | ------------------------------- | --------------------------- | ---------------------------- | --------------------------------- |
| Runs as                  | A terminal per session | A Mac app                     | Instructions your agent follows | A terminal app on tmux      | A desktop app and a server   | A Mac app                         |
| Agents                   | Claude Code            | Claude Code, Codex and more   | Claude Code, Codex and more     | Claude Code, Codex and more | Claude Code, Codex and more  | Claude Code                       |
| Who splits the work      | You                    | You, one workspace per task   | The first mate                  | You                         | You, or an agent you tell to | A Domain Lead, then a team's lead |
| How agents work together | They don't             | Several can share a workspace | Through the first mate          | They don't                  | In channels, beside people   | In a channel per team             |
| When one needs you       | You notice             | You review each workspace     | The first mate asks you         | You switch to its session   | It mentions you in a channel | One list, answers as buttons      |
| Licence                  | Proprietary            | Not stated                    | MIT                             | AGPL-3.0                    | Apache-2.0                   | MIT                               |

**Buzz is a room, Sidecar is an organization.** [Buzz](https://buzz.xyz), by Block, is the closest of these to Sidecar, and it is open source too. There, people and agents are members of the same channels, and you mention the agent you want. In Sidecar you text one lead, who splits the work between its teams and comes back when a decision is yours.

Choose Buzz if several people should share the same agents, if you want Codex next to Claude, or if you work on Windows or Linux.

## FAQ

**Does my code leave my Mac?** Sidecar runs on your Mac, and every agent is a Claude Code conversation on your own login. Sidecar keeps its data in `~/.claude/sidecar`, in `sidecar.db` and the folders beside it, and its server listens on localhost.

**Does it use my Chrome cookies?** It copies them only when you say so, which signs you in to the sites you use there. The first web page inside Sidecar that wants a sign-in asks you, and macOS asks for your password before anything is read. The cookies are a copy that stays on your Mac, and you can import them at any time in Settings.

**Does it replace Claude Code?** No. You keep your own Claude Code, and Sidecar is where many of its agents work together.

**Which Claude plans work?** Pro, Max, Ultra, Team and Enterprise. A company can also allow only its own hooks and plugins, and there Sidecar's do not run, so agents get none of your messages.

**Does it run on an Intel Mac, Windows or Linux?** Not today. Sidecar needs an Apple silicon Mac.

**How do I remove it?** Run `sidecar uninstall` in a terminal. It lists what goes, asks for your Touch ID, and leaves your project folders and your own Claude Code conversations alone. [Uninstall](docs/install.md#uninstall) says what it removes.

**Why does macOS refuse the first open?** Sidecar is signed with an Apple Development certificate and not yet with a Developer ID, so Gatekeeper asks you once. Open Anyway in Privacy & Security lets it through.

## Docs

| Guide                        | What it covers                                                                |
| ---------------------------- | ----------------------------------------------------------------------------- |
| [Install](docs/install.md)   | The download, the first launch, removing it, running from a checkout, backups |
| [Who is who](rules/roles.md) | What each role does, for people and agents alike                              |
| [The log](docs/log.md)       | What Sidecar records on your Mac, and sending it with an issue                |

`sidecar` in a terminal prints every command.

## Contributing

You need Node 24 or newer and pnpm.

```bash
git clone https://github.com/cela-sage/sidecar.git
cd sidecar
pnpm install
pnpm dev
```

`pnpm check` has to pass before a push.

## Licence

The code is MIT, as [LICENSE](LICENSE) says. Sidecar's name, logo, characters and agent faces are all rights reserved, and [BRAND.md](BRAND.md) says what you can do with them. The file icons are JetBrains', under the [Apache License 2.0](https://github.com/cela-sage/design/blob/main/licenses/Apache-2.0.txt). The example chats that show agents how people write are from [these places](licenses/example-chats.md).

## Star history

<a href="https://star-history.com/#cela-sage/sidecar&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=cela-sage/sidecar&type=Date&theme=dark" />
    <img alt="Star history of cela-sage/sidecar" src="https://api.star-history.com/svg?repos=cela-sage/sidecar&type=Date" width="100%" />
  </picture>
</a>
