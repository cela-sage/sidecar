import { homePath } from "../../lib/file.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { errorText } from "../../lib/text.ts";
import { andList, does, plural } from "../../shared/utils/text.ts";
import { World } from "./pieces.ts";
import { Backups } from "./store.ts";

const run = async (): Promise<void> => {
  console.info("Backing up Sidecar. Looking for unsaved work in the agents' scratch folders can take some minutes.");
  const { agents, keys, name, projects } = await Backups.make();
  const what = projects.length ? `${andList(projects)}, with ${plural(agents, "agent")},` : "Sidecar, with no project,";
  console.info(`Backed up ${what} in ${homePath(Sidecar.backups())}/${name}`);
  const awake = World.awakeOf(keys);
  if (awake)
    console.info(
      `${plural(awake, "agent")} ${does(awake, "was")} awake, so the last thing they said can be missing. For a clean one, quit Sidecar with ⌘Q, choose Stop all and quit, and run this again.`,
    );
  console.info(`To bring it back: pnpm restore ${name}`);
};

await run().catch((error: unknown) => {
  console.error(errorText(error));
  process.exitCode = 1;
});
