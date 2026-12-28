import {
  randomBytes,
  type ScryptOptions,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify<string, Buffer, number, ScryptOptions, Buffer>(
  scrypt,
);

// One of the parameter sets that OWASP recommends. It needs 32 MiB per hash.
const logN = 15;
const r = 8;
const p = 3;
const maxmem = 64 * 1024 * 1024;

/**
 * Hashes a password with a random salt. The result includes the parameters:
 * `$scrypt$ln=15,r=8,p=3$<salt>$<hash>`, with the salt and the hash in Base64.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 32, {
    N: 2 ** logN,
    r,
    p,
    maxmem,
  });
  return `$scrypt$ln=${logN},r=${r},p=${p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

/** Checks a password against a result of `hashPassword`. */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const match = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(
    stored,
  );
  if (!match) throw new Error("The stored password hash has an unknown format");
  const [, storedLogN, storedR, storedP, salt = "", hash = ""] = match;
  const expected = Buffer.from(hash, "base64");
  const actual = await scryptAsync(
    password,
    Buffer.from(salt, "base64"),
    expected.length,
    {
      N: 2 ** Number(storedLogN),
      r: Number(storedR),
      p: Number(storedP),
      maxmem,
    },
  );
  return timingSafeEqual(actual, expected);
}
