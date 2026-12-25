import z from "zod";
import type { AskOf } from "~~/shared/types/asks";
import { Refusal } from "~~/lib/refusal";
import { SoulNotice } from "~~/server/utils/notices/soul";
import { Faces } from "~~/server/utils/conversation/list/avatar";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { People } from "~~/server/utils/person/people";
import { route, SessionKey } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { filled } from "~~/shared/utils/filled";

const Body = LaneCli.Asked.extend({
  key: SessionKey.optional(),
  text: z.string(),
});

export default route({ body: Body }, ({ body }): AskOf<"soul"> => {
  const by = keyOf(body.session);
  const key = body.key ?? by;
  if (!key) throw new Refusal("outside a conversation, sidecar soul takes the key whose personality it writes", 2);
  const { was, now } = People.soul({ key, personality: body.text });
  return SoulNotice.file({ key, name: Faces.nameOf(key), ...filled({ was }), now, ...filled({ by }) });
});
