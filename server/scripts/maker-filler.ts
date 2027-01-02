#!/usr/bin/env -S node --experimental-strip-types
import { setPriority } from "node:os";
import { MakerReads } from "../utils/git/maker/read.ts";

const BEHIND_THE_USER = 10;

const server = process.ppid;

setPriority(BEHIND_THE_USER);
await MakerReads.read(await MakerReads.unread(), { isWanted: () => process.ppid === server });
