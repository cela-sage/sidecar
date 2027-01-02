import { OwnPage } from "~~/server/utils/artifact/own-page";
import { NoticeReplies } from "~~/server/utils/notice/reply";
import { ownRoute, Param } from "~~/server/utils/route";
import { NoticeReply, type NoticeTaken } from "~~/shared/types/notice";

export default ownRoute({ id: Param, body: NoticeReply }, ({ id, body, event }): Promise<NoticeTaken> =>
  NoticeReplies.give({ id, given: body, sending: OwnPage.sending(event) }),
);
