import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, async ({ cwd, onChange }): Promise<void> => {
  await GitTab.undo(cwd);
  onChange();
});
