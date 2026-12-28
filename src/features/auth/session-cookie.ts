import { parseCookie } from "cookie";
import type { Request, Response } from "express";
import { maxSessionAgeMs } from "../sessions/sessions.ts";

const cookieName = "session";

export function readSessionCookie(req: Request): string | undefined {
  return parseCookie(req.headers.cookie ?? "")[cookieName];
}

export function setSessionCookie(
  res: Response,
  token: string,
  { secure }: { secure: boolean },
): void {
  res.cookie(cookieName, token, {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: maxSessionAgeMs,
    secure,
  });
}
