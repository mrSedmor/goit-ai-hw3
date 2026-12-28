import { parseCookie } from "cookie";
import type { Request, Response } from "express";
import { maxSessionAgeMs } from "../sessions/sessions.ts";

const cookieName = "session";

const cookieAttributes = {
  httpOnly: true,
  sameSite: "strict",
  path: "/",
} as const;

export function readSessionCookie(req: Request): string | undefined {
  return parseCookie(req.headers.cookie ?? "")[cookieName];
}

export function setSessionCookie(
  res: Response,
  token: string,
  { secure }: { secure: boolean },
): void {
  res.cookie(cookieName, token, {
    ...cookieAttributes,
    maxAge: maxSessionAgeMs,
    secure,
  });
}

export function clearSessionCookie(
  res: Response,
  { secure }: { secure: boolean },
): void {
  res.clearCookie(cookieName, { ...cookieAttributes, secure });
}
