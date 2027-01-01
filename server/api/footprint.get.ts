import { Footprints } from "~~/server/utils/footprint";
import { route } from "~~/server/utils/route";

export default route({}, () => Footprints.read());
