import { SidecarConfig } from "../../../lib/config.ts";
import { NoticeWay } from "../../../shared/types/notice.ts";

const now = (): NoticeWay => NoticeWay.catch("system").parse(SidecarConfig.read().notices);

const pick = (way: NoticeWay): void => SidecarConfig.write({ notices: way });

/** Whoever turned Mac notifications off while that was a switch keeps them off. */
const carry = (): void => {
  const { macNotices, notices } = SidecarConfig.read();
  if (typeof macNotices !== "boolean") return;
  SidecarConfig.write({ macNotices: undefined, notices: notices ?? (macNotices ? "system" : "off") });
};

export const NoticeWays = { carry, now, pick };
