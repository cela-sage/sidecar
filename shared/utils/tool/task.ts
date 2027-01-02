import z from "zod";
import { AnswerList } from "../../types/question.ts";
import { CommentKind, TicketTaskState } from "../../types/ticket.ts";
import { Priority, TaskState, Tester, TicketLabel } from "../../types/workstream/state.ts";
import { Workstreams } from "../workstream/name.ts";
import type { Tool } from "./act.ts";

const Words = z.string().trim().min(1);

const slug = Words.describe("Its slug, such as shop-12 for a ticket or shop-checkout for a team");
const text = Words.describe("What you say, in markdown");
const agent = Words.describe("The agent, as @name or its key");
const thread = Words.describe("The number of the question, where more than one is open");
const pick = z.number().int().min(1).describe("The number of the option you pick");
const title = Words.describe(
  "What the user notices or gets, in a few words they would say themselves, such as The laptop shows old trips. They read it on the Board and over your chat, so it holds no word from the code",
);
const domain = Words.describe("A domain as <project>-<domain>");
const label = z.enum(TicketLabel);
const priority = z.enum(Priority);
const description = z.string().describe(`One line of at most ${Workstreams.DESCRIPTION_MAX} characters`);

const ALL_BUT_SPROUT = ["EA", "PL", "DL", "AL", "IC", "QA"] as const;
const BUILDERS = ["AL", "IC"] as const;
const LEADS = ["PL", "DL"] as const;
const FILERS = ["EA", "PL", "DL", "AL", "IC"] as const;
const MOVERS = ["PL", "DL", "AL", "IC"] as const;

const OneTask = z.strictObject({
  name: Words.max(80).describe("What gets done, in a few plain words, such as Pick up again after a lost signal"),
  state: z.enum(TicketTaskState).describe("`now` is what is worked on at this moment"),
  who: agent.optional().describe("Who does it, where that is not you"),
});

export const TaskTool = {
  name: "task",
  title: "Tickets and teams",
  words:
    "Reads and moves the tickets of a project, and its teams and domains, which have a state and a history too. What you do here lands in that history, where everybody on it reads it, so never tell it again in a channel. `do` says what:",
  acts: {
    read: {
      words:
        "where it stands: its state, who tests it, what waits on a decision, what the user decided and its last steps. Read it before you ask anything about it",
      takes: { slug },
    },
    tasks: {
      words:
        "writes the tasks on its card, which the user reads on the Board and on top of your chat. Put a few down before you build, each a thing that gets done and none a step of yours. Then say only what changed, as it changes. A `name` that is there already is that task, and a new one goes last",
      seats: ["DL", ...BUILDERS],
      takes: {
        slug,
        tasks: z.array(OneTask).min(1),
        whole: z.boolean().optional().describe("These tasks take the place of all the ones there"),
      },
    },
    comments: { words: "what was said on a ticket, with the files on it", takes: { slug } },
    comment: {
      words:
        "adds a short comment, whose `kind` is `handoff` for how to check finished work, `qa` for what a test showed, `needs-you` for steps the user has to do, and `receipt` for other proof. Proof is a picture, a recording, a document or a file in `attach`, a log in a fenced block, or in a `receipt` a page's link, though never the link of a PR or its checks",
      seats: ALL_BUT_SPROUT,
      takes: {
        slug,
        text: text.optional(),
        kind: z.enum(CommentKind).optional(),
        attach: z.array(Words).optional().describe("Full paths of files to put on the ticket"),
      },
    },
    new: {
      words:
        "files a ticket and gives you its slug. It goes to the backlog of `domain`, of your own domain, or of the one Sidecar picks, as a `draft` until its `label` says more. `parent` makes it a part of that ticket, and a `bug` needs no refining. From inside a team it opens a side thread in the team's channel",
      seats: FILERS,
      takes: {
        title,
        description: description.optional(),
        domain: domain.optional(),
        parent: slug.optional().describe("The ticket it is a part of"),
        bug: z.boolean().optional(),
        label: label.optional(),
        priority: priority.optional(),
        permanent: z.boolean().optional().describe("Opens a workstream that never closes in place of a ticket"),
        cwd: Words.optional().describe("The folder it is about, where it is not yours and Sidecar picks the domain"),
      },
    },
    set: {
      words:
        "changes any of its fields: `domain` moves it there, or to a project alone, and only a `refined` ticket with a `team` can start",
      seats: MOVERS,
      takes: {
        slug,
        title: title.optional(),
        description: description.optional(),
        domain: domain.optional(),
        label: label.optional(),
        priority: priority.optional(),
        team: Words.optional().describe("The slug of the team that takes it"),
      },
    },
    state: {
      words:
        "moves it: `running` as the work starts, `waiting` with a `reason` and `on` whom, and `todo` to hand it to its team, which needs `testing`. `review` with `testing` sends finished work to a tester after all",
      seats: MOVERS,
      takes: {
        slug,
        state: z.enum(TaskState),
        reason: Words.optional().describe("What it waits for"),
        on: Words.optional().describe("Whom it waits on, `user` for the user"),
        testing: z
          .array(z.enum(Tester))
          .optional()
          .describe("Who tests it, in order, and [] where its team's own check is enough, which is most of the time"),
      },
    },
    done: {
      words:
        "says your work on it is over. A ticket needs a `handoff` comment with its proof first, and goes to its tester or waits on the user's look",
      seats: BUILDERS,
      takes: { slug },
    },
    pass: {
      words: "lets it through the step it is at, after your `qa` comment with what you saw",
      seats: ["QA"],
      takes: { slug, text: text.optional() },
    },
    back: {
      words: "sends it back to its team with what is wrong, after your `qa` comment",
      seats: ["QA"],
      takes: { slug, text },
    },
    escalate: {
      words:
        "asks the one question you can't go on without, with the answers you see in `options`. It stands on the ticket's card, where the user can press one, and the ticket is blocked until somebody above you or the user settles it, which you hear here. With the `thread` of your open question it changes that one, once its words or answers no longer hold",
      seats: ["DL", ...BUILDERS],
      takes: {
        slug,
        text,
        options: AnswerList.optional().describe("The answers to pick from, yours first"),
        quote: Words.optional().describe("The words of its page that the question is about"),
        thread: thread.optional(),
      },
    },
    withdraw: {
      words:
        "takes your open question or hire back as soon as it needs no answer anymore, and unblocks the ticket. Never tell anyone to ignore one",
      seats: ["DL", ...BUILDERS],
      takes: { slug, thread: thread.optional() },
    },
    hire: {
      words: "asks the user for a specialist: who, why and on which model",
      seats: ["DL", ...BUILDERS],
      takes: { slug, text },
    },
    judge: {
      words:
        "gives your read of its open question and your `pick`. `settle` makes it the answer where that is yours to give, and otherwise it goes on to whoever is above you",
      seats: LEADS,
      takes: {
        slug,
        text: text.optional(),
        pick: pick.optional(),
        settle: z.boolean().optional(),
        thread: thread.optional(),
      },
    },
    decide: {
      words: "settles its question with what the user told you",
      seats: FILERS,
      takes: {
        slug,
        told: Words.describe("The user's own words, or the number of an option"),
        thread: thread.optional(),
      },
    },
    answer: { words: "settles its question", seats: [], takes: { slug, text, thread: thread.optional() } },
    raise: {
      words: "moves an Individual Contributor at work to the stronger model, for research or an investigation",
      seats: ["DL", "AL"],
      takes: { slug, agent },
    },
    allocate: {
      words: "gives an Individual Contributor more context to work with",
      seats: ["DL", "AL"],
      takes: { slug, agent, tokens: z.number().int().positive().describe("Up to 600000") },
    },
    confirm: {
      words:
        "accepts the `finished` report of an agent of this team or domain, which gets one last turn and goes offline. An @ wakes it later with what it knew",
      seats: ["PL", "DL", "AL"],
      takes: { slug, agent },
    },
    invite: { words: "makes an agent a guest of its channel", seats: LEADS, takes: { slug, agent } },
    uninvite: { words: "takes a guest out again", seats: LEADS, takes: { slug, agent } },
  },
} as const satisfies Tool;
