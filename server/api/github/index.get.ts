import z from "zod";
import { GithubLinks } from "~~/server/utils/github/link";
import { route } from "~~/server/utils/route";
import type { GithubSeen } from "~~/shared/types/github";

const Query = z.object({ of: z.string().min(1) });

export default route({ query: Query }, ({ query: { of } }): Promise<GithubSeen> => GithubLinks.view(of));
