# The desktop app

Sidecar runs only as a small Electron shell around the Nuxt app, packaged to `~/Applications/Sidecar.app`.
A Web artifact is a real top-level page on Chromium, so Gmail, Reddit and anything that refuses framing work,
and the comment layer, the pins and Ask Claude draw over it. Since Electron has no find bar of its
own, ⌘F there turns the title island into one for any artifact, searching the page and its frames, with ↵ or
⌘G for the next match and ⇧↵ or ⇧⌘G for the previous, and a site with its own ⌘F, such as Docs, keeps it. A trackpad pinch magnifies the page the
way Safari does, smoothly and up to five times, without laying it out again, and nothing zooms the app's layout, while a
file preview keeps its own pinch and zoom pill. The sidebar's top row and the head of each pane are the app's title bar, so either drags the
window and a double click there zooms or minimises it as System Settings says, except while an artifact is
fullscreen, since its islands sit over them. The window keeps at least 760 by 560. The traffic lights sit at the left
of the tree's top row, on the room the page reserves for them and reports to the shell, and that room goes while the window is fullscreen, where macOS hides the lights. A site you are signed in to
in Chrome opens signed in here too once you let Sidecar copy your Chrome cookies. It asks over the first web page that wants
a sign-in, a login form, a page named after one, or an answer that says the page is refused or missing, as a private repo
on GitHub does, and never over a page of this Mac. `Travel.wantsSignIn` in `lib/web/page/travel.ts` reads that from the page. On a yes the shell
asks the login Keychain for the key through a small program of its own, so macOS asks for your password in Sidecar's name, copies the cookies of every site into its own session and
opens the page again. One yes or one No thanks ends the question for good, while a no to macOS leaves it standing to try again.
Where macOS keeps Chrome's files from Sidecar, the question and the row in Settings say so, and their button opens System Settings on Full
Disk Access.
Chrome cookies in Settings and Import Chrome cookies in the View menu copy them at any time. They are a copy rather than shared live,
so a session that expires is refreshed by importing again. A site's own sign-in popup, Continue with Google
and the like, opens as a sheet centred over the page with the rest dimmed rather than a separate window,
staying a real child window underneath so the sign-in still completes, though a fresh Google sign-in from
scratch may still be refused inside any embedded browser, with an Open in Chrome item in the View menu as
the escape hatch.

A normal quit, ⌘Q or Quit from the menu or the Dock, closes all of Sidecar, its server and Claude Code's background service
included, unless something still needs the server: an agent that is online, one that resumes by itself once a limit starts again, or a
command running in a terminal, in Run or on its card in a chat. Then it asks first, says which of the three it is, and offers Keep
running and quit as the default, Stop all and quit, and Cancel. Keep running leaves the server up, and a server nobody needs for
5 minutes with the app closed (`SIDECAR_ALONE_MS`) ends by itself, as after a login or once the last agent goes to sleep. While
agents stop, the window shows every one of them and each shuts its eyes once its process is gone, and one that doesn't stop brings
the question back with Quit anyway, Try again and Cancel. Opening Sidecar starts the server again.

A logout or a shutdown never asks and leaves the server alone, and so does `pnpm app:install`, which quits the running app by
launching it with `--quit`. Force Quit ends the app at once, since no app can catch SIGKILL, so the agents keep running and Put
everyone to sleep, in Settings, stops them.

Keep the Mac awake, in Settings and off until you turn it on, keeps agents working on a Mac nobody touches, for as long as Sidecar is
open, also with its window closed. The screen still turns off, and the Mac still sleeps when you close the lid or choose Sleep. Electron's
`powerSaveBlocker` does it in `desktop/src/power.ts`, so macOS lets go of it when Sidecar ends, however it ends.
The shell is `desktop/`, its own pnpm package: a checkout builds it on `pnpm app:install`, and a release carries it prebuilt.

## Moving into Applications

The disk image holds Sidecar alone. Opened from anywhere but an Applications folder, it asks to move in before it touches anything else:
no server, no plugin link, and its own browser data in a temporary folder. Chief of Staff asks in a page of its own, `desktop/move-in/`,
which Vite builds beside the shell because no server runs yet. On a yes `desktop/app-place.ts` copies the app out of sight and swaps it in, so
nothing ever sees half of it, and no password is needed: it goes over the Sidecar that is there, else to `/Applications`, or to
`~/Applications` where macOS refuses that, as for someone who may not write there or where another user of the Mac put an older Sidecar. The
question then names the home folder, and where the refusal only comes with the swap, the answer does. When `~/Applications` is refused too, it
asks you to drag Sidecar in yourself, since Finder can ask for a password, and its button opens `/Applications` and the disk.
An older Sidecar is replaced on a yes too and quits first, while its agents go on. The same version or a newer one just opens.

So two can stand side by side, another user's in `/Applications` and your own in `~/Applications`. `Desktop.app()` in `lib/desktop.ts` says
which one Sidecar means: the one its own code runs from, else the first you may replace. Your own updates itself, `sidecar uninstall`
removes only what is yours, and the one in `/Applications`, opened by hand, opens your own instead when that is newer.

The copy in Applications then opens behind the window with `--from-disk`, which says where that window stands and which process it is
(`desktop/src/move-in/handover.ts`). Once its server is up the old window clears, the new one opens in the same place, the old process ends and the disk
is ejected.

`desktop/disk/layout` is the `.DS_Store` of the disk's window: its size, where the icon stands and the picture behind it, `open-me.svg`. To change it, lay out a
writable copy of the image in Finder and take its `.DS_Store`.

## The icon on notifications

macOS keeps the first icon it drew for a bundle id and puts that one on notifications, whatever icon a later version holds.
So on every start the app has `desktop/icon-redraw` draw it again (`desktop/src/notices.ts`), through IconServices, a private
framework of macOS. Notification Center keeps what it already shows until it next starts, which a login does.

## What macOS asks

What Sidecar does asks in Sidecar's name, with a reason of its own under the question.

| What macOS asks about                                                     | Who asks                                                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Folders, files, calendars, contacts and other apps an agent wants to use  | `Sidecar Server`, which starts the server and, with it, its terminals and agents   |
| The key to Chrome's cookies                                               | `desktop/chrome-key`, which tells it to Sidecar's app alone                     |
| Notifications                                                             | The app, started for that one notification when it is closed                    |
| Your fingerprint                                                          | `native/owner-check.swift`                                                      |
| The camera, the microphone or your place, for a web page                  | The app                                                                        |
| Replacing `Sidecar.app`, from the disk or on `pnpm app:install`           | The new app itself, through `desktop/app-place.ts`                              |

The reasons are in `desktop/reasons.ts` and what each program may ask for is in `desktop/signing.ts`, since macOS refuses
an ask the signature does not name without showing it. macOS names whoever started a program first, so a program run from a
terminal or an editor starts through `Sidecar Server --as-itself` to ask as Sidecar.

Every background agent runs under one service of Claude Code's, `claude daemon run`, and asks in the name of whatever started
that service. Sidecar starts it before the first agent, in `server/utils/claude/daemon.ts`, and takes over one that a terminal or
an editor started. It does so again after an update of Claude Code, which replaces its own service, and after one of Sidecar, which
replaces the launcher. The agents go on without a break, and macOS names the ones that run through it after Claude Code until they
restart.

## Updates

An installed Sidecar looks for a newer version when it opens, every four hours and half a minute after the Mac wakes
(`SIDECAR_UPDATE_WAKE_MS`), and Check for an update in Settings looks at once. A new one downloads by itself, and
Settings says how much of it has come and from where. A download that breaks off goes on five minutes later where it stopped.
Once it is here, Chief of Staff asks for the restart at the foot of the sidebar, and Sidecar never
restarts without that press. Restart puts it in place: Sidecar closes, opens on the new version and restarts its server with it.
The agents are Claude Code's own background conversations, so they go on with what they do. What runs in a terminal of the dock is the
server's and stops with it, so the ask says so when there is any. A page with an unsent change asks first. Claude Code updates apart
from Sidecar, with [an offer of its own](workstreams.md) to restart the agents. A checkout is updated by git, so there Settings only
says which version runs.

`desktop/src/update.ts` does the work and `shared/utils/update.ts` holds the steps it goes through. It reads
`updates/<platform>/<chip>/<team>/RELEASES.json` on sidecar.madong.me, where `<team>` is the newest team in the app's own
`lib/signers.json`, and keeps the zip in `~/.claude/sidecar/update` until that version runs. On Restart `desktop/src/swap.ts` hands the zip to Electron's `autoUpdater`, whose
Squirrel checks its hash and its signature against the running app's before it swaps the two. Sidecar downloads the
zip itself because Squirrel says nothing of how far it is.

The app has to be in an Applications folder, and one whose plugin link points at a checkout never looks, because git updates that
one. `SIDECAR_UPDATE_SITE` names another site to read from, `SIDECAR_UPDATE_MS` another pace and `SIDECAR_UPDATE_AGAIN_MS` how soon a broken download goes on. [`pnpm try --update`](throwaway-server.md) goes
through all of it in a test copy.
