import { account } from "~~/shared/api/account";
import { agent } from "~~/shared/api/agent";
import { artifact } from "~~/shared/api/artifact";
import { attachment } from "~~/shared/api/attachment";
import { background } from "~~/shared/api/background";
import { build } from "~~/shared/api/build";
import { channel } from "~~/shared/api/channel";
import { claude } from "~~/shared/api/claude";
import { command } from "~~/shared/api/command";
import { config } from "~~/shared/api/config";
import { conversation } from "~~/shared/api/conversation";
import { desk } from "~~/shared/api/desk";
import { diagram } from "~~/shared/api/diagram";
import { dock } from "~~/shared/api/dock";
import { domain } from "~~/shared/api/domain";
import { file } from "~~/shared/api/file";
import { follow } from "~~/shared/api/follow";
import { footprint } from "~~/shared/api/footprint";
import { git } from "~~/shared/api/git";
import { github } from "~~/shared/api/github";
import { helper } from "~~/shared/api/helper";
import { icon } from "~~/shared/api/icon";
import { log } from "~~/shared/api/log";
import { look } from "~~/shared/api/look";
import { menuBar } from "~~/shared/api/menu-bar";
import { model } from "~~/shared/api/model";
import { notebook } from "~~/shared/api/notebook";
import { notice } from "~~/shared/api/notice";
import { permission } from "~~/shared/api/permission";
import { person } from "~~/shared/api/person";
import { power } from "~~/shared/api/power";
import { press } from "~~/shared/api/press";
import { project } from "~~/shared/api/project";
import { proposal } from "~~/shared/api/proposal";
import { pull } from "~~/shared/api/pull";
import { question } from "~~/shared/api/question";
import { reaction } from "~~/shared/api/reaction";
import { review } from "~~/shared/api/review";
import { routine } from "~~/shared/api/routine";
import { rule } from "~~/shared/api/rule";
import { run } from "~~/shared/api/run";
import { search } from "~~/shared/api/search";
import { shell } from "~~/shared/api/shell";
import { ticket } from "~~/shared/api/ticket";
import { usage } from "~~/shared/api/usage";
import { version } from "~~/shared/api/version";
import { wait } from "~~/shared/api/wait";
import { web } from "~~/shared/api/web";
import { workstream } from "~~/shared/api/workstream";
import { wrap } from "~~/shared/api/wrap";
import { useAction } from "./action.ts";
import { useApiBook } from "./book.ts";
import { useApi } from "./read.ts";

export const api = {
  account,
  agent,
  artifact,
  attachment,
  background,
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
  follow,
  footprint,
  git,
  github,
  helper,
  icon,
  log,
  look,
  menuBar,
  model,
  notebook,
  notice,
  permission,
  person,
  power,
  press,
  project,
  proposal,
  pull,
  question,
  reaction,
  review,
  routine,
  rule,
  run,
  search,
  shell,
  ticket,
  usage,
  version,
  wait,
  web,
  workstream,
  wrap,
};

export { useAction, useApi, useApiBook };
