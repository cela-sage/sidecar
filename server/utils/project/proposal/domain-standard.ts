const IS =
  "A domain is one part of a project with a lead of its own, who knows that part by heart and has to know little of the others, and a team is one lasting piece of a domain's work.";

const NAME =
  "A domain is named in one or two words that the people on this project would say themselves. A name that would fit any company is right only where crafts divide the work, and even there the project's own crafts come first.";

const SPLIT = `First decide how this project divides. Every lead is an agent that can do any craft and can hold only so much in mind, so the best split is the one where most tasks stay inside one domain and no lead has to know what another one knows. There are six ways:

- craft: a domain for each skill the work is judged by. It fits one small product that every task runs through, and work with crafts of its own, such as a film or a game.
- product: a domain for each thing people use or buy and call by its name, be it an app, a package or a large feature. It fits several of them that share little.
- part: a domain for each layer or module of one system. It fits a library, an engine or a platform with clear seams inside.
- subject: a domain for each topic. It fits what is written, taught, researched or collected.
- client: a domain for each customer or brand. It fits work for several of them that stays apart.
- stage: a domain for each step. It fits work where every piece goes the same way from start to end.

Choose from what was read, never from what companies usually do.`;

const DOMAINS = `${IS} ${NAME} What the parts share may be one more domain where it is work of its own. Checking the work belongs to every domain, so testing is one only where testing is what the project makes. Every folder belongs to at least one domain, and it can belong to several. Propose as few domains as the work needs: a project that is a single piece of work has one, and none has more than six.`;

const TEAMS =
  "A team stands for work that goes on after any one task is done, so its home is the domain whose lead has to know it. It is named after what it works on, in words that its domain's name does not say already. No two teams share a name, whatever their domains, because the name is the team's channel.";

export const DomainStandard = { DOMAINS, IS, NAME, SPLIT, TEAMS };
