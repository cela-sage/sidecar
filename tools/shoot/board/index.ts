import { channel } from "./channel.ts";
import { terminal } from "./dock.ts";
import { faceActs } from "./face-acts.ts";
import { faces } from "./faces.ts";
import { project } from "./project.ts";
import { ticket } from "./ticket.ts";
import { orgTree } from "./tree.ts";
import { view } from "./view.ts";

export const board = [view, ticket, orgTree, channel, faces, faceActs, project, terminal];
