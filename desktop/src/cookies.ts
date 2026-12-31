import { createDecipheriv, createHash, pbkdf2Sync } from "node:crypto";
import { closeSync, copyFileSync, existsSync, mkdtempSync, openSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { CookiesSetDetails, Session } from "electron";
import { Desktop } from "../../lib/desktop.ts";
import { Keychain } from "../../lib/keychain.ts";
import { Refusal } from "../../lib/refusal.ts";
import { isObject } from "../../lib/text.ts";

const SALT = "saltysalt";
const ITERATIONS = 1003;
const KEY_LENGTH = 16;
const IV = Buffer.alloc(16, 0x20);
// Seconds between the 1601 epoch Chrome counts from and the Unix epoch.
const EPOCH_OFFSET = 11_644_473_600;

interface CookieRow {
  encrypted_value: Uint8Array;
  expires_utc: bigint;
  host_key: string;
  is_httponly: bigint;
  is_secure: bigint;
  name: string;
  path: string;
  samesite: bigint;
}

export interface CookieImport {
  failed: number;
  set: number;
  skipped: number;
}

const SAME_SITE: Record<number, "lax" | "no_restriction" | "strict" | "unspecified"> = {
  [-1]: "unspecified",
  0: "no_restriction",
  1: "lax",
  2: "strict",
};

/** macOS never asks about another app's files, it only lists the app it refused, so only its own settings let Sidecar in. */
export class FilesBlocked extends Refusal {
  constructor() {
    super(
      "macOS keeps Chrome's files from Sidecar. Under Files & Folders, turn on Google Chrome for Sidecar, and the import goes on by itself.",
    );
  }
}

const chromeDb = (): string =>
  join(homedir(), "Library", "Application Support", "Google", "Chrome", "Default", "Cookies");

const areThere = (): boolean => existsSync(chromeDb());

const canRead = (): boolean => {
  try {
    closeSync(openSync(chromeDb(), "r"));
    return true;
  } catch {
    return false;
  }
};

const cookieKey = async (): Promise<Buffer> => {
  const password = await Keychain.chromeKey(join(__dirname, Desktop.name));
  return pbkdf2Sync(password, SALT, ITERATIONS, KEY_LENGTH, "sha1");
};

// A wrapper rather than a bare string, since a decrypted value of "" is valid and must read apart from a failed decrypt.
export interface Decrypted {
  value: string;
}

// From Chrome schema v24 the plaintext is SHA256(host_key) then the value, so the hash is stripped once it matches.
export interface CookieDecryptOptions {
  encrypted: Uint8Array;
  key: Buffer;
  host: string;
}

const decryptCookie = ({ encrypted, key, host }: CookieDecryptOptions): Decrypted | undefined => {
  const blob = Buffer.from(encrypted);
  if (blob.subarray(0, 3).toString("latin1") !== "v10") return undefined;
  const cipher = createDecipheriv("aes-128-cbc", key, IV);
  let plain: Buffer;
  try {
    plain = Buffer.concat([cipher.update(blob.subarray(3)), cipher.final()]);
  } catch {
    return undefined;
  }
  const hash = createHash("sha256").update(host).digest();
  const body = plain.length >= 32 && plain.subarray(0, 32).equals(hash) ? plain.subarray(32) : plain;
  return { value: body.toString("utf8") };
};

const urlOf = (row: CookieRow): string => {
  return `${row.is_secure ? "https" : "http"}://${row.host_key.replace(/^\./, "")}${row.path || "/"}`;
};

const expiryOf = (row: CookieRow): number | undefined => {
  const micro = Number(row.expires_utc);
  return micro ? micro / 1_000_000 - EPOCH_OFFSET : undefined;
};

// Chrome deletes expired rows lazily, so the database can still hold cookies a fresh import must not bring back to life.
const isExpired = (row: CookieRow): boolean => {
  const at = expiryOf(row);
  return !!at && at <= Date.now() / 1000;
};

const isDomainCookie = (row: CookieRow): boolean => row.host_key.startsWith(".");

// cookies.set widens any cookie given a domain to every subdomain, so only Chrome's dotted host_key, a real domain cookie, passes one.
const setDetails = (row: CookieRow, value: string): CookiesSetDetails => {
  const base: CookiesSetDetails = {
    expirationDate: expiryOf(row),
    httpOnly: !!row.is_httponly,
    name: row.name,
    path: row.path || "/",
    sameSite: SAME_SITE[Number(row.samesite)] ?? "unspecified",
    secure: !!row.is_secure,
    url: urlOf(row),
    value,
  };
  return isDomainCookie(row) ? { ...base, domain: row.host_key } : base;
};

// The first importer widened host-only cookies into dotted twins Google refuses sign-in beside, and only an HttpOnly write may expire an HttpOnly twin.
const widenedTwins = (rows: CookieRow[]): CookiesSetDetails[] => {
  const inChrome = new Set(rows.map((row) => `${row.host_key}|${row.name}|${row.path}`));
  return rows
    .filter(
      (row) =>
        !isDomainCookie(row) &&
        !row.name.startsWith("__Host-") &&
        !inChrome.has(`.${row.host_key}|${row.name}|${row.path}`),
    )
    .map((row) => ({
      domain: row.host_key,
      expirationDate: 1,
      httpOnly: true,
      name: row.name,
      path: row.path || "/",
      secure: !!row.is_secure,
      url: urlOf(row),
      value: "",
    }));
};

const isCookieRow = (row: unknown): row is CookieRow =>
  isObject(row) &&
  row.encrypted_value instanceof Uint8Array &&
  typeof row.host_key === "string" &&
  typeof row.name === "string" &&
  typeof row.path === "string" &&
  ["expires_utc", "is_httponly", "is_secure", "samesite"].every((key) => typeof row[key] === "bigint");

// expires_utc counts microseconds since 1601, past the safe-integer range, so integers come back as BigInt.
const rowsOf = (copy: string): CookieRow[] => {
  const handle = new DatabaseSync(copy, { readOnly: true });
  const statement = handle.prepare(
    "SELECT host_key, name, encrypted_value, path, is_secure, is_httponly, expires_utc, samesite FROM cookies",
  );
  statement.setReadBigInts(true);
  const read = statement.all();
  handle.close();
  const rows = read.flatMap((row) => (isCookieRow(row) ? [row] : []));
  if (rows.length < read.length) console.error(`[cookies] ${read.length - rows.length} rows did not read as a cookie`);
  return rows;
};

// Read from a copy, since Chrome holds a lock on the live database while it runs.
const readRows = (): CookieRow[] => {
  const dir = mkdtempSync(join(tmpdir(), "sidecar-cookies-"));
  const copy = join(dir, "Cookies");
  try {
    copyFileSync(chromeDb(), copy);
    return rowsOf(copy);
  } catch (error) {
    throw isObject(error) && error.code === "EPERM" ? new FilesBlocked() : error;
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

// The files come before the key, so nobody types a password for cookies macOS will not hand over.
const copyInto = async (session: Session): Promise<CookieImport> => {
  if (!areThere()) throw new Error(`no Chrome cookie database at ${chromeDb()}`);
  const rows = readRows();
  const key = await cookieKey();

  const out: CookieImport = { failed: 0, set: 0, skipped: 0 };
  for (const twin of widenedTwins(rows)) {
    await session.cookies.set(twin).catch(() => {
      out.failed += 1;
    });
  }
  for (const row of rows) {
    if (isExpired(row)) {
      out.skipped += 1;
      continue;
    }
    const got = decryptCookie({ encrypted: row.encrypted_value, key, host: row.host_key });
    if (!got) {
      out.skipped += 1;
      continue;
    }
    try {
      await session.cookies.set(setDetails(row, got.value));
      out.set += 1;
    } catch {
      out.failed += 1;
    }
  }
  return out;
};

/** Reading them makes macOS ask for its key, so nothing here runs before the user said yes. */
export const ChromeCookies = { areThere, canRead, copyInto };
