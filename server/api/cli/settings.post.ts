import { route } from "~~/server/utils/route";
import { UserSettings } from "~~/server/utils/settings";
import type { SettingRow } from "~~/shared/types/settings";

interface Reply {
  rows: SettingRow[];
}

export default route({ body: UserSettings.Body }, ({ body }): Reply => ({ rows: UserSettings.change(body) }));
