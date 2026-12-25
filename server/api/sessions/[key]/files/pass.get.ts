import type { FilePassed } from "~~/shared/types/file";
import { FilePass } from "~~/server/utils/file/pass";
import { Param, route } from "~~/server/utils/route";

export default route({ key: Param }, ({ key }): FilePassed => ({ pass: FilePass.of({ conversation: key }) }));
