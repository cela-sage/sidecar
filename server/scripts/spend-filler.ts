#!/usr/bin/env -S node --experimental-strip-types
import { setPriority } from "node:os";
import { SpendCount } from "../utils/usage/spend/count.ts";
import { SpendTranscripts } from "../utils/usage/spend/transcripts.ts";

const BEHIND_THE_USER = 10;

const server = process.ppid;

setPriority(BEHIND_THE_USER);
await SpendCount.count(await SpendTranscripts.unread(), { isWanted: () => process.ppid === server });
