import { account } from "./account.ts";
import { useAction } from "./action.ts";
import { artifact } from "./artifact.ts";
import { attachment } from "./attachment.ts";
import { background } from "./background.ts";
import { board } from "./board.ts";
import { useApiBook } from "./book.ts";
import { build } from "./build.ts";
import { channel } from "./channel.ts";
import { claude } from "./claude.ts";
import { command } from "./command.ts";
import { config } from "./config.ts";
import { conversation } from "./conversation.ts";
import { desk } from "./desk.ts";
import { diagram } from "./diagram.ts";
import { dock } from "./dock.ts";
import { domain } from "./domain.ts";
import { file } from "./file.ts";
import { git } from "./git.ts";
import { helper } from "./helper.ts";
import { icon } from "./icon.ts";
import { model } from "./model.ts";
import { notebook } from "./notebook.ts";
import { notice } from "./notice.ts";
import { permission } from "./permission.ts";
import { person } from "./person.ts";
import { press } from "./press.ts";
import { project } from "./project.ts";
import { proposal } from "./proposal.ts";
import { question } from "./question.ts";
import { reaction } from "./reaction.ts";
import { useApi } from "./read.ts";
import { review } from "./review.ts";
import { rule } from "./rule.ts";
import { run } from "./run.ts";
import { search } from "./search.ts";
import { shell } from "./shell.ts";
import { terminal } from "./terminal.ts";
import { ticket } from "./ticket.ts";
import { usage } from "./usage.ts";
import { version } from "./version.ts";
import { web } from "./web.ts";
import { workstream } from "./workstream.ts";

/** Everything the app asks of Sidecar's server. A call is handed to one of the three below, never made on its own. */
export const api = {
  account,
  artifact,
  attachment,
  background,
  board,
  build,
  channel,
  claude,
  command,
  config,
  conversation,
  desk,
  diagram,
  dock,
  domain,
  file,
  git,
  helper,
  icon,
  model,
  notebook,
  notice,
  permission,
  person,
  press,
  project,
  proposal,
  question,
  reaction,
  review,
  rule,
  run,
  search,
  shell,
  terminal,
  ticket,
  usage,
  version,
  web,
  workstream,
};

export { useAction, useApi, useApiBook };
